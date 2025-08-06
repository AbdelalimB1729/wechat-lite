// Modèle MongoDB pour les serveurs/guildes
const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const serverSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Le nom du serveur est requis'],
    trim: true,
    minlength: [1, 'Le nom du serveur doit faire au moins 1 caractère'],
    maxlength: [50, 'Le nom du serveur ne peut pas dépasser 50 caractères']
  },
  
  description: {
    type: String,
    maxlength: [500, 'La description ne peut pas dépasser 500 caractères'],
    default: ''
  },
  
  icon: {
    type: String,
    default: null // Chemin vers l'icône du serveur
  },
  
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  channels: [{
    _id: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId()
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: [1, 'Le nom du salon doit faire au moins 1 caractère'],
      maxlength: [30, 'Le nom du salon ne peut pas dépasser 30 caractères'],
      match: [/^[a-z0-9-_]+$/, 'Le nom du salon ne peut contenir que des lettres minuscules, chiffres, - et _']
    },
    type: {
      type: String,
      enum: ['text', 'voice'],
      default: 'text'
    },
    category: {
      type: String,
      default: 'Général'
    },
    topic: {
      type: String,
      maxlength: [200, 'Le sujet du salon ne peut pas dépasser 200 caractères'],
      default: ''
    },
    isEphemeral: {
      type: Boolean,
      default: false
    },
    ephemeralConfig: {
      inactivityTimeout: {
        type: Number,
        default: 3600000 // 1 heure en millisecondes
      },
      deleteAfter: {
        type: Number,
        default: 86400000 // 24 heures en millisecondes
      }
    },
    lastActivity: {
      type: Date,
      default: Date.now
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    permissions: {
      viewChannel: [String], // IDs des rôles autorisés
      sendMessages: [String],
      manageMessages: [String]
    }
  }],
  
  members: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    roles: [{
      type: String // Nom du rôle
    }],
    nickname: {
      type: String,
      maxlength: [32, 'Le surnom ne peut pas dépasser 32 caractères']
    }
  }],
  
  roles: [{
    _id: {
      type: String,
      default: () => uuidv4()
    },
    name: {
      type: String,
      required: true,
      maxlength: [30, 'Le nom du rôle ne peut pas dépasser 30 caractères']
    },
    color: {
      type: String,
      default: '#99AAB5',
      match: [/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, 'Couleur invalide']
    },
    permissions: [{
      type: String,
      enum: [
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
      ]
    }],
    position: {
      type: Number,
      default: 0
    },
    mentionable: {
      type: Boolean,
      default: false
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  invites: [{
    code: {
      type: String,
      unique: true,
      default: () => Math.random().toString(36).substring(2, 8).toUpperCase()
    },
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    channel: {
      type: mongoose.Schema.Types.ObjectId // ID du salon de destination
    },
    maxUses: {
      type: Number,
      default: 0 // 0 = illimité
    },
    uses: {
      type: Number,
      default: 0
    },
    maxAge: {
      type: Number,
      default: 86400 // 24 heures en secondes, 0 = permanent
    },
    temporary: {
      type: Boolean,
      default: false
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    expiresAt: {
      type: Date
    }
  }],
  
  settings: {
    isPublic: {
      type: Boolean,
      default: false
    },
    verificationLevel: {
      type: String,
      enum: ['NONE', 'LOW', 'MEDIUM', 'HIGH', 'VERY_HIGH'],
      default: 'NONE'
    },
    defaultMessageNotifications: {
      type: String,
      enum: ['ALL_MESSAGES', 'ONLY_MENTIONS'],
      default: 'ALL_MESSAGES'
    },
    explicitContentFilter: {
      type: String,
      enum: ['DISABLED', 'MEMBERS_WITHOUT_ROLES', 'ALL_MEMBERS'],
      default: 'DISABLED'
    },
    afkTimeout: {
      type: Number,
      default: 300 // 5 minutes en secondes
    }
  },
  
  // Utilisateurs bannis
  bannedUsers: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reason: {
      type: String,
      maxlength: [512, 'La raison du bannissement ne peut pas dépasser 512 caractères'],
      default: 'Aucune raison spécifiée'
    },
    moderator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    bannedAt: {
      type: Date,
      default: Date.now
    },
    expiresAt: {
      type: Date // Bannissement temporaire si défini
    }
  }],
  
  // Utilisateurs en sourdine
  mutedUsers: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reason: {
      type: String,
      maxlength: [512, 'La raison du mute ne peut pas dépasser 512 caractères'],
      default: 'Aucune raison spécifiée'
    },
    moderator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    mutedAt: {
      type: Date,
      default: Date.now
    },
    expiresAt: {
      type: Date // Mute temporaire si défini
    },
    channels: [mongoose.Schema.Types.ObjectId] // Salons spécifiques ou tous si vide
  }],
  
  // Avertissements
  warnings: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reason: {
      type: String,
      required: true,
      maxlength: [512, 'La raison ne peut pas dépasser 512 caractères']
    },
    moderator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    acknowledged: {
      type: Boolean,
      default: false
    }
  }],
  
  // Configuration du mode lent par salon
  slowmodeSettings: [{
    channel: {
      type: mongoose.Schema.Types.ObjectId,
      required: true
    },
    interval: {
      type: Number, // Secondes entre les messages
      min: 0,
      max: 21600 // 6 heures max
    },
    lastMessages: [{
      user: mongoose.Schema.Types.ObjectId,
      timestamp: Date
    }]
  }],
  
  // Statistiques du serveur
  stats: {
    totalMessages: {
      type: Number,
      default: 0
    },
    activeUsers: {
      type: Number,
      default: 0
    },
    totalWarnings: {
      type: Number,
      default: 0
    },
    totalBans: {
      type: Number,
      default: 0
    },
    totalKicks: {
      type: Number,
      default: 0
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Index pour améliorer les performances
serverSchema.index({ owner: 1 });
serverSchema.index({ 'members.user': 1 });
serverSchema.index({ 'invites.code': 1 });
serverSchema.index({ createdAt: -1 });

// Virtual pour le nombre de membres
serverSchema.virtual('memberCount').get(function() {
  return this.members.length;
});

// Virtual pour le salon général (premier salon texte)
serverSchema.virtual('defaultChannel').get(function() {
  return this.channels.find(channel => channel.type === 'text');
});

// Méthode pour créer les rôles par défaut
serverSchema.methods.createDefaultRoles = function() {
  this.roles = [
    {
      name: '@everyone',
      color: '#99AAB5',
      permissions: ['SEND_MESSAGES', 'READ_MESSAGE_HISTORY', 'ADD_REACTIONS', 'CONNECT', 'SPEAK'],
      position: 0,
      mentionable: false
    }
  ];
};

// Méthode pour créer les salons par défaut
serverSchema.methods.createDefaultChannels = function() {
  this.channels = [
    {
      name: 'general',
      type: 'text',
      category: 'Général',
      topic: 'Salon général pour discuter de tout et de rien'
    },
    {
      name: 'annonces',
      type: 'text',
      category: 'Information',
      topic: 'Annonces importantes du serveur'
    }
  ];
};

// Méthode pour vérifier les permissions d'un utilisateur
serverSchema.methods.hasPermission = function(userId, permission) {
  const member = this.members.find(m => m.user.toString() === userId.toString());
  if (!member) return false;
  
  // Le propriétaire a tous les droits
  if (this.owner.toString() === userId.toString()) return true;
  
  // Vérifier les permissions des rôles de l'utilisateur
  for (const roleName of member.roles) {
    const role = this.roles.find(r => r.name === roleName);
    if (role && (role.permissions.includes('ADMINISTRATOR') || role.permissions.includes(permission))) {
      return true;
    }
  }
  
  // Vérifier le rôle @everyone
  const everyoneRole = this.roles.find(r => r.name === '@everyone');
  return everyoneRole && everyoneRole.permissions.includes(permission);
};

// Méthode pour ajouter un membre
serverSchema.methods.addMember = function(userId, roles = []) {
  const existingMember = this.members.find(m => m.user.toString() === userId.toString());
  if (existingMember) return false;
  
  this.members.push({
    user: userId,
    roles: roles.length > 0 ? roles : ['@everyone'],
    joinedAt: new Date()
  });
  
  return true;
};

// Méthode pour supprimer un membre
serverSchema.methods.removeMember = function(userId) {
  const memberIndex = this.members.findIndex(m => m.user.toString() === userId.toString());
  if (memberIndex === -1) return false;
  
  this.members.splice(memberIndex, 1);
  return true;
};

// Middleware pour nettoyer les salons éphémères inactifs
serverSchema.methods.cleanupEphemeralChannels = function() {
  const now = Date.now();
  this.channels = this.channels.filter(channel => {
    if (!channel.isEphemeral) return true;
    
    const inactiveTime = now - channel.lastActivity.getTime();
    return inactiveTime < channel.ephemeralConfig.deleteAfter;
  });
};

// Méthodes de modération
serverSchema.methods.banUser = function(userId, moderatorId, reason = 'Aucune raison spécifiée', expiresAt = null) {
  // Vérifier si l'utilisateur est déjà banni
  const existingBan = this.bannedUsers.find(ban => ban.user.toString() === userId.toString());
  if (existingBan) {
    return { success: false, message: 'Utilisateur déjà banni' };
  }
  
  // Ajouter le bannissement
  this.bannedUsers.push({
    user: userId,
    reason: reason,
    moderator: moderatorId,
    bannedAt: new Date(),
    expiresAt: expiresAt
  });
  
  // Retirer des membres
  this.removeMember(userId);
  
  // Mettre à jour les statistiques
  this.stats.totalBans++;
  
  return { success: true, message: 'Utilisateur banni avec succès' };
};

serverSchema.methods.unbanUser = function(userId) {
  const banIndex = this.bannedUsers.findIndex(ban => ban.user.toString() === userId.toString());
  if (banIndex === -1) {
    return { success: false, message: 'Utilisateur non banni' };
  }
  
  this.bannedUsers.splice(banIndex, 1);
  return { success: true, message: 'Utilisateur débanni avec succès' };
};

serverSchema.methods.muteUser = function(userId, moderatorId, reason = 'Aucune raison spécifiée', expiresAt = null, channels = []) {
  // Supprimer le mute existant s'il y en a un
  this.mutedUsers = this.mutedUsers.filter(mute => mute.user.toString() !== userId.toString());
  
  // Ajouter le nouveau mute
  this.mutedUsers.push({
    user: userId,
    reason: reason,
    moderator: moderatorId,
    mutedAt: new Date(),
    expiresAt: expiresAt,
    channels: channels
  });
  
  return { success: true, message: 'Utilisateur mis en sourdine avec succès' };
};

serverSchema.methods.unmuteUser = function(userId) {
  const muteIndex = this.mutedUsers.findIndex(mute => mute.user.toString() === userId.toString());
  if (muteIndex === -1) {
    return { success: false, message: 'Utilisateur non en sourdine' };
  }
  
  this.mutedUsers.splice(muteIndex, 1);
  return { success: true, message: 'Utilisateur retiré de la sourdine avec succès' };
};

serverSchema.methods.warnUser = function(userId, moderatorId, reason) {
  this.warnings.push({
    user: userId,
    reason: reason,
    moderator: moderatorId,
    createdAt: new Date()
  });
  
  this.stats.totalWarnings++;
  return { success: true, message: 'Avertissement ajouté avec succès' };
};

// Vérifier si un utilisateur est banni
serverSchema.methods.isUserBanned = function(userId) {
  const ban = this.bannedUsers.find(ban => {
    if (ban.user.toString() !== userId.toString()) return false;
    
    // Vérifier l'expiration si définie
    if (ban.expiresAt && new Date() > ban.expiresAt) {
      // Bannissement expiré, le retirer
      this.bannedUsers = this.bannedUsers.filter(b => b !== ban);
      return false;
    }
    
    return true;
  });
  
  return !!ban;
};

// Vérifier si un utilisateur est en sourdine
serverSchema.methods.isUserMuted = function(userId, channelId = null) {
  const mute = this.mutedUsers.find(mute => {
    if (mute.user.toString() !== userId.toString()) return false;
    
    // Vérifier l'expiration si définie
    if (mute.expiresAt && new Date() > mute.expiresAt) {
      // Mute expiré, le retirer
      this.mutedUsers = this.mutedUsers.filter(m => m !== mute);
      return false;
    }
    
    // Si des salons spécifiques sont définis, vérifier
    if (channelId && mute.channels.length > 0) {
      return mute.channels.includes(channelId);
    }
    
    return true;
  });
  
  return !!mute;
};

// Gestion du mode lent
serverSchema.methods.setSlowmode = function(channelId, interval) {
  // Supprimer la configuration existante
  this.slowmodeSettings = this.slowmodeSettings.filter(s => s.channel.toString() !== channelId.toString());
  
  if (interval > 0) {
    this.slowmodeSettings.push({
      channel: channelId,
      interval: interval,
      lastMessages: []
    });
  }
  
  return { success: true, message: `Mode lent ${interval > 0 ? 'activé' : 'désactivé'}` };
};

// Vérifier le mode lent pour un utilisateur
serverSchema.methods.checkSlowmode = function(userId, channelId) {
  const slowmodeSetting = this.slowmodeSettings.find(s => s.channel.toString() === channelId.toString());
  if (!slowmodeSetting || slowmodeSetting.interval === 0) {
    return { allowed: true };
  }
  
  const lastMessage = slowmodeSetting.lastMessages.find(m => m.user.toString() === userId.toString());
  if (!lastMessage) {
    return { allowed: true };
  }
  
  const timeSinceLastMessage = (Date.now() - lastMessage.timestamp.getTime()) / 1000;
  if (timeSinceLastMessage < slowmodeSetting.interval) {
    const remaining = Math.ceil(slowmodeSetting.interval - timeSinceLastMessage);
    return { 
      allowed: false, 
      remaining: remaining,
      message: `Mode lent actif. Attendez ${remaining}s avant d'envoyer un autre message.`
    };
  }
  
  return { allowed: true };
};

// Enregistrer un message pour le mode lent
serverSchema.methods.recordSlowmodeMessage = function(userId, channelId) {
  const slowmodeSetting = this.slowmodeSettings.find(s => s.channel.toString() === channelId.toString());
  if (!slowmodeSetting) return;
  
  // Supprimer l'ancien enregistrement de l'utilisateur
  slowmodeSetting.lastMessages = slowmodeSetting.lastMessages.filter(m => m.user.toString() !== userId.toString());
  
  // Ajouter le nouveau
  slowmodeSetting.lastMessages.push({
    user: userId,
    timestamp: new Date()
  });
};

// Obtenir les avertissements d'un utilisateur
serverSchema.methods.getUserWarnings = function(userId) {
  return this.warnings.filter(warning => warning.user.toString() === userId.toString());
};

// Pré-middleware pour nettoyer les invitations expirées
serverSchema.pre('save', function(next) {
  const now = new Date();
  this.invites = this.invites.filter(invite => {
    if (invite.maxAge === 0) return true; // Permanent
    if (invite.expiresAt && invite.expiresAt < now) return false;
    if (!invite.expiresAt) {
      // Calculer la date d'expiration si elle n'existe pas
      invite.expiresAt = new Date(invite.createdAt.getTime() + (invite.maxAge * 1000));
    }
    return invite.expiresAt > now;
  });
  
  next();
});

module.exports = mongoose.model('Server', serverSchema);