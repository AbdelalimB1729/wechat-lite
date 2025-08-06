// Routes pour la gestion des messages
const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const Message = require('../models/Message');
const Server = require('../models/Server');
const User = require('../models/User');
const { authenticateToken, requireServerMembership } = require('../middleware/auth');

const router = express.Router();

// GET /api/messages - Obtenir les messages d'un salon (avec pagination)
router.get('/', authenticateToken, [
  query('channelId').isMongoId().withMessage('ID de salon invalide'),
  query('serverId').optional().isMongoId().withMessage('ID de serveur invalide'),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('before').optional().isMongoId().withMessage('ID de message invalide pour before'),
  query('after').optional().isMongoId().withMessage('ID de message invalide pour after')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Paramètres invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { channelId, serverId, page = 1, limit = 50, before, after } = req.query;
    
    // Vérifier les permissions si c'est un serveur
    if (serverId) {
      const server = await Server.findById(serverId);
      if (!server || !server.hasPermission(req.userId, 'READ_MESSAGE_HISTORY')) {
        return res.status(403).json({
          error: 'Permission insuffisante pour lire l\'historique des messages'
        });
      }
    }
    
    // Construire la requête
    const query = {
      channelId,
      isDeleted: false
    };
    
    if (serverId) {
      query.serverId = serverId;
    } else {
      query.serverId = null; // Messages privés
    }
    
    // Pagination par ID de message (plus efficace que skip/limit)
    if (before) {
      query._id = { $lt: before };
    } else if (after) {
      query._id = { $gt: after };
    }
    
    const messages = await Message.find(query)
      .populate('author', 'username avatar role status')
      .populate('replyTo', 'content author')
      .populate('mentions.users', 'username')
      .sort({ createdAt: after ? 1 : -1 })
      .limit(limit);
    
    // Si on utilise 'after', on inverse l'ordre pour avoir les plus récents en dernier
    if (after) {
      messages.reverse();
    }
    
    // Obtenir les messages épinglés pour ce salon
    const pinnedMessages = await Message.find({
      channelId,
      serverId: serverId || null,
      isPinned: true,
      isDeleted: false
    })
    .populate('author', 'username avatar role')
    .sort({ pinnedAt: -1 })
    .limit(10);
    
    res.json({
      messages,
      pinnedMessages,
      pagination: {
        hasMore: messages.length === limit,
        oldest: messages.length > 0 ? messages[0]._id : null,
        newest: messages.length > 0 ? messages[messages.length - 1]._id : null
      }
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des messages:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/messages - Créer un nouveau message
router.post('/', authenticateToken, [
  body('content')
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Le contenu doit faire entre 1 et 2000 caractères'),
  body('channelId').isMongoId().withMessage('ID de salon invalide'),
  body('serverId').optional().isMongoId().withMessage('ID de serveur invalide'),
  body('type').optional().isIn(['DEFAULT', 'SYSTEM', 'JOIN', 'LEAVE', 'COMMAND']),
  body('replyTo').optional().isMongoId().withMessage('ID de message invalide pour replyTo'),
  body('embeds').optional().isArray({ max: 10 }).withMessage('Maximum 10 embeds par message')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { content, channelId, serverId, type = 'DEFAULT', replyTo, embeds = [] } = req.body;
    
    // Vérifier les permissions si c'est un serveur
    if (serverId) {
      const server = await Server.findById(serverId);
      if (!server || !server.hasPermission(req.userId, 'SEND_MESSAGES')) {
        return res.status(403).json({
          error: 'Permission insuffisante pour envoyer des messages'
        });
      }
      
      // Vérifier que le salon existe
      const channelExists = server.channels.some(ch => ch._id.toString() === channelId);
      if (!channelExists) {
        return res.status(404).json({
          error: 'Salon non trouvé'
        });
      }
    }
    
    // Vérifier le message de réponse s'il existe
    if (replyTo) {
      const originalMessage = await Message.findById(replyTo);
      if (!originalMessage || originalMessage.channelId.toString() !== channelId) {
        return res.status(400).json({
          error: 'Message de réponse invalide'
        });
      }
    }
    
    // Créer le message
    const message = new Message({
      content,
      author: req.userId,
      channelId,
      serverId: serverId || null,
      type,
      replyTo,
      embeds
    });
    
    await message.save();
    
    // Mettre à jour l'activité du salon (pour les salons éphémères)
    if (serverId) {
      await Server.updateOne(
        { _id: serverId, 'channels._id': channelId },
        { 
          $set: { 'channels.$.lastActivity': new Date() },
          $inc: { 'stats.totalMessages': 1 }
        }
      );
    }
    
    // Populer les informations nécessaires
    await message.populate([
      { path: 'author', select: 'username avatar role status' },
      { path: 'replyTo', select: 'content author', populate: { path: 'author', select: 'username avatar' } },
      { path: 'mentions.users', select: 'username' }
    ]);
    
    res.status(201).json({
      message: 'Message envoyé avec succès',
      data: message
    });
    
  } catch (error) {
    console.error('Erreur lors de la création du message:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// PUT /api/messages/:id - Éditer un message
router.put('/:id', authenticateToken, [
  param('id').isMongoId().withMessage('ID de message invalide'),
  body('content')
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Le contenu doit faire entre 1 et 2000 caractères')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { content } = req.body;
    
    const message = await Message.findById(req.params.id);
    
    if (!message) {
      return res.status(404).json({
        error: 'Message non trouvé'
      });
    }
    
    // Vérifier que l'utilisateur est l'auteur du message
    if (message.author.toString() !== req.userId.toString()) {
      return res.status(403).json({
        error: 'Vous ne pouvez éditer que vos propres messages'
      });
    }
    
    // Vérifier que le message n'est pas trop ancien (15 minutes)
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    if (message.createdAt < fifteenMinutesAgo) {
      return res.status(400).json({
        error: 'Les messages de plus de 15 minutes ne peuvent pas être édités'
      });
    }
    
    // Éditer le message
    await message.editMessage(content, req.userId);
    
    // Populer les informations nécessaires
    await message.populate([
      { path: 'author', select: 'username avatar role status' },
      { path: 'mentions.users', select: 'username' }
    ]);
    
    res.json({
      message: 'Message édité avec succès',
      data: message
    });
    
  } catch (error) {
    console.error('Erreur lors de l\'édition du message:', error);
    res.status(500).json({
      error: error.message || 'Erreur interne du serveur'
    });
  }
});

// DELETE /api/messages/:id - Supprimer un message
router.delete('/:id', authenticateToken, [
  param('id').isMongoId().withMessage('ID de message invalide')
], async (req, res) => {
  try {
    const message = await Message.findById(req.params.id);
    
    if (!message) {
      return res.status(404).json({
        error: 'Message non trouvé'
      });
    }
    
    // Vérifier les permissions
    let canDelete = message.author.toString() === req.userId.toString();
    
    // Si ce n'est pas l'auteur, vérifier les permissions de modération
    if (!canDelete && message.serverId) {
      const server = await Server.findById(message.serverId);
      canDelete = server && server.hasPermission(req.userId, 'MANAGE_MESSAGES');
    }
    
    if (!canDelete) {
      return res.status(403).json({
        error: 'Permission insuffisante pour supprimer ce message'
      });
    }
    
    // Supprimer le message
    await message.deleteMessage(req.userId);
    
    res.json({
      message: 'Message supprimé avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors de la suppression du message:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/messages/:id/reactions - Ajouter/supprimer une réaction
router.post('/:id/reactions', authenticateToken, [
  param('id').isMongoId().withMessage('ID de message invalide'),
  body('emoji')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Emoji invalide')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { emoji } = req.body;
    
    const message = await Message.findById(req.params.id);
    
    if (!message) {
      return res.status(404).json({
        error: 'Message non trouvé'
      });
    }
    
    // Vérifier les permissions si c'est un serveur
    if (message.serverId) {
      const server = await Server.findById(message.serverId);
      if (!server || !server.hasPermission(req.userId, 'ADD_REACTIONS')) {
        return res.status(403).json({
          error: 'Permission insuffisante pour ajouter des réactions'
        });
      }
    }
    
    // Ajouter/supprimer la réaction
    await message.addReaction(emoji, req.userId);
    
    res.json({
      message: 'Réaction mise à jour avec succès',
      reactions: message.reactions
    });
    
  } catch (error) {
    console.error('Erreur lors de la gestion de la réaction:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/messages/:id/pin - Épingler/désépingler un message
router.post('/:id/pin', authenticateToken, [
  param('id').isMongoId().withMessage('ID de message invalide')
], async (req, res) => {
  try {
    const message = await Message.findById(req.params.id);
    
    if (!message) {
      return res.status(404).json({
        error: 'Message non trouvé'
      });
    }
    
    // Vérifier les permissions
    let canPin = false;
    
    if (message.serverId) {
      const server = await Server.findById(message.serverId);
      canPin = server && server.hasPermission(req.userId, 'MANAGE_MESSAGES');
    } else {
      // Pour les DMs, seuls les participants peuvent épingler
      canPin = message.author.toString() === req.userId.toString();
    }
    
    if (!canPin) {
      return res.status(403).json({
        error: 'Permission insuffisante pour épingler des messages'
      });
    }
    
    // Vérifier la limite de messages épinglés (50 par salon)
    if (!message.isPinned) {
      const pinnedCount = await Message.countDocuments({
        channelId: message.channelId,
        serverId: message.serverId,
        isPinned: true,
        isDeleted: false
      });
      
      if (pinnedCount >= 50) {
        return res.status(400).json({
          error: 'Limite de messages épinglés atteinte (50 par salon)'
        });
      }
    }
    
    // Épingler/désépingler le message
    await message.togglePin(req.userId);
    
    res.json({
      message: message.isPinned ? 'Message épinglé avec succès' : 'Message désépinglé avec succès',
      isPinned: message.isPinned
    });
    
  } catch (error) {
    console.error('Erreur lors de l\'épinglage du message:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/messages/search - Rechercher des messages
router.get('/search', authenticateToken, [
  query('q')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Requête de recherche invalide'),
  query('channelId').optional().isMongoId().withMessage('ID de salon invalide'),
  query('serverId').optional().isMongoId().withMessage('ID de serveur invalide'),
  query('userId').optional().isMongoId().withMessage('ID d\'utilisateur invalide'),
  query('limit').optional().isInt({ min: 1, max: 50 }).toInt(),
  query('offset').optional().isInt({ min: 0 }).toInt()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Paramètres de recherche invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { q, channelId, serverId, userId, limit = 25, offset = 0 } = req.query;
    
    // Construire la requête de recherche
    const searchQuery = {
      $text: { $search: q },
      isDeleted: false
    };
    
    if (channelId) searchQuery.channelId = channelId;
    if (serverId) searchQuery.serverId = serverId;
    if (userId) searchQuery.author = userId;
    
    // Vérifier les permissions si c'est un serveur spécifique
    if (serverId) {
      const server = await Server.findById(serverId);
      if (!server || !server.hasPermission(req.userId, 'READ_MESSAGE_HISTORY')) {
        return res.status(403).json({
          error: 'Permission insuffisante pour rechercher dans ce serveur'
        });
      }
    }
    
    const messages = await Message.find(searchQuery)
      .populate('author', 'username avatar role')
      .populate('mentions.users', 'username')
      .sort({ score: { $meta: 'textScore' }, createdAt: -1 })
      .limit(limit)
      .skip(offset)
      .select('-editHistory');
    
    const total = await Message.countDocuments(searchQuery);
    
    res.json({
      messages,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total
      },
      query: q
    });
    
  } catch (error) {
    console.error('Erreur lors de la recherche de messages:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/messages/:id/thread - Obtenir les réponses à un message (thread)
router.get('/:id/thread', authenticateToken, [
  param('id').isMongoId().withMessage('ID de message invalide'),
  query('limit').optional().isInt({ min: 1, max: 50 }).toInt()
], async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    
    const originalMessage = await Message.findById(req.params.id);
    
    if (!originalMessage) {
      return res.status(404).json({
        error: 'Message non trouvé'
      });
    }
    
    // Vérifier les permissions
    if (originalMessage.serverId) {
      const server = await Server.findById(originalMessage.serverId);
      if (!server || !server.hasPermission(req.userId, 'READ_MESSAGE_HISTORY')) {
        return res.status(403).json({
          error: 'Permission insuffisante'
        });
      }
    }
    
    // Obtenir les réponses
    const replies = await Message.find({
      replyTo: req.params.id,
      isDeleted: false
    })
    .populate('author', 'username avatar role status')
    .populate('mentions.users', 'username')
    .sort({ createdAt: 1 })
    .limit(limit);
    
    res.json({
      originalMessage: originalMessage,
      replies,
      totalReplies: replies.length
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération du thread:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/messages/pinned - Obtenir les messages épinglés d'un salon
router.get('/pinned', authenticateToken, [
  query('channelId').isMongoId().withMessage('ID de salon invalide'),
  query('serverId').optional().isMongoId().withMessage('ID de serveur invalide')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Paramètres invalides',
        details: errors.array().map(err => err.msg)
      });
    }
    
    const { channelId, serverId } = req.query;
    
    // Vérifier les permissions si c'est un serveur
    if (serverId) {
      const server = await Server.findById(serverId);
      if (!server || !server.hasPermission(req.userId, 'READ_MESSAGE_HISTORY')) {
        return res.status(403).json({
          error: 'Permission insuffisante'
        });
      }
    }
    
    const pinnedMessages = await Message.getPinnedMessages(channelId);
    
    res.json({
      pinnedMessages
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des messages épinglés:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

module.exports = router;