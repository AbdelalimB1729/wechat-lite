// Routes pour la console d'administration
const express = require('express');
const { body, param, query, validationResult } = require('express-validator');
const User = require('../models/User');
const Server = require('../models/Server');
const Message = require('../models/Message');
const AuditLog = require('../models/AuditLog');
const { authenticateToken, requireRole, requireServerPermission } = require('../middleware/auth');

const router = express.Router();

// ===== DASHBOARD ADMINISTRATEUR GLOBAL =====

// GET /api/admin/dashboard - Tableau de bord administrateur
router.get('/dashboard', authenticateToken, requireRole(['admin', 'modo']), async (req, res) => {
  try {
    const stats = await Promise.all([
      User.countDocuments({}),
      Server.countDocuments({}),
      Message.countDocuments({ isDeleted: false }),
      User.countDocuments({ status: 'online' }),
      Server.countDocuments({ 'settings.isPublic': true }),
      Message.countDocuments({ 
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        isDeleted: false 
      })
    ]);

    const [totalUsers, totalServers, totalMessages, onlineUsers, publicServers, messagesLast24h] = stats;

    // Statistiques par jour (7 derniers jours)
    const weeklyStats = await Message.aggregate([
      {
        $match: {
          createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
          isDeleted: false
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Top 5 serveurs les plus actifs
    const topServers = await Server.aggregate([
      { $sort: { 'stats.totalMessages': -1 } },
      { $limit: 5 },
      {
        $project: {
          name: 1,
          memberCount: { $size: '$members' },
          totalMessages: '$stats.totalMessages'
        }
      }
    ]);

    res.json({
      globalStats: {
        totalUsers,
        totalServers,
        totalMessages,
        onlineUsers,
        publicServers,
        messagesLast24h
      },
      weeklyStats,
      topServers
    });

  } catch (error) {
    console.error('Erreur lors de la récupération du dashboard admin:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/admin/users - Gestion des utilisateurs
router.get('/users', authenticateToken, requireRole(['admin', 'modo']), [
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('search').optional().trim().isLength({ max: 100 }),
  query('role').optional().isIn(['user', 'modo', 'admin']),
  query('status').optional().isIn(['online', 'idle', 'dnd', 'offline'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Paramètres invalides',
        details: errors.array().map(err => err.msg)
      });
    }

    const { page = 1, limit = 50, search, role, status } = req.query;
    const skip = (page - 1) * limit;

    // Construire le filtre de recherche
    const filter = {};
    if (search) {
      filter.$or = [
        { username: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }
    if (role) filter.role = role;
    if (status) filter.status = status;

    const users = await User.find(filter)
      .select('username email avatar status role reputation lastSeen createdAt servers')
      .populate('servers', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await User.countDocuments(filter);

    res.json({
      users,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Erreur lors de la récupération des utilisateurs:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// PUT /api/admin/users/:id/role - Modifier le rôle d'un utilisateur
router.put('/users/:id/role', authenticateToken, requireRole('admin'), [
  param('id').isMongoId().withMessage('ID utilisateur invalide'),
  body('role').isIn(['user', 'modo', 'admin']).withMessage('Rôle invalide'),
  body('reason').optional().trim().isLength({ max: 200 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Données invalides',
        details: errors.array().map(err => err.msg)
      });
    }

    const { role, reason = 'Changement de rôle administratif' } = req.body;
    const targetUserId = req.params.id;

    // Ne pas pouvoir modifier son propre rôle
    if (targetUserId === req.userId.toString()) {
      return res.status(400).json({
        error: 'Vous ne pouvez pas modifier votre propre rôle'
      });
    }

    const user = await User.findByIdAndUpdate(
      targetUserId,
      { role },
      { new: true }
    ).select('username email role');

    if (!user) {
      return res.status(404).json({
        error: 'Utilisateur non trouvé'
      });
    }

    // Logger l'action
    await AuditLog.createLog({
      user: req.userId,
      target: targetUserId,
      action: 'ROLE_UPDATED',
      reason: reason,
      details: {
        newRole: role,
        changedBy: req.user.username
      }
    });

    res.json({
      message: 'Rôle utilisateur mis à jour avec succès',
      user
    });

  } catch (error) {
    console.error('Erreur lors de la modification du rôle:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// ===== MODÉRATION PAR SERVEUR =====

// GET /api/admin/servers/:id/audit - Logs d'audit d'un serveur
router.get('/servers/:id/audit', authenticateToken, requireServerPermission('VIEW_AUDIT_LOG'), [
  param('id').isMongoId().withMessage('ID serveur invalide'),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('action').optional().trim(),
  query('user').optional().isMongoId(),
  query('dateFrom').optional().isISO8601(),
  query('dateTo').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Paramètres invalides',
        details: errors.array().map(err => err.msg)
      });
    }

    const { page = 1, limit = 50, action, user, dateFrom, dateTo } = req.query;
    const serverId = req.params.id;

    const logs = await AuditLog.getServerLogs(serverId, {
      page,
      limit,
      action,
      user,
      dateFrom,
      dateTo
    });

    const total = await AuditLog.countDocuments({
      server: serverId,
      ...(action && { action }),
      ...(user && { user }),
      ...(dateFrom || dateTo) && {
        createdAt: {
          ...(dateFrom && { $gte: new Date(dateFrom) }),
          ...(dateTo && { $lte: new Date(dateTo) })
        }
      }
    });

    res.json({
      logs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Erreur lors de la récupération des logs d\'audit:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/admin/servers/:id/stats - Statistiques d'un serveur
router.get('/servers/:id/stats', authenticateToken, requireServerPermission('MANAGE_GUILD'), [
  param('id').isMongoId().withMessage('ID serveur invalide'),
  query('days').optional().isInt({ min: 1, max: 365 }).toInt()
], async (req, res) => {
  try {
    const serverId = req.params.id;
    const days = req.query.days || 7;

    // Statistiques générales
    const server = await Server.findById(serverId);
    if (!server) {
      return res.status(404).json({ error: 'Serveur non trouvé' });
    }

    // Statistiques d'audit
    const auditStats = await AuditLog.getServerStats(serverId, days);

    // Messages par jour
    const messageStats = await Message.aggregate([
      {
        $match: {
          serverId: server._id,
          createdAt: { $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) },
          isDeleted: false
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Utilisateurs les plus actifs
    const activeUsers = await Message.aggregate([
      {
        $match: {
          serverId: server._id,
          createdAt: { $gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) },
          isDeleted: false
        }
      },
      {
        $group: {
          _id: '$author',
          messageCount: { $sum: 1 }
        }
      },
      { $sort: { messageCount: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user'
        }
      },
      {
        $project: {
          messageCount: 1,
          username: { $first: '$user.username' },
          avatar: { $first: '$user.avatar' }
        }
      }
    ]);

    res.json({
      serverInfo: {
        name: server.name,
        memberCount: server.memberCount,
        channelCount: server.channels.length,
        createdAt: server.createdAt,
        stats: server.stats
      },
      auditStats,
      messageStats,
      activeUsers,
      period: `${days} derniers jours`
    });

  } catch (error) {
    console.error('Erreur lors de la récupération des statistiques:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/admin/servers/:id/moderation - Actions de modération d'un serveur
router.get('/servers/:id/moderation', authenticateToken, requireServerPermission('KICK_MEMBERS'), [
  param('id').isMongoId().withMessage('ID serveur invalide')
], async (req, res) => {
  try {
    const server = await Server.findById(req.params.id)
      .populate('bannedUsers.user', 'username avatar')
      .populate('bannedUsers.moderator', 'username')
      .populate('mutedUsers.user', 'username avatar')
      .populate('mutedUsers.moderator', 'username')
      .populate('warnings.user', 'username avatar')
      .populate('warnings.moderator', 'username');

    if (!server) {
      return res.status(404).json({ error: 'Serveur non trouvé' });
    }

    // Nettoyer les bannissements et mutes expirés
    const now = new Date();
    server.bannedUsers = server.bannedUsers.filter(ban => {
      return !ban.expiresAt || ban.expiresAt > now;
    });
    server.mutedUsers = server.mutedUsers.filter(mute => {
      return !mute.expiresAt || mute.expiresAt > now;
    });

    await server.save();

    res.json({
      bannedUsers: server.bannedUsers,
      mutedUsers: server.mutedUsers,
      warnings: server.warnings.slice(-50), // 50 derniers avertissements
      stats: {
        totalBans: server.stats.totalBans,
        totalKicks: server.stats.totalKicks,
        totalWarnings: server.stats.totalWarnings
      }
    });

  } catch (error) {
    console.error('Erreur lors de la récupération des actions de modération:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// POST /api/admin/servers/:id/cleanup - Nettoyer un serveur
router.post('/servers/:id/cleanup', authenticateToken, requireServerPermission('MANAGE_GUILD'), [
  param('id').isMongoId().withMessage('ID serveur invalide'),
  body('action').isIn(['expired_bans', 'expired_mutes', 'ephemeral_channels', 'old_messages']),
  body('days').optional().isInt({ min: 1, max: 365 }).toInt()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Paramètres invalides',
        details: errors.array().map(err => err.msg)
      });
    }

    const { action, days = 30 } = req.body;
    const serverId = req.params.id;
    const server = await Server.findById(serverId);

    if (!server) {
      return res.status(404).json({ error: 'Serveur non trouvé' });
    }

    let result = { cleaned: 0, message: '' };

    switch (action) {
      case 'expired_bans':
        const initialBans = server.bannedUsers.length;
        server.bannedUsers = server.bannedUsers.filter(ban => {
          return !ban.expiresAt || ban.expiresAt > new Date();
        });
        result.cleaned = initialBans - server.bannedUsers.length;
        result.message = `${result.cleaned} bannissement(s) expiré(s) supprimé(s)`;
        break;

      case 'expired_mutes':
        const initialMutes = server.mutedUsers.length;
        server.mutedUsers = server.mutedUsers.filter(mute => {
          return !mute.expiresAt || mute.expiresAt > new Date();
        });
        result.cleaned = initialMutes - server.mutedUsers.length;
        result.message = `${result.cleaned} sourdine(s) expirée(s) supprimée(s)`;
        break;

      case 'ephemeral_channels':
        const initialChannels = server.channels.length;
        server.cleanupEphemeralChannels();
        result.cleaned = initialChannels - server.channels.length;
        result.message = `${result.cleaned} salon(s) éphémère(s) supprimé(s)`;
        break;

      case 'old_messages':
        const cutoffDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
        const deleteResult = await Message.deleteMany({
          serverId: serverId,
          createdAt: { $lt: cutoffDate },
          isPinned: false
        });
        result.cleaned = deleteResult.deletedCount;
        result.message = `${result.cleaned} ancien(s) message(s) supprimé(s)`;
        break;
    }

    await server.save();

    // Logger l'action
    await AuditLog.createLog({
      server: serverId,
      user: req.userId,
      action: 'SERVER_CLEANUP',
      details: {
        cleanupType: action,
        itemsCleaned: result.cleaned,
        days: days
      }
    });

    res.json({
      success: true,
      ...result
    });

  } catch (error) {
    console.error('Erreur lors du nettoyage du serveur:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

module.exports = router;