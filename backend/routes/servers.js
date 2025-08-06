// Routes pour la gestion des serveurs
const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const { v4: uuidv4 } = require('uuid');
const Server = require('../models/Server');
const User = require('../models/User');
const Message = require('../models/Message');
const { authenticateToken, requireServerPermission, requireServerMembership } = require('../middleware/auth');

const router = express.Router();

// GET /api/servers - Obtenir tous les serveurs de l'utilisateur
router.get('/', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.userId).populate({
      path: 'servers',
      select: 'name description icon owner members channels settings stats createdAt',
      populate: {
        path: 'owner',
        select: 'username avatar'
      }
    });
    
    // Ajouter des informations supplémentaires pour chaque serveur
    const serversWithDetails = user.servers.map(server => {
      const serverObj = server.toObject();
      serverObj.memberCount = server.memberCount;
      serverObj.isOwner = server.owner._id.toString() === req.userId.toString();
      
      // Trouver le rôle de l'utilisateur sur ce serveur
      const member = server.members.find(m => m.user.toString() === req.userId.toString());
      serverObj.userRoles = member ? member.roles : [];
      
      return serverObj;
    });
    
    res.json({
      servers: serversWithDetails
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des serveurs:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/servers - Créer un nouveau serveur
router.post('/', authenticateToken, [
  body('name')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Le nom du serveur doit faire entre 1 et 50 caractères'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('La description ne peut pas dépasser 500 caractères'),
  body('icon')
    .optional()
    .isString()
    .withMessage('L\'icône doit être une chaîne de caractères'),
  body('isPublic')
    .optional()
    .isBoolean()
    .withMessage('isPublic doit être un booléen')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { name, description = '', icon, isPublic = false } = req.body;
    
    // Créer le serveur
    const server = new Server({
      name,
      description,
      icon,
      owner: req.userId,
      settings: {
        isPublic
      }
    });
    
    // Créer les rôles par défaut
    server.createDefaultRoles();
    
    // Créer les salons par défaut
    server.createDefaultChannels();
    
    // Ajouter le propriétaire comme membre avec tous les rôles
    server.addMember(req.userId, ['@everyone', 'Owner']);
    
    // Ajouter le rôle Owner
    server.roles.push({
      _id: 'Owner',
      name: 'Owner',
      color: '#F04747',
      permissions: [
        'ADMINISTRATOR',
        'MANAGE_GUILD',
        'MANAGE_ROLES',
        'MANAGE_CHANNELS',
        'KICK_MEMBERS',
        'BAN_MEMBERS',
        'CREATE_INSTANT_INVITE',
        'CHANGE_NICKNAME',
        'MANAGE_NICKNAMES',
        'MANAGE_MESSAGES',
        'MENTION_EVERYONE',
        'VIEW_AUDIT_LOG',
        'SEND_MESSAGES',
        'READ_MESSAGE_HISTORY',
        'ADD_REACTIONS',
        'CONNECT',
        'SPEAK',
        'MUTE_MEMBERS',
        'DEAFEN_MEMBERS'
      ],
      position: 999,
      mentionable: false
    });
    
    await server.save();
    
    // Ajouter le serveur à la liste des serveurs de l'utilisateur
    await User.findByIdAndUpdate(req.userId, {
      $push: { servers: server._id }
    });
    
    // Populer les informations nécessaires pour la réponse
    await server.populate('owner', 'username avatar');
    
    res.status(201).json({
      message: 'Serveur créé avec succès',
      server: {
        ...server.toObject(),
        memberCount: server.memberCount,
        isOwner: true,
        userRoles: ['@everyone', 'Owner']
      }
    });
    
  } catch (error) {
    console.error('Erreur lors de la création du serveur:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/servers/:id - Obtenir les détails d'un serveur
router.get('/:id', authenticateToken, requireServerMembership, [
  param('id').isMongoId().withMessage('ID de serveur invalide')
], async (req, res) => {
  try {
    const server = await Server.findById(req.params.id)
      .populate('owner', 'username avatar')
      .populate('members.user', 'username avatar status lastSeen reputation');
    
    if (!server) {
      return res.status(404).json({
        error: 'Serveur non trouvé'
      });
    }
    
    // Informations sur l'utilisateur actuel
    const member = server.members.find(m => m.user._id.toString() === req.userId.toString());
    const isOwner = server.owner._id.toString() === req.userId.toString();
    
    const serverData = {
      ...server.toObject(),
      memberCount: server.memberCount,
      isOwner,
      userRoles: member ? member.roles : [],
      userPermissions: server.roles
        .filter(role => member?.roles.includes(role.name))
        .flatMap(role => role.permissions)
    };
    
    res.json({ server: serverData });
    
  } catch (error) {
    console.error('Erreur lors de la récupération du serveur:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// PUT /api/servers/:id - Mettre à jour un serveur
router.put('/:id', authenticateToken, requireServerPermission('MANAGE_GUILD'), [
  param('id').isMongoId().withMessage('ID de serveur invalide'),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Le nom du serveur doit faire entre 1 et 50 caractères'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('La description ne peut pas dépasser 500 caractères'),
  body('icon')
    .optional()
    .isURL()
    .withMessage('URL d\'icône invalide')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const allowedUpdates = ['name', 'description', 'icon', 'settings'];
    const updates = {};
    
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });
    
    const server = await Server.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate('owner', 'username avatar');
    
    res.json({
      message: 'Serveur mis à jour avec succès',
      server: server
    });
    
  } catch (error) {
    console.error('Erreur lors de la mise à jour du serveur:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// DELETE /api/servers/:id - Supprimer un serveur (propriétaire uniquement)
router.delete('/:id', authenticateToken, [
  param('id').isMongoId().withMessage('ID de serveur invalide')
], async (req, res) => {
  try {
    const server = await Server.findById(req.params.id);
    
    if (!server) {
      return res.status(404).json({
        error: 'Serveur non trouvé'
      });
    }
    
    // Vérifier que l'utilisateur est le propriétaire
    if (server.owner.toString() !== req.userId.toString()) {
      return res.status(403).json({
        error: 'Seul le propriétaire peut supprimer le serveur'
      });
    }
    
    // Supprimer tous les messages du serveur
    await Message.deleteMany({ serverId: server._id });
    
    // Supprimer le serveur de la liste des utilisateurs
    await User.updateMany(
      { servers: server._id },
      { $pull: { servers: server._id } }
    );
    
    // Supprimer le serveur
    await Server.findByIdAndDelete(req.params.id);
    
    res.json({
      message: 'Serveur supprimé avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors de la suppression du serveur:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/servers/:id/join - Rejoindre un serveur via invitation
router.post('/:id/join', authenticateToken, [
  param('id').isMongoId().withMessage('ID de serveur invalide'),
  body('inviteCode').optional().trim().isLength({ min: 4, max: 10 })
], async (req, res) => {
  try {
    const { inviteCode } = req.body;
    let server;
    
    if (inviteCode) {
      // Rejoindre via code d'invitation
      server = await Server.findOne({
        'invites.code': inviteCode.toUpperCase()
      });
      
      if (!server) {
        return res.status(404).json({
          error: 'Code d\'invitation invalide ou expiré'
        });
      }
      
      // Vérifier l'invitation
      const invite = server.invites.find(inv => inv.code === inviteCode.toUpperCase());
      
      if (invite.maxUses > 0 && invite.uses >= invite.maxUses) {
        return res.status(400).json({
          error: 'Cette invitation a atteint sa limite d\'utilisation'
        });
      }
      
      // Incrémenter l'utilisation
      invite.uses++;
      
    } else {
      // Rejoindre un serveur public
      server = await Server.findById(req.params.id);
      
      if (!server || !server.settings.isPublic) {
        return res.status(404).json({
          error: 'Serveur non trouvé ou privé'
        });
      }
    }
    
    // Vérifier si l'utilisateur est déjà membre
    const isMember = server.members.some(member => 
      member.user.toString() === req.userId.toString()
    );
    
    if (isMember) {
      return res.status(400).json({
        error: 'Vous êtes déjà membre de ce serveur'
      });
    }
    
    // Ajouter l'utilisateur au serveur
    server.addMember(req.userId);
    await server.save();
    
    // Ajouter le serveur à la liste des serveurs de l'utilisateur
    await User.findByIdAndUpdate(req.userId, {
      $push: { servers: server._id }
    });
    
    res.json({
      message: 'Vous avez rejoint le serveur avec succès',
      server: {
        _id: server._id,
        name: server.name,
        description: server.description,
        icon: server.icon,
        memberCount: server.memberCount + 1
      }
    });
    
  } catch (error) {
    console.error('Erreur lors de la jointure du serveur:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/servers/:id/leave - Quitter un serveur
router.post('/:id/leave', authenticateToken, requireServerMembership, [
  param('id').isMongoId().withMessage('ID de serveur invalide')
], async (req, res) => {
  try {
    const server = await Server.findById(req.params.id);
    
    // Le propriétaire ne peut pas quitter son propre serveur
    if (server.owner.toString() === req.userId.toString()) {
      return res.status(400).json({
        error: 'Le propriétaire ne peut pas quitter son propre serveur'
      });
    }
    
    // Supprimer l'utilisateur du serveur
    server.removeMember(req.userId);
    await server.save();
    
    // Supprimer le serveur de la liste des serveurs de l'utilisateur
    await User.findByIdAndUpdate(req.userId, {
      $pull: { servers: server._id }
    });
    
    res.json({
      message: 'Vous avez quitté le serveur avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors de la sortie du serveur:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/servers/:id/invites - Créer une invitation
router.post('/:id/invites', authenticateToken, requireServerPermission('CREATE_INSTANT_INVITE'), [
  param('id').isMongoId().withMessage('ID de serveur invalide'),
  body('maxUses').optional().isInt({ min: 0, max: 100 }).withMessage('Nombre d\'utilisations invalide'),
  body('maxAge').optional().isInt({ min: 0, max: 604800 }).withMessage('Durée invalide (max 7 jours)'),
  body('temporary').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { maxUses = 0, maxAge = 86400, temporary = false } = req.body; // 24h par défaut
    
    const server = await Server.findById(req.params.id);
    
    // Générer un code unique
    let inviteCode;
    let codeExists = true;
    
    while (codeExists) {
      inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
      codeExists = await Server.findOne({ 'invites.code': inviteCode });
    }
    
    const invite = {
      code: inviteCode,
      creator: req.userId,
      channel: server.defaultChannel?._id,
      maxUses,
      maxAge,
      temporary,
      createdAt: new Date()
    };
    
    if (maxAge > 0) {
      invite.expiresAt = new Date(Date.now() + (maxAge * 1000));
    }
    
    server.invites.push(invite);
    await server.save();
    
    res.status(201).json({
      message: 'Invitation créée avec succès',
      invite: invite
    });
    
  } catch (error) {
    console.error('Erreur lors de la création d\'invitation:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/servers/:id/invites - Obtenir les invitations d'un serveur
router.get('/:id/invites', authenticateToken, requireServerPermission('MANAGE_GUILD'), [
  param('id').isMongoId().withMessage('ID de serveur invalide')
], async (req, res) => {
  try {
    const server = await Server.findById(req.params.id)
      .populate('invites.creator', 'username avatar')
      .select('invites');
    
    res.json({
      invites: server.invites
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des invitations:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// DELETE /api/servers/:id/invites/:inviteCode - Supprimer une invitation
router.delete('/:id/invites/:inviteCode', authenticateToken, requireServerPermission('MANAGE_GUILD'), [
  param('id').isMongoId().withMessage('ID de serveur invalide'),
  param('inviteCode').trim().isLength({ min: 4, max: 10 })
], async (req, res) => {
  try {
    const server = await Server.findById(req.params.id);
    const inviteCode = req.params.inviteCode.toUpperCase();
    
    const inviteIndex = server.invites.findIndex(inv => inv.code === inviteCode);
    
    if (inviteIndex === -1) {
      return res.status(404).json({
        error: 'Invitation non trouvée'
      });
    }
    
    server.invites.splice(inviteIndex, 1);
    await server.save();
    
    res.json({
      message: 'Invitation supprimée avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors de la suppression d\'invitation:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/servers/:id/channels - Créer un nouveau salon
router.post('/:id/channels', authenticateToken, requireServerPermission('MANAGE_CHANNELS'), [
  param('id').isMongoId().withMessage('ID de serveur invalide'),
  body('name')
    .trim()
    .isLength({ min: 1, max: 30 })
    .matches(/^[a-z0-9-_]+$/)
    .withMessage('Nom de salon invalide'),
  body('type').optional().isIn(['text', 'voice']),
  body('category').optional().trim().isLength({ max: 30 }),
  body('topic').optional().trim().isLength({ max: 200 }),
  body('isEphemeral').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { name, type = 'text', category = 'Général', topic = '', isEphemeral = false } = req.body;
    
    const server = await Server.findById(req.params.id);
    
    // Vérifier si le nom est unique
    const nameExists = server.channels.some(channel => channel.name === name);
    if (nameExists) {
      return res.status(400).json({
        error: 'Un salon avec ce nom existe déjà'
      });
    }
    
    const newChannel = {
      name,
      type,
      category,
      topic,
      isEphemeral,
      createdAt: new Date()
    };
    
    server.channels.push(newChannel);
    await server.save();
    
    res.status(201).json({
      message: 'Salon créé avec succès',
      channel: newChannel
    });
    
  } catch (error) {
    console.error('Erreur lors de la création du salon:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// PUT /api/servers/:id/channels/:channelId - Modifier un salon
router.put('/:id/channels/:channelId', authenticateToken, requireServerPermission('MANAGE_CHANNELS'), [
  param('id').isMongoId().withMessage('ID de serveur invalide'),
  param('channelId').isMongoId().withMessage('ID de salon invalide'),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 30 })
    .matches(/^[a-z0-9-_]+$/)
    .withMessage('Nom de salon invalide'),
  body('topic').optional().trim().isLength({ max: 200 }),
  body('category').optional().trim().isLength({ max: 30 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const server = await Server.findById(req.params.id);
    const channelIndex = server.channels.findIndex(ch => ch._id.toString() === req.params.channelId);
    
    if (channelIndex === -1) {
      return res.status(404).json({
        error: 'Salon non trouvé'
      });
    }
    
    const allowedUpdates = ['name', 'topic', 'category'];
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        server.channels[channelIndex][key] = req.body[key];
      }
    });
    
    await server.save();
    
    res.json({
      message: 'Salon mis à jour avec succès',
      channel: server.channels[channelIndex]
    });
    
  } catch (error) {
    console.error('Erreur lors de la modification du salon:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// DELETE /api/servers/:id/channels/:channelId - Supprimer un salon
router.delete('/:id/channels/:channelId', authenticateToken, requireServerPermission('MANAGE_CHANNELS'), [
  param('id').isMongoId().withMessage('ID de serveur invalide'),
  param('channelId').isMongoId().withMessage('ID de salon invalide')
], async (req, res) => {
  try {
    const server = await Server.findById(req.params.id);
    const channelIndex = server.channels.findIndex(ch => ch._id.toString() === req.params.channelId);
    
    if (channelIndex === -1) {
      return res.status(404).json({
        error: 'Salon non trouvé'
      });
    }
    
    // Ne pas supprimer le salon général
    if (server.channels[channelIndex].name === 'general') {
      return res.status(400).json({
        error: 'Le salon général ne peut pas être supprimé'
      });
    }
    
    // Supprimer tous les messages du salon
    await Message.deleteMany({
      serverId: server._id,
      channelId: req.params.channelId
    });
    
    // Supprimer le salon
    server.channels.splice(channelIndex, 1);
    await server.save();
    
    res.json({
      message: 'Salon supprimé avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors de la suppression du salon:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

module.exports = router;