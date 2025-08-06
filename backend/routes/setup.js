// Routes pour la configuration initiale de l'application
const express = require('express');
const User = require('../models/User');

const router = express.Router();

// POST /api/setup/admin - Créer le premier administrateur
router.post('/admin', async (req, res) => {
  try {
    // Vérifier s'il existe déjà un admin
    const existingAdmin = await User.findOne({ role: 'admin' });
    
    if (existingAdmin) {
      return res.status(409).json({
        error: 'Un administrateur existe déjà',
        admin: {
          username: existingAdmin.username,
          email: existingAdmin.email
        }
      });
    }

    const { username = 'admin', email = 'admin@wechat.local', password = 'admin123' } = req.body;

    // Vérifier si l'utilisateur existe déjà
    const existingUser = await User.findOne({
      $or: [{ username }, { email }]
    });

    if (existingUser) {
      // Promouvoir l'utilisateur existant en admin
      existingUser.role = 'admin';
      await existingUser.save();
      
      return res.json({
        message: 'Utilisateur promu administrateur avec succès',
        admin: {
          username: existingUser.username,
          email: existingUser.email,
          role: existingUser.role
        }
      });
    }

    // Créer le nouvel administrateur
    const admin = new User({
      username,
      email,
      password,
      role: 'admin',
      status: 'online'
    });

    await admin.save();

    res.status(201).json({
      message: 'Administrateur créé avec succès',
      admin: {
        username: admin.username,
        email: admin.email,
        role: admin.role
      },
      warning: 'Changez le mot de passe par défaut après la première connexion !'
    });

  } catch (error) {
    console.error('Erreur lors de la création de l\'administrateur:', error);
    
    if (error.code === 11000) {
      return res.status(409).json({
        error: 'Un utilisateur avec ce nom ou cet email existe déjà'
      });
    }
    
    res.status(500).json({
      error: 'Erreur lors de la création de l\'administrateur',
      details: error.message
    });
  }
});

// GET /api/setup/status - Vérifier le statut de configuration
router.get('/status', async (req, res) => {
  try {
    const adminExists = await User.findOne({ role: 'admin' });
    const userCount = await User.countDocuments();
    
    res.json({
      adminExists: !!adminExists,
      userCount,
      needsSetup: !adminExists
    });
  } catch (error) {
    res.status(500).json({
      error: 'Erreur lors de la vérification du statut'
    });
  }
});

module.exports = router;