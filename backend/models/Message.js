// Modèle MongoDB pour les messages
const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  content: {
    type: String,
    required: [true, 'Le contenu du message est requis'],
    maxlength: [2000, 'Le message ne peut pas dépasser 2000 caractères'],
    trim: true
  },
  
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  channelId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },
  
  serverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Server',
    default: null // null pour les messages privés (DM)
  },
  
  // Type de message
  type: {
    type: String,
    enum: ['DEFAULT', 'SYSTEM', 'JOIN', 'LEAVE', 'COMMAND'],
    default: 'DEFAULT'
  },
  
  // Réactions aux messages
  reactions: [{
    emoji: {
      type: String,
      required: true,
      maxlength: [50, 'L\'emoji ne peut pas dépasser 50 caractères']
    },
    users: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }],
    count: {
      type: Number,
      default: 0
    }
  }],
  
  // Mentions dans le message
  mentions: {
    users: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }],
    roles: [String], // Noms des rôles mentionnés
    everyone: {
      type: Boolean,
      default: false
    },
    here: {
      type: Boolean,
      default: false
    }
  },
  
  // Fichiers attachés
  attachments: [{
    filename: {
      type: String,
      required: true
    },
    originalName: {
      type: String,
      required: true
    },
    mimetype: {
      type: String,
      required: true
    },
    size: {
      type: Number,
      required: true
    },
    url: {
      type: String,
      required: true
    },
    width: Number, // Pour les images
    height: Number, // Pour les images
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Intégrations (embeds)
  embeds: [{
    title: {
      type: String,
      maxlength: [256, 'Le titre ne peut pas dépasser 256 caractères']
    },
    description: {
      type: String,
      maxlength: [2048, 'La description ne peut pas dépasser 2048 caractères']
    },
    url: String,
    timestamp: Date,
    color: {
      type: Number,
      min: 0,
      max: 16777215 // Couleur hexadécimale convertie en nombre
    },
    footer: {
      text: {
        type: String,
        maxlength: [2048, 'Le footer ne peut pas dépasser 2048 caractères']
      },
      iconUrl: String
    },
    image: {
      url: String,
      width: Number,
      height: Number
    },
    thumbnail: {
      url: String,
      width: Number,
      height: Number
    },
    author: {
      name: {
        type: String,
        maxlength: [256, 'Le nom de l\'auteur ne peut pas dépasser 256 caractères']
      },
      url: String,
      iconUrl: String
    },
    fields: [{
      name: {
        type: String,
        required: true,
        maxlength: [256, 'Le nom du champ ne peut pas dépasser 256 caractères']
      },
      value: {
        type: String,
        required: true,
        maxlength: [1024, 'La valeur du champ ne peut pas dépasser 1024 caractères']
      },
      inline: {
        type: Boolean,
        default: false
      }
    }]
  }],
  
  // État du message
  isEdited: {
    type: Boolean,
    default: false
  },
  
  editHistory: [{
    content: String,
    editedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  isDeleted: {
    type: Boolean,
    default: false
  },
  
  deletedAt: Date,
  
  deletedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  
  // Informations sur les commandes
  isCommand: {
    type: Boolean,
    default: false
  },
  
  commandInfo: {
    name: String,
    args: [String],
    executor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  
  // Réponse à un message (thread/reply)
  replyTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message'
  },
  
  // Thread de réponses
  thread: {
    messageCount: {
      type: Number,
      default: 0
    },
    participants: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }],
    lastMessageAt: Date
  },
  
  // Épinglage du message
  isPinned: {
    type: Boolean,
    default: false
  },
  
  pinnedAt: Date,
  
  pinnedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Index pour améliorer les performances
messageSchema.index({ channelId: 1, createdAt: -1 });
messageSchema.index({ serverId: 1, createdAt: -1 });
messageSchema.index({ author: 1 });
messageSchema.index({ 'mentions.users': 1 });
messageSchema.index({ isDeleted: 1 });
messageSchema.index({ isPinned: 1 });

// Index de recherche textuelle
messageSchema.index({ 
  content: 'text',
  'embeds.title': 'text',
  'embeds.description': 'text'
});

// Virtual pour le nombre total de réactions
messageSchema.virtual('totalReactions').get(function() {
  return this.reactions.reduce((total, reaction) => total + reaction.count, 0);
});

// Virtual pour vérifier si le message est récent (moins de 5 minutes)
messageSchema.virtual('isRecent').get(function() {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  return this.createdAt > fiveMinutesAgo;
});

// Méthode pour ajouter une réaction
messageSchema.methods.addReaction = function(emoji, userId) {
  let reaction = this.reactions.find(r => r.emoji === emoji);
  
  if (!reaction) {
    // Créer une nouvelle réaction
    reaction = {
      emoji: emoji,
      users: [userId],
      count: 1
    };
    this.reactions.push(reaction);
  } else {
    // Vérifier si l'utilisateur a déjà réagi
    const userIndex = reaction.users.findIndex(u => u.toString() === userId.toString());
    
    if (userIndex === -1) {
      // Ajouter l'utilisateur à la réaction
      reaction.users.push(userId);
      reaction.count++;
    } else {
      // Retirer la réaction de l'utilisateur
      reaction.users.splice(userIndex, 1);
      reaction.count--;
      
      // Supprimer la réaction si plus personne ne l'utilise
      if (reaction.count === 0) {
        const reactionIndex = this.reactions.findIndex(r => r.emoji === emoji);
        this.reactions.splice(reactionIndex, 1);
      }
    }
  }
  
  return this.save();
};

// Méthode pour éditer le message
messageSchema.methods.editMessage = function(newContent, editorId) {
  // Vérifier si l'utilisateur peut éditer le message
  if (this.author.toString() !== editorId.toString()) {
    throw new Error('Vous ne pouvez éditer que vos propres messages');
  }
  
  // Vérifier si le message n'est pas trop ancien (15 minutes)
  const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
  if (this.createdAt < fifteenMinutesAgo) {
    throw new Error('Les messages de plus de 15 minutes ne peuvent pas être édités');
  }
  
  // Sauvegarder l'ancien contenu dans l'historique
  this.editHistory.push({
    content: this.content,
    editedAt: new Date()
  });
  
  // Mettre à jour le contenu
  this.content = newContent;
  this.isEdited = true;
  
  return this.save();
};

// Méthode pour supprimer le message
messageSchema.methods.deleteMessage = function(deleterId) {
  this.isDeleted = true;
  this.deletedAt = new Date();
  this.deletedBy = deleterId;
  
  return this.save();
};

// Méthode pour épingler/désépingler le message
messageSchema.methods.togglePin = function(userId) {
  if (this.isPinned) {
    this.isPinned = false;
    this.pinnedAt = undefined;
    this.pinnedBy = undefined;
  } else {
    this.isPinned = true;
    this.pinnedAt = new Date();
    this.pinnedBy = userId;
  }
  
  return this.save();
};

// Méthode pour extraire les mentions du contenu
messageSchema.methods.extractMentions = function() {
  const userMentions = this.content.match(/<@!?(\d+)>/g) || [];
  const roleMentions = this.content.match(/<@&(\w+)>/g) || [];
  const everyoneMention = /@everyone/.test(this.content);
  const hereMention = /@here/.test(this.content);
  
  this.mentions = {
    users: userMentions.map(mention => {
      const id = mention.match(/\d+/)[0];
      return new mongoose.Types.ObjectId(id);
    }),
    roles: roleMentions.map(mention => {
      return mention.match(/<@&(\w+)>/)[1];
    }),
    everyone: everyoneMention,
    here: hereMention
  };
};

// Middleware pré-sauvegarde pour extraire les mentions
messageSchema.pre('save', function(next) {
  if (this.isModified('content')) {
    this.extractMentions();
  }
  next();
});

// Méthode statique pour rechercher des messages
messageSchema.statics.searchMessages = function(query, channelId, serverId, options = {}) {
  const searchQuery = {
    $text: { $search: query },
    isDeleted: false
  };
  
  if (channelId) searchQuery.channelId = channelId;
  if (serverId) searchQuery.serverId = serverId;
  
  return this.find(searchQuery)
    .populate('author', 'username avatar')
    .sort({ createdAt: -1 })
    .limit(options.limit || 50)
    .skip(options.skip || 0);
};

// Méthode statique pour obtenir les messages épinglés
messageSchema.statics.getPinnedMessages = function(channelId) {
  return this.find({
    channelId: channelId,
    isPinned: true,
    isDeleted: false
  })
  .populate('author', 'username avatar')
  .sort({ pinnedAt: -1 });
};

module.exports = mongoose.model('Message', messageSchema);