// Routes pour la gestion des utilisateurs
const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const User = require('../models/User');
const Server = require('../models/Server');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/users - Rechercher des utilisateurs (avec pagination)
router.get('/', authenticateToken, [
  query('search').optional().trim().isLength({ min: 1, max: 50 }),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 50 }).toInt()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Paramètres invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { search, page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;
    
    let query = {};
    
    // Recherche par nom d'utilisateur ou email (partielle)
    if (search) {
      query = {
        $or: [
          { username: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } }
        ]
      };
    }
    
    // Exclure l'utilisateur connecté des résultats
    query._id = { $ne: req.userId };
    
    const users = await User.find(query)
      .select('username avatar status reputation role lastSeen createdAt')
      .sort({ username: 1 })
      .skip(skip)
      .limit(limit);
    
    const total = await User.countDocuments(query);
    
    res.json({
      users: users.map(user => user.getPublicProfile()),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
    
  } catch (error) {
    console.error('Erreur lors de la recherche d\'utilisateurs:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/users/:id - Obtenir le profil d'un utilisateur
router.get('/:id', authenticateToken, [
  param('id').isMongoId().withMessage('ID utilisateur invalide')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'ID utilisateur invalide'
      });
    }
    
    const user = await User.findById(req.params.id)
      .select('username avatar status reputation role lastSeen createdAt preferences')
      .populate('servers', 'name icon memberCount');
    
    if (!user) {
      return res.status(404).json({
        error: 'Utilisateur non trouvé'
      });
    }
    
    // Vérifier si c'est un ami ou si le profil est public
    const currentUser = await User.findById(req.userId);
    const isFriend = currentUser.friends.includes(user._id);
    const isOwn = user._id.toString() === req.userId.toString();
    
    let userProfile = user.getPublicProfile();
    
    // Ajouter des informations supplémentaires pour les amis ou le propriétaire
    if (isFriend || isOwn) {
      userProfile.servers = user.servers;
      userProfile.friendCount = user.friendCount;
    }
    
    // Informations spéciales pour le propriétaire du profil
    if (isOwn) {
      userProfile.preferences = user.preferences;
      userProfile.pendingFriendRequests = user.pendingFriendRequests;
    }
    
    // Vérifier la relation d'amitié
    userProfile.relationship = 'none';
    if (isOwn) {
      userProfile.relationship = 'self';
    } else if (isFriend) {
      userProfile.relationship = 'friend';
    } else if (currentUser.friendRequests.some(req => req.from.toString() === user._id.toString())) {
      userProfile.relationship = 'incoming_request';
    } else if (user.friendRequests.some(req => req.from.toString() === req.userId.toString())) {
      userProfile.relationship = 'outgoing_request';
    } else if (currentUser.blockedUsers.includes(user._id)) {
      userProfile.relationship = 'blocked';
    }
    
    res.json({ user: userProfile });
    
  } catch (error) {
    console.error('Erreur lors de la récupération du profil:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// PUT /api/users/:id - Mettre à jour le profil utilisateur
router.put('/:id', authenticateToken, [
  param('id').isMongoId().withMessage('ID utilisateur invalide'),
  body('username').optional().trim().isLength({ min: 3, max: 20 }).matches(/^[a-zA-Z0-9_-]+$/),
  body('avatar').optional().isURL().withMessage('URL d\'avatar invalide'),
  body('preferences.theme').optional().isIn(['light', 'dark']),
  body('preferences.notifications.mentions').optional().isBoolean(),
  body('preferences.notifications.messages').optional().isBoolean(),
  body('preferences.notifications.friendRequests').optional().isBoolean(),
  body('preferences.privacy.showOnlineStatus').optional().isBoolean(),
  body('preferences.privacy.allowDirectMessages').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    // Vérifier que l'utilisateur modifie son propre profil
    if (req.params.id !== req.userId.toString()) {
      return res.status(403).json({
        error: 'Vous ne pouvez modifier que votre propre profil'
      });
    }
    
    const allowedUpdates = ['username', 'avatar', 'preferences'];
    const updates = {};
    
    // Filtrer les champs autorisés
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });
    
    // Vérifier l'unicité du nom d'utilisateur
    if (updates.username) {
      const existingUser = await User.findOne({
        username: updates.username,
        _id: { $ne: req.userId }
      });
      
      if (existingUser) {
        return res.status(400).json({
          error: 'Nom d\'utilisateur déjà utilisé'
        });
      }
    }
    
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-password -refreshTokens');
    
    res.json({
      message: 'Profil mis à jour avec succès',
      user: user
    });
    
  } catch (error) {
    console.error('Erreur lors de la mise à jour du profil:', error);
    if (error.code === 11000) {
      return res.status(400).json({
        error: 'Nom d\'utilisateur déjà utilisé'
      });
    }
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/users/:id/friend-request - Envoyer une demande d'ami
router.post('/:id/friend-request', authenticateToken, [
  param('id').isMongoId().withMessage('ID utilisateur invalide'),
  body('message').optional().trim().isLength({ max: 200 }).withMessage('Message trop long')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const targetUserId = req.params.id;
    const { message = '' } = req.body;
    
    // Vérifier qu'on n'envoie pas une demande à soi-même
    if (targetUserId === req.userId.toString()) {
      return res.status(400).json({
        error: 'Vous ne pouvez pas vous envoyer une demande d\'ami à vous-même'
      });
    }
    
    // Récupérer les utilisateurs
    const [currentUser, targetUser] = await Promise.all([
      User.findById(req.userId),
      User.findById(targetUserId)
    ]);
    
    if (!targetUser) {
      return res.status(404).json({
        error: 'Utilisateur non trouvé'
      });
    }
    
    // Vérifier si c'est déjà un ami
    if (currentUser.friends.includes(targetUserId)) {
      return res.status(400).json({
        error: 'Cet utilisateur est déjà votre ami'
      });
    }
    
    // Vérifier si une demande existe déjà
    const existingRequest = targetUser.friendRequests.find(
      req => req.from.toString() === req.userId.toString()
    );
    
    if (existingRequest) {
      return res.status(400).json({
        error: 'Demande d\'ami déjà envoyée'
      });
    }
    
    // Vérifier si l'utilisateur est bloqué
    if (targetUser.blockedUsers.includes(req.userId) || currentUser.blockedUsers.includes(targetUserId)) {
      return res.status(400).json({
        error: 'Impossible d\'envoyer une demande d\'ami'
      });
    }
    
    // Ajouter la demande d'ami
    targetUser.friendRequests.push({
      from: req.userId,
      message: message,
      createdAt: new Date()
    });
    
    await targetUser.save();

    // Envoyer notification en temps réel
    const io = req.app.get('io');
    if (io) {
      // Populer les informations de l'expéditeur pour la notification
      await currentUser.populate('_id username avatar');
      
      io.to(`user:${targetUserId}`).emit('friend_request_received', {
        from: currentUser.getPublicProfile(),
        message: message,
        createdAt: new Date()
      });
    }
    
    res.json({
      message: 'Demande d\'ami envoyée avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors de l\'envoi de la demande d\'ami:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// PUT /api/users/:id/friend-request - Accepter/refuser une demande d'ami
router.put('/:id/friend-request', authenticateToken, [
  param('id').isMongoId().withMessage('ID utilisateur invalide'),
  body('action').isIn(['accept', 'reject']).withMessage('Action invalide')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const senderUserId = req.params.id;
    const { action } = req.body;
    
    const currentUser = await User.findById(req.userId);
    
    // Trouver la demande d'ami
    const requestIndex = currentUser.friendRequests.findIndex(
      req => req.from.toString() === senderUserId
    );
    
    if (requestIndex === -1) {
      return res.status(404).json({
        error: 'Demande d\'ami non trouvée'
      });
    }
    
    // Supprimer la demande
    currentUser.friendRequests.splice(requestIndex, 1);
    
    if (action === 'accept') {
      // Ajouter aux listes d'amis
      const senderUser = await User.findById(senderUserId);
      
      if (!senderUser) {
        return res.status(404).json({
          error: 'Utilisateur non trouvé'
        });
      }
      
      currentUser.friends.push(senderUserId);
      senderUser.friends.push(req.userId);
      
      await Promise.all([
        currentUser.save(),
        senderUser.save()
      ]);

      // Notification en temps réel pour l'acceptation
      const io = req.app.get('io');
      if (io) {
        io.to(`user:${senderUserId}`).emit('friend_request_accepted', {
          user: currentUser.getPublicProfile()
        });
      }
      
      res.json({
        message: 'Demande d\'ami acceptée',
        friend: senderUser.getPublicProfile()
      });
    } else {
      await currentUser.save();

      // Notification en temps réel pour le refus
      const io = req.app.get('io');
      if (io) {
        io.to(`user:${senderUserId}`).emit('friend_request_rejected', {
          user: currentUser.getPublicProfile()
        });
      }

      res.json({
        message: 'Demande d\'ami refusée'
      });
    }
    
  } catch (error) {
    console.error('Erreur lors de la gestion de la demande d\'ami:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// DELETE /api/users/:id/friend - Supprimer un ami
router.delete('/:id/friend', authenticateToken, [
  param('id').isMongoId().withMessage('ID utilisateur invalide')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'ID utilisateur invalide'
      });
    }
    
    const friendUserId = req.params.id;
    
    const [currentUser, friendUser] = await Promise.all([
      User.findById(req.userId),
      User.findById(friendUserId)
    ]);
    
    if (!friendUser) {
      return res.status(404).json({
        error: 'Utilisateur non trouvé'
      });
    }
    
    // Vérifier si c'est bien un ami
    if (!currentUser.friends.includes(friendUserId)) {
      return res.status(400).json({
        error: 'Cet utilisateur n\'est pas votre ami'
      });
    }
    
    // Supprimer de la liste d'amis des deux côtés
    currentUser.friends = currentUser.friends.filter(id => id.toString() !== friendUserId);
    friendUser.friends = friendUser.friends.filter(id => id.toString() !== req.userId.toString());
    
    await Promise.all([
      currentUser.save(),
      friendUser.save()
    ]);
    
    res.json({
      message: 'Ami supprimé avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors de la suppression d\'ami:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/users/:id/block - Bloquer un utilisateur
router.post('/:id/block', authenticateToken, [
  param('id').isMongoId().withMessage('ID utilisateur invalide')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'ID utilisateur invalide'
      });
    }
    
    const targetUserId = req.params.id;
    
    if (targetUserId === req.userId.toString()) {
      return res.status(400).json({
        error: 'Vous ne pouvez pas vous bloquer vous-même'
      });
    }
    
    const [currentUser, targetUser] = await Promise.all([
      User.findById(req.userId),
      User.findById(targetUserId)
    ]);
    
    if (!targetUser) {
      return res.status(404).json({
        error: 'Utilisateur non trouvé'
      });
    }
    
    // Vérifier si déjà bloqué
    if (currentUser.blockedUsers.includes(targetUserId)) {
      return res.status(400).json({
        error: 'Utilisateur déjà bloqué'
      });
    }
    
    // Supprimer de la liste d'amis si nécessaire
    currentUser.friends = currentUser.friends.filter(id => id.toString() !== targetUserId);
    targetUser.friends = targetUser.friends.filter(id => id.toString() !== req.userId.toString());
    
    // Supprimer les demandes d'amis en attente
    currentUser.friendRequests = currentUser.friendRequests.filter(
      req => req.from.toString() !== targetUserId
    );
    targetUser.friendRequests = targetUser.friendRequests.filter(
      req => req.from.toString() !== req.userId.toString()
    );
    
    // Ajouter à la liste des bloqués
    currentUser.blockedUsers.push(targetUserId);
    
    await Promise.all([
      currentUser.save(),
      targetUser.save()
    ]);
    
    res.json({
      message: 'Utilisateur bloqué avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors du blocage d\'utilisateur:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// DELETE /api/users/:id/block - Débloquer un utilisateur
router.delete('/:id/block', authenticateToken, [
  param('id').isMongoId().withMessage('ID utilisateur invalide')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'ID utilisateur invalide'
      });
    }
    
    const targetUserId = req.params.id;
    const currentUser = await User.findById(req.userId);
    
    // Vérifier si l'utilisateur est bloqué
    if (!currentUser.blockedUsers.includes(targetUserId)) {
      return res.status(400).json({
        error: 'Cet utilisateur n\'est pas bloqué'
      });
    }
    
    // Supprimer de la liste des bloqués
    currentUser.blockedUsers = currentUser.blockedUsers.filter(
      id => id.toString() !== targetUserId
    );
    
    await currentUser.save();
    
    res.json({
      message: 'Utilisateur débloqué avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors du déblocage d\'utilisateur:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/users/me/friends - Obtenir la liste des amis
router.get('/me/friends', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .populate('friends', 'username avatar status lastSeen reputation')
      .select('friends');
    
    res.json({
      friends: user.friends.map(friend => friend.getPublicProfile())
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des amis:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/users/me/friend-requests - Obtenir les demandes d'amis
router.get('/me/friend-requests', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .populate('friendRequests.from', 'username avatar reputation')
      .select('friendRequests');
    
    res.json({
      friendRequests: user.friendRequests
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des demandes d\'amis:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/users/me/blocked - Obtenir la liste des utilisateurs bloqués
router.get('/me/blocked', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .populate('blockedUsers', 'username avatar')
      .select('blockedUsers');
    
    res.json({
      blockedUsers: user.blockedUsers.map(user => user.getPublicProfile())
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des utilisateurs bloqués:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// Admin uniquement - GET /api/users/admin/all - Obtenir tous les utilisateurs (pagination)
router.get('/admin/all', authenticateToken, requireRole(['admin', 'modo']), [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('sortBy').optional().isIn(['username', 'email', 'createdAt', 'reputation', 'status']),
  query('sortOrder').optional().isIn(['asc', 'desc'])
], async (req, res) => {
  try {
    const { page = 1, limit = 50, sortBy = 'createdAt', sortOrder = 'desc' } = req.query;
    const skip = (page - 1) * limit;
    
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;
    
    const users = await User.find({})
      .select('username email avatar status reputation role lastSeen createdAt')
      .sort(sortOptions)
      .skip(skip)
      .limit(limit);
    
    const total = await User.countDocuments({});
    
    res.json({
      users: users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des utilisateurs (admin):', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

module.exports = router;