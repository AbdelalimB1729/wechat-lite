// Middleware d'authentification JWT
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Middleware pour vérifier le token JWT
const authenticateToken = async (req, res, next) => {
  try {
    // Récupérer le token depuis le header Authorization
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Format: "Bearer TOKEN"
    
    if (!token) {
      return res.status(401).json({
        error: 'Token d\'accès requis',
        code: 'NO_TOKEN'
      });
    }
    
    // Vérifier et décoder le token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Récupérer l'utilisateur depuis la base de données
    const user = await User.findById(decoded.userId).select('-password -refreshTokens');
    
    if (!user) {
      return res.status(401).json({
        error: 'Utilisateur non trouvé',
        code: 'USER_NOT_FOUND'
      });
    }
    
    // Vérifier si l'utilisateur n'est pas banni ou suspendu
    if (user.status === 'banned' || user.status === 'suspended') {
      return res.status(403).json({
        error: 'Compte suspendu ou banni',
        code: 'ACCOUNT_SUSPENDED'
      });
    }
    
    // Ajouter l'utilisateur à la requête
    req.user = user;
    req.userId = user._id;
    
    next();
  } catch (error) {
    console.error('Erreur d\'authentification:', error);
    
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        error: 'Token invalide',
        code: 'INVALID_TOKEN'
      });
    }
    
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: 'Token expiré',
        code: 'TOKEN_EXPIRED'
      });
    }
    
    return res.status(500).json({
      error: 'Erreur d\'authentification',
      code: 'AUTH_ERROR'
    });
  }
};

// Middleware optionnel - ne bloque pas si pas de token
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.userId).select('-password -refreshTokens');
      
      if (user && user.status !== 'banned' && user.status !== 'suspended') {
        req.user = user;
        req.userId = user._id;
      }
    }
    
    next();
  } catch (error) {
    // En cas d'erreur, continuer sans utilisateur authentifié
    next();
  }
};

// Middleware pour vérifier les rôles
const requireRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentification requise',
        code: 'AUTH_REQUIRED'
      });
    }
    
    // Convertir en tableau si c'est une chaîne
    const allowedRoles = Array.isArray(roles) ? roles : [roles];
    
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'Permissions insuffisantes',
        code: 'INSUFFICIENT_PERMISSIONS',
        required: allowedRoles,
        current: req.user.role
      });
    }
    
    next();
  };
};

// Middleware pour vérifier les permissions de serveur
const requireServerPermission = (permission) => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: 'Authentification requise',
          code: 'AUTH_REQUIRED'
        });
      }
      
      const serverId = req.params.serverId || req.params.id;
      
      if (!serverId) {
        return res.status(400).json({
          error: 'ID de serveur requis',
          code: 'SERVER_ID_REQUIRED'
        });
      }
      
      const Server = require('../models/Server');
      const server = await Server.findById(serverId);
      
      if (!server) {
        return res.status(404).json({
          error: 'Serveur non trouvé',
          code: 'SERVER_NOT_FOUND'
        });
      }
      
      // Vérifier si l'utilisateur a la permission
      if (!server.hasPermission(req.userId, permission)) {
        return res.status(403).json({
          error: 'Permission insuffisante sur ce serveur',
          code: 'INSUFFICIENT_SERVER_PERMISSION',
          required: permission
        });
      }
      
      req.server = server;
      next();
    } catch (error) {
      console.error('Erreur de vérification des permissions serveur:', error);
      return res.status(500).json({
        error: 'Erreur de vérification des permissions',
        code: 'PERMISSION_CHECK_ERROR'
      });
    }
  };
};

// Middleware pour vérifier la propriété d'une ressource
const requireOwnership = (model, resourceIdParam = 'id') => {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          error: 'Authentification requise',
          code: 'AUTH_REQUIRED'
        });
      }
      
      const resourceId = req.params[resourceIdParam];
      
      if (!resourceId) {
        return res.status(400).json({
          error: 'ID de ressource requis',
          code: 'RESOURCE_ID_REQUIRED'
        });
      }
      
      const Model = require(`../models/${model}`);
      const resource = await Model.findById(resourceId);
      
      if (!resource) {
        return res.status(404).json({
          error: 'Ressource non trouvée',
          code: 'RESOURCE_NOT_FOUND'
        });
      }
      
      // Vérifier la propriété
      const ownerId = resource.owner || resource.author || resource.user;
      
      if (!ownerId || ownerId.toString() !== req.userId.toString()) {
        return res.status(403).json({
          error: 'Vous n\'êtes pas propriétaire de cette ressource',
          code: 'NOT_OWNER'
        });
      }
      
      req.resource = resource;
      next();
    } catch (error) {
      console.error('Erreur de vérification de propriété:', error);
      return res.status(500).json({
        error: 'Erreur de vérification de propriété',
        code: 'OWNERSHIP_CHECK_ERROR'
      });
    }
  };
};

// Middleware pour vérifier si l'utilisateur est membre d'un serveur
const requireServerMembership = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        error: 'Authentification requise',
        code: 'AUTH_REQUIRED'
      });
    }
    
    const serverId = req.params.serverId || req.params.id;
    
    if (!serverId) {
      return res.status(400).json({
        error: 'ID de serveur requis',
        code: 'SERVER_ID_REQUIRED'
      });
    }
    
    const Server = require('../models/Server');
    const server = await Server.findById(serverId);
    
    if (!server) {
      return res.status(404).json({
        error: 'Serveur non trouvé',
        code: 'SERVER_NOT_FOUND'
      });
    }
    
    // Vérifier si l'utilisateur est membre du serveur
    const isMember = server.members.some(member => 
      member.user.toString() === req.userId.toString()
    );
    
    if (!isMember) {
      return res.status(403).json({
        error: 'Vous n\'êtes pas membre de ce serveur',
        code: 'NOT_SERVER_MEMBER'
      });
    }
    
    req.server = server;
    next();
  } catch (error) {
    console.error('Erreur de vérification d\'appartenance au serveur:', error);
    return res.status(500).json({
      error: 'Erreur de vérification d\'appartenance',
      code: 'MEMBERSHIP_CHECK_ERROR'
    });
  }
};

// Fonction utilitaire pour générer des tokens
const generateTokens = (userId) => {
  const accessToken = jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '15m' }
  );
  
  const refreshToken = jwt.sign(
    { userId, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d' }
  );
  
  return { accessToken, refreshToken };
};

// Fonction pour vérifier un refresh token
const verifyRefreshToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch (error) {
    throw error;
  }
};

module.exports = {
  authenticateToken,
  optionalAuth,
  requireRole,
  requireServerPermission,
  requireOwnership,
  requireServerMembership,
  generateTokens,
  verifyRefreshToken
};