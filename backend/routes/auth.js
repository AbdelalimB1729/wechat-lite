// Routes d'authentification
const express = require('express');
const { body, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { authenticateToken, generateTokens, verifyRefreshToken } = require('../middleware/auth');

const router = express.Router();

// Rate limiting spécifique pour l'authentification
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 tentatives par IP
  message: {
    error: 'Trop de tentatives de connexion, réessayez dans 15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Validation pour l'inscription
const registerValidation = [
  body('username')
    .trim()
    .isLength({ min: 3, max: 20 })
    .withMessage('Le nom d\'utilisateur doit faire entre 3 et 20 caractères')
    .matches(/^[a-zA-Z0-9_-]+$/)
    .withMessage('Le nom d\'utilisateur ne peut contenir que des lettres, chiffres, _ et -'),
  
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Email invalide'),
  
  body('password')
    .isLength({ min: 6 })
    .withMessage('Le mot de passe doit faire au moins 6 caractères')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Le mot de passe doit contenir au moins une minuscule, une majuscule et un chiffre')
];

// Validation pour la connexion
const loginValidation = [
  body('login')
    .trim()
    .notEmpty()
    .withMessage('Email ou nom d\'utilisateur requis'),
  
  body('password')
    .notEmpty()
    .withMessage('Mot de passe requis')
];

// POST /api/auth/register - Inscription
router.post('/register', authLimiter, registerValidation, async (req, res) => {
  try {
    // Vérifier les erreurs de validation
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { username, email, password } = req.body;
    
    // Vérifier si l'utilisateur existe déjà
    const existingUser = await User.findOne({
      $or: [{ email }, { username }]
    });
    
    if (existingUser) {
      return res.status(400).json({
        error: 'Utilisateur déjà existant',
        details: ['Email ou nom d\'utilisateur déjà utilisé']
      });
    }
    
    // Créer le nouvel utilisateur
    const user = new User({
      username,
      email,
      password, // Sera hashé automatiquement par le middleware pre-save
      status: 'offline'
    });
    
    await user.save();
    
    // Générer les tokens
    const { accessToken, refreshToken } = generateTokens(user._id);
    
    // Sauvegarder le refresh token
    user.refreshTokens.push({
      token: refreshToken,
      createdAt: new Date()
    });
    await user.save();
    
    // Réponse de succès (sans le mot de passe)
    res.status(201).json({
      message: 'Utilisateur créé avec succès',
      user: user.getPublicProfile(),
      tokens: {
        accessToken,
        refreshToken
      }
    });
    
  } catch (error) {
    console.error('Erreur lors de l\'inscription:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      details: ['Impossible de créer le compte']
    });
  }
});

// POST /api/auth/login - Connexion
router.post('/login', authLimiter, loginValidation, async (req, res) => {
  try {
    // Vérifier les erreurs de validation
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { login, password } = req.body;
    
    // Trouver l'utilisateur par email ou nom d'utilisateur
    const user = await User.findOne({
      $or: [
        { email: login.toLowerCase() },
        { username: login }
      ]
    });
    
    if (!user) {
      return res.status(401).json({
        error: 'Identifiants invalides',
        details: ['Email/nom d\'utilisateur ou mot de passe incorrect']
      });
    }
    
    // Vérifier le mot de passe
    const isPasswordValid = await user.comparePassword(password);
    
    if (!isPasswordValid) {
      return res.status(401).json({
        error: 'Identifiants invalides',
        details: ['Email/nom d\'utilisateur ou mot de passe incorrect']
      });
    }
    
    // Mettre à jour le statut et la dernière connexion
    user.status = 'online';
    user.lastSeen = new Date();
    
    // Générer les tokens
    const { accessToken, refreshToken } = generateTokens(user._id);
    
    // Sauvegarder le refresh token
    user.refreshTokens.push({
      token: refreshToken,
      createdAt: new Date()
    });
    
    // Nettoyer les anciens refresh tokens (plus de 7 jours)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    user.refreshTokens = user.refreshTokens.filter(rt => rt.createdAt > sevenDaysAgo);
    
    await user.save();
    
    res.json({
      message: 'Connexion réussie',
      user: user.getPublicProfile(),
      tokens: {
        accessToken,
        refreshToken
      }
    });
    
  } catch (error) {
    console.error('Erreur lors de la connexion:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur',
      details: ['Impossible de se connecter']
    });
  }
});

// POST /api/auth/refresh - Renouveler le token d'accès
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.body;
    
    if (!refreshToken) {
      return res.status(401).json({
        error: 'Refresh token requis'
      });
    }
    
    // Vérifier le refresh token
    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (error) {
      return res.status(401).json({
        error: 'Refresh token invalide ou expiré'
      });
    }
    
    // Trouver l'utilisateur
    const user = await User.findById(decoded.userId);
    
    if (!user) {
      return res.status(401).json({
        error: 'Utilisateur non trouvé'
      });
    }
    
    // Vérifier si le refresh token existe dans la base de données
    const tokenExists = user.refreshTokens.some(rt => rt.token === refreshToken);
    
    if (!tokenExists) {
      return res.status(401).json({
        error: 'Refresh token non valide'
      });
    }
    
    // Générer de nouveaux tokens
    const { accessToken, refreshToken: newRefreshToken } = generateTokens(user._id);
    
    // Remplacer l'ancien refresh token par le nouveau
    user.refreshTokens = user.refreshTokens.filter(rt => rt.token !== refreshToken);
    user.refreshTokens.push({
      token: newRefreshToken,
      createdAt: new Date()
    });
    
    await user.save();
    
    res.json({
      message: 'Tokens renouvelés',
      tokens: {
        accessToken,
        refreshToken: newRefreshToken
      }
    });
    
  } catch (error) {
    console.error('Erreur lors du renouvellement du token:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/auth/logout - Déconnexion
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    const { refreshToken } = req.body;
    
    // Mettre à jour le statut de l'utilisateur
    req.user.status = 'offline';
    req.user.lastSeen = new Date();
    
    // Supprimer le refresh token spécifique ou tous les tokens
    if (refreshToken) {
      req.user.refreshTokens = req.user.refreshTokens.filter(rt => rt.token !== refreshToken);
    } else {
      req.user.refreshTokens = []; // Déconnexion de tous les appareils
    }
    
    await req.user.save();
    
    res.json({
      message: 'Déconnexion réussie'
    });
    
  } catch (error) {
    console.error('Erreur lors de la déconnexion:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/auth/me - Obtenir les informations de l'utilisateur connecté
router.get('/me', authenticateToken, async (req, res) => {
  try {
    // Récupérer l'utilisateur avec ses serveurs et amis
    const user = await User.findById(req.userId)
      .populate('friends', 'username avatar status lastSeen')
      .populate('servers', 'name icon memberCount')
      .select('-password -refreshTokens');
    
    if (!user) {
      return res.status(404).json({
        error: 'Utilisateur non trouvé'
      });
    }
    
    res.json({
      user: user
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération du profil:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// PUT /api/auth/change-password - Changer le mot de passe
router.put('/change-password', authenticateToken, [
  body('currentPassword')
    .notEmpty()
    .withMessage('Mot de passe actuel requis'),
  
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('Le nouveau mot de passe doit faire au moins 6 caractères')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Le nouveau mot de passe doit contenir au moins une minuscule, une majuscule et un chiffre')
], async (req, res) => {
  try {
    // Vérifier les erreurs de validation
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { currentPassword, newPassword } = req.body;
    
    // Récupérer l'utilisateur avec le mot de passe
    const user = await User.findById(req.userId);
    
    // Vérifier le mot de passe actuel
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        error: 'Mot de passe actuel incorrect'
      });
    }
    
    // Mettre à jour le mot de passe
    user.password = newPassword;
    
    // Invalider tous les refresh tokens existants
    user.refreshTokens = [];
    
    await user.save();
    
    res.json({
      message: 'Mot de passe changé avec succès. Veuillez vous reconnecter.'
    });
    
  } catch (error) {
    console.error('Erreur lors du changement de mot de passe:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/auth/verify-email - Vérification d'email (fonctionnalité future)
router.post('/verify-email', (req, res) => {
  res.status(501).json({
    error: 'Fonctionnalité non implémentée',
    message: 'La vérification d\'email sera ajoutée dans une future version'
  });
});

// POST /api/auth/forgot-password - Mot de passe oublié (fonctionnalité future)
router.post('/forgot-password', (req, res) => {
  res.status(501).json({
    error: 'Fonctionnalité non implémentée',
    message: 'La récupération de mot de passe sera ajoutée dans une future version'
  });
});

module.exports = router;