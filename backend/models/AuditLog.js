// Modèle pour les logs d'audit des serveurs
const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  server: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Server',
    required: true
  },
  
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  target: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  
  action: {
    type: String,
    required: true,
    enum: [
      // Actions générales
      'SERVER_CREATED',
      'SERVER_UPDATED',
      'SERVER_DELETED',
      
      // Actions de membres
      'MEMBER_JOINED',
      'MEMBER_LEFT',
      'MEMBER_KICKED',
      'MEMBER_BANNED',
      'MEMBER_UNBANNED',
      'MEMBER_UPDATED',
      
      // Actions de rôles
      'ROLE_CREATED',
      'ROLE_UPDATED',
      'ROLE_DELETED',
      'ROLE_ASSIGNED',
      'ROLE_REMOVED',
      
      // Actions de salons
      'CHANNEL_CREATED',
      'CHANNEL_UPDATED',
      'CHANNEL_DELETED',
      'CHANNEL_LOCKED',
      'CHANNEL_UNLOCKED',
      
      // Actions de messages
      'MESSAGE_DELETED',
      'MESSAGE_BULK_DELETE',
      'MESSAGE_PINNED',
      'MESSAGE_UNPINNED',
      
      // Actions de modération
      'MEMBER_MUTED',
      'MEMBER_UNMUTED',
      'MEMBER_WARNED',
      'SLOWMODE_ENABLED',
      'SLOWMODE_DISABLED',
      
      // Actions de commandes
      'COMMAND_EXECUTED',
      
      // Actions d'invitations
      'INVITE_CREATED',
      'INVITE_DELETED',
      'INVITE_USED'
    ]
  },
  
  reason: {
    type: String,
    maxlength: [512, 'La raison ne peut pas dépasser 512 caractères']
  },
  
  details: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  
  changes: [{
    field: String,
    oldValue: mongoose.Schema.Types.Mixed,
    newValue: mongoose.Schema.Types.Mixed
  }],
  
  metadata: {
    ip: String,
    userAgent: String,
    channel: {
      type: mongoose.Schema.Types.ObjectId
    },
    message: {
      type: mongoose.Schema.Types.ObjectId
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Index pour améliorer les performances
auditLogSchema.index({ server: 1, createdAt: -1 });
auditLogSchema.index({ user: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ target: 1, createdAt: -1 });

// Index TTL pour supprimer automatiquement les anciens logs (6 mois)
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 15552000 });

// Méthode statique pour créer un log d'audit
auditLogSchema.statics.createLog = async function(data) {
  try {
    const log = new this(data);
    await log.save();
    return log;
  } catch (error) {
    console.error('Erreur lors de la création du log d\'audit:', error);
    // Ne pas faire échouer l'action principale si le log échoue
    return null;
  }
};

// Méthode statique pour obtenir les logs d'un serveur
auditLogSchema.statics.getServerLogs = function(serverId, options = {}) {
  const {
    page = 1,
    limit = 50,
    action = null,
    user = null,
    dateFrom = null,
    dateTo = null
  } = options;
  
  const query = { server: serverId };
  
  if (action) query.action = action;
  if (user) query.user = user;
  if (dateFrom || dateTo) {
    query.createdAt = {};
    if (dateFrom) query.createdAt.$gte = new Date(dateFrom);
    if (dateTo) query.createdAt.$lte = new Date(dateTo);
  }
  
  return this.find(query)
    .populate('user', 'username avatar')
    .populate('target', 'username avatar')
    .sort({ createdAt: -1 })
    .limit(limit)
    .skip((page - 1) * limit);
};

// Méthode pour obtenir les statistiques d'audit
auditLogSchema.statics.getServerStats = async function(serverId, days = 7) {
  const dateFrom = new Date();
  dateFrom.setDate(dateFrom.getDate() - days);
  
  const stats = await this.aggregate([
    { 
      $match: { 
        server: new mongoose.Types.ObjectId(serverId),
        createdAt: { $gte: dateFrom }
      }
    },
    { 
      $group: { 
        _id: '$action', 
        count: { $sum: 1 } 
      }
    },
    { 
      $sort: { count: -1 } 
    }
  ]);
  
  const totalActions = await this.countDocuments({
    server: serverId,
    createdAt: { $gte: dateFrom }
  });
  
  return {
    totalActions,
    actionBreakdown: stats,
    period: `${days} derniers jours`
  };
};

// Virtual pour formater la date
auditLogSchema.virtual('formattedDate').get(function() {
  return this.createdAt.toLocaleString('fr-FR');
});

// Méthode pour obtenir une description lisible de l'action
auditLogSchema.methods.getDescription = function() {
  const descriptions = {
    'MEMBER_JOINED': 'a rejoint le serveur',
    'MEMBER_LEFT': 'a quitté le serveur',
    'MEMBER_KICKED': 'a été expulsé du serveur',
    'MEMBER_BANNED': 'a été banni du serveur',
    'MEMBER_UNBANNED': 'a été débanni du serveur',
    'MESSAGE_DELETED': 'a supprimé un message',
    'MESSAGE_BULK_DELETE': 'a supprimé plusieurs messages',
    'COMMAND_EXECUTED': 'a exécuté une commande',
    'CHANNEL_CREATED': 'a créé un salon',
    'CHANNEL_DELETED': 'a supprimé un salon',
    'ROLE_CREATED': 'a créé un rôle',
    'ROLE_DELETED': 'a supprimé un rôle',
    'INVITE_CREATED': 'a créé une invitation',
    'SERVER_UPDATED': 'a modifié le serveur'
  };
  
  return descriptions[this.action] || 'a effectué une action';
};

// Middleware pour nettoyer les données sensibles
auditLogSchema.methods.toJSON = function() {
  const obj = this.toObject();
  
  // Supprimer les données sensibles des détails si nécessaire
  if (obj.details && obj.details.password) {
    delete obj.details.password;
  }
  
  return obj;
};

module.exports = mongoose.model('AuditLog', auditLogSchema);