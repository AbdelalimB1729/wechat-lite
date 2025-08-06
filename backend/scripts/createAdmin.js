// Script pour créer un utilisateur administrateur
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

// Configuration MongoDB
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/wechat';

async function createAdmin() {
  try {
    // Connexion à MongoDB
    await mongoose.connect(MONGODB_URI);
    console.log('Connexion à MongoDB établie');

    // Données de l'administrateur
    const adminData = {
      username: 'admin',
      email: 'admin@wechat.local',
      password: 'admin123',
      role: 'admin',
      status: 'online'
    };

    // Vérifier s'il existe déjà un admin
    const existingAdmin = await User.findOne({ 
      $or: [
        { username: adminData.username },
        { email: adminData.email },
        { role: 'admin' }
      ]
    });

    if (existingAdmin) {
      console.log('Un administrateur existe déjà:', existingAdmin.username);
      
      // Mettre à jour le rôle si nécessaire
      if (existingAdmin.role !== 'admin') {
        existingAdmin.role = 'admin';
        await existingAdmin.save();
        console.log('Rôle administrateur mis à jour pour:', existingAdmin.username);
      }
      
      return existingAdmin;
    }

    // Créer le nouvel administrateur
    const admin = new User(adminData);
    await admin.save();

    console.log('Administrateur créé avec succès !');
    console.log('Username:', adminData.username);
    console.log('Email:', adminData.email);
    console.log('Mot de passe:', adminData.password);
    console.log('');
    console.log('⚠️  IMPORTANT: Changez le mot de passe par défaut après la première connexion !');

    return admin;

  } catch (error) {
    console.error('Erreur lors de la création de l\'administrateur:', error);
    
    if (error.code === 11000) {
      console.log('Un utilisateur avec ce nom ou cet email existe déjà.');
      
      // Essayer de mettre à jour le rôle
      const existingUser = await User.findOne({
        $or: [
          { username: adminData.username },
          { email: adminData.email }
        ]
      });
      
      if (existingUser) {
        existingUser.role = 'admin';
        await existingUser.save();
        console.log('Rôle administrateur attribué à l\'utilisateur existant:', existingUser.username);
        return existingUser;
      }
    }
    
    throw error;
  } finally {
    await mongoose.disconnect();
    console.log('Connexion MongoDB fermée');
  }
}

// Fonction pour réinitialiser le mot de passe admin
async function resetAdminPassword(newPassword = 'admin123') {
  try {
    await mongoose.connect(MONGODB_URI);
    
    const admin = await User.findOne({ role: 'admin' });
    if (!admin) {
      console.log('Aucun administrateur trouvé');
      return;
    }

    admin.password = newPassword;
    await admin.save();
    
    console.log('Mot de passe administrateur réinitialisé');
    console.log('Nouveau mot de passe:', newPassword);
    
  } catch (error) {
    console.error('Erreur lors de la réinitialisation:', error);
  } finally {
    await mongoose.disconnect();
  }
}

// Exécuter le script
if (require.main === module) {
  const command = process.argv[2];
  
  if (command === 'reset-password') {
    const newPassword = process.argv[3] || 'admin123';
    resetAdminPassword(newPassword);
  } else {
    createAdmin();
  }
}

module.exports = { createAdmin, resetAdminPassword };