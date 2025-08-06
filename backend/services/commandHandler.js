// Gestionnaire de commandes slash pour WeChat
const User = require('../models/User');
const Server = require('../models/Server');
const Message = require('../models/Message');

class CommandHandler {
  constructor() {
    this.commands = new Map();
    this.registerCommands();
  }

  // Enregistrer toutes les commandes disponibles
  registerCommands() {
    // Commandes générales
    this.commands.set('help', this.helpCommand);
    this.commands.set('me', this.meCommand);
    this.commands.set('shrug', this.shrugCommand);
    this.commands.set('flip', this.flipCommand);
    this.commands.set('gif', this.gifCommand);
    
    // Commandes de modération
    this.commands.set('kick', this.kickCommand);
    this.commands.set('ban', this.banCommand);
    this.commands.set('unban', this.unbanCommand);
    this.commands.set('mute', this.muteCommand);
    this.commands.set('unmute', this.unmuteCommand);
    this.commands.set('clear', this.clearCommand);
    this.commands.set('warn', this.warnCommand);
    
    // Commandes d'administration
    this.commands.set('announce', this.announceCommand);
    this.commands.set('lock', this.lockCommand);
    this.commands.set('unlock', this.unlockCommand);
    this.commands.set('slowmode', this.slowmodeCommand);
    
    // Commandes fun
    this.commands.set('roll', this.rollCommand);
    this.commands.set('8ball', this.eightBallCommand);
    this.commands.set('quote', this.quoteCommand);
  }

  // Exécuter une commande
  async executeCommand(commandName, args, context) {
    const { user, server, channel, message, io } = context;
    
    try {
      const command = this.commands.get(commandName.toLowerCase());
      if (!command) {
        return {
          success: false,
          error: `Commande \`/${commandName}\` non trouvée. Utilisez \`/help\` pour voir les commandes disponibles.`
        };
      }

      // Vérifier les permissions si nécessaire
      const permissionCheck = this.checkPermissions(commandName, user, server);
      if (!permissionCheck.allowed) {
        return {
          success: false,
          error: permissionCheck.reason
        };
      }

      // Exécuter la commande
      const result = await command.call(this, args, context);
      
      // Logger la commande dans l'audit
      await this.logCommand(commandName, args, user, server, channel);
      
      return { success: true, ...result };
      
    } catch (error) {
      console.error(`Erreur lors de l'exécution de la commande /${commandName}:`, error);
      return {
        success: false,
        error: 'Une erreur est survenue lors de l\'exécution de la commande.'
      };
    }
  }

  // Vérifier les permissions pour une commande
  checkPermissions(commandName, user, server) {
    const moderationCommands = ['kick', 'ban', 'unban', 'mute', 'unmute', 'clear', 'warn'];
    const adminCommands = ['announce', 'lock', 'unlock', 'slowmode'];
    
    if (moderationCommands.includes(commandName)) {
      if (!server || !server.hasPermission(user._id, 'KICK_MEMBERS')) {
        return {
          allowed: false,
          reason: 'Vous n\'avez pas les permissions de modération requises.'
        };
      }
    }
    
    if (adminCommands.includes(commandName)) {
      if (!server || !server.hasPermission(user._id, 'MANAGE_GUILD')) {
        return {
          allowed: false,
          reason: 'Vous n\'avez pas les permissions d\'administration requises.'
        };
      }
    }
    
    return { allowed: true };
  }

  // Logger les commandes dans l'audit
  async logCommand(commandName, args, user, server, channel) {
    if (server) {
      const AuditLog = require('../models/AuditLog');
      await AuditLog.create({
        server: server._id,
        user: user._id,
        action: 'COMMAND_EXECUTED',
        details: {
          command: commandName,
          args: args,
          channel: channel._id
        }
      });
    }
  }

  // ===== COMMANDES GÉNÉRALES =====

  async helpCommand(args, context) {
    const commands = [
      '**Commandes générales:**',
      '`/help` - Affiche cette aide',
      '`/me <action>` - Action en troisième personne',
      '`/shrug` - ¯\\_(ツ)_/¯',
      '`/flip` - Lance une pièce',
      '`/roll [nombre]` - Lance un dé',
      '`/8ball <question>` - Boule magique',
      '',
      '**Commandes fun:**',
      '`/gif <recherche>` - Recherche un GIF',
      '`/quote [utilisateur]` - Citation aléatoire',
      ''
    ];

    if (context.server && context.server.hasPermission(context.user._id, 'KICK_MEMBERS')) {
      commands.push(
        '**Commandes de modération:**',
        '`/kick <@utilisateur> [raison]` - Expulser un utilisateur',
        '`/ban <@utilisateur> [raison]` - Bannir un utilisateur',
        '`/mute <@utilisateur> [durée]` - Réduire au silence',
        '`/clear [nombre]` - Supprimer des messages',
        '`/warn <@utilisateur> <raison>` - Avertir un utilisateur',
        ''
      );
    }

    if (context.server && context.server.hasPermission(context.user._id, 'MANAGE_GUILD')) {
      commands.push(
        '**Commandes d\'administration:**',
        '`/announce <message>` - Annonce importante',
        '`/lock` - Verrouiller le salon',
        '`/unlock` - Déverrouiller le salon',
        '`/slowmode <secondes>` - Mode lent'
      );
    }

    return {
      type: 'embed',
      content: {
        title: '📋 Commandes disponibles',
        description: commands.join('\n'),
        color: 0x5865f2
      }
    };
  }

  async meCommand(args, context) {
    if (args.length === 0) {
      return { error: 'Usage: `/me <action>`' };
    }
    
    return {
      type: 'message',
      content: `*${context.user.username} ${args.join(' ')}*`
    };
  }

  async shrugCommand(args, context) {
    return {
      type: 'message',
      content: '¯\\_(ツ)_/¯'
    };
  }

  async flipCommand(args, context) {
    const result = Math.random() < 0.5 ? 'Pile' : 'Face';
    return {
      type: 'message',
      content: `🪙 **${result}** !`
    };
  }

  async rollCommand(args, context) {
    const max = args[0] ? parseInt(args[0]) : 6;
    if (isNaN(max) || max < 1 || max > 1000) {
      return { error: 'Veuillez spécifier un nombre entre 1 et 1000.' };
    }
    
    const result = Math.floor(Math.random() * max) + 1;
    return {
      type: 'message',
      content: `🎲 **${result}** (1-${max})`
    };
  }

  async eightBallCommand(args, context) {
    if (args.length === 0) {
      return { error: 'Posez-moi une question !' };
    }
    
    const responses = [
      'Oui, absolument !',
      'C\'est certain.',
      'Sans aucun doute.',
      'Oui, définitivement.',
      'Tu peux compter dessus.',
      'Probablement.',
      'Les perspectives sont bonnes.',
      'Oui.',
      'Les signes pointent vers oui.',
      'Réponse floue, réessaye.',
      'Demande plus tard.',
      'Mieux vaut ne pas te le dire maintenant.',
      'Impossible de prédire maintenant.',
      'Concentre-toi et demande à nouveau.',
      'N\'y compte pas.',
      'Ma réponse est non.',
      'Mes sources disent non.',
      'Les perspectives ne sont pas si bonnes.',
      'Très douteux.'
    ];
    
    const response = responses[Math.floor(Math.random() * responses.length)];
    return {
      type: 'embed',
      content: {
        title: '🎱 Boule magique',
        description: `**Question:** ${args.join(' ')}\n**Réponse:** ${response}`,
        color: 0x8b5cf6
      }
    };
  }

  async gifCommand(args, context) {
    if (args.length === 0) {
      return { error: 'Usage: `/gif <recherche>`' };
    }
    
    // Simulation d'une recherche GIF (en production, utiliser l'API Giphy)
    const search = args.join(' ');
    const gifs = [
      'https://media.giphy.com/media/3o7btPCcdNniyf0ArS/giphy.gif',
      'https://media.giphy.com/media/26u4lOMA8JKSnL9Uk/giphy.gif',
      'https://media.giphy.com/media/l3q2K5jinAlChoCLS/giphy.gif'
    ];
    
    const randomGif = gifs[Math.floor(Math.random() * gifs.length)];
    
    return {
      type: 'embed',
      content: {
        title: `🎬 GIF: ${search}`,
        image: { url: randomGif },
        color: 0x00d4aa
      }
    };
  }

  // ===== COMMANDES DE MODÉRATION =====

  async kickCommand(args, context) {
    if (args.length === 0) {
      return { error: 'Usage: `/kick <@utilisateur> [raison]`' };
    }
    
    const targetMention = args[0];
    const reason = args.slice(1).join(' ') || 'Aucune raison spécifiée';
    
    // Parser la mention (@user ou ID)
    const userId = this.parseUserMention(targetMention);
    if (!userId) {
      return { error: 'Utilisateur non trouvé.' };
    }
    
    // Vérifier que l'utilisateur est membre du serveur
    const targetMember = context.server.members.find(m => m.user.toString() === userId);
    if (!targetMember) {
      return { error: 'Cet utilisateur n\'est pas membre du serveur.' };
    }
    
    // Ne pas pouvoir se kicker soi-même
    if (userId === context.user._id.toString()) {
      return { error: 'Vous ne pouvez pas vous expulser vous-même.' };
    }
    
    // Retirer l'utilisateur du serveur
    context.server.removeMember(userId);
    await context.server.save();
    
    // Retirer le serveur de la liste de l'utilisateur
    await User.findByIdAndUpdate(userId, {
      $pull: { servers: context.server._id }
    });
    
    return {
      type: 'embed',
      content: {
        title: '👢 Utilisateur expulsé',
        description: `**Utilisateur:** <@${userId}>\n**Raison:** ${reason}\n**Modérateur:** ${context.user.username}`,
        color: 0xf59e0b
      }
    };
  }

  async banCommand(args, context) {
    if (args.length === 0) {
      return { error: 'Usage: `/ban <@utilisateur> [raison]`' };
    }
    
    const targetMention = args[0];
    const reason = args.slice(1).join(' ') || 'Aucune raison spécifiée';
    
    const userId = this.parseUserMention(targetMention);
    if (!userId) {
      return { error: 'Utilisateur non trouvé.' };
    }
    
    if (userId === context.user._id.toString()) {
      return { error: 'Vous ne pouvez pas vous bannir vous-même.' };
    }
    
    // Ajouter à la liste des bannis (à implémenter dans le modèle Server)
    if (!context.server.bannedUsers) {
      context.server.bannedUsers = [];
    }
    
    context.server.bannedUsers.push({
      user: userId,
      reason: reason,
      moderator: context.user._id,
      bannedAt: new Date()
    });
    
    // Retirer du serveur s'il est membre
    context.server.removeMember(userId);
    await context.server.save();
    
    await User.findByIdAndUpdate(userId, {
      $pull: { servers: context.server._id }
    });
    
    return {
      type: 'embed',
      content: {
        title: '🔨 Utilisateur banni',
        description: `**Utilisateur:** <@${userId}>\n**Raison:** ${reason}\n**Modérateur:** ${context.user.username}`,
        color: 0xef4444
      }
    };
  }

  async clearCommand(args, context) {
    const count = args[0] ? parseInt(args[0]) : 10;
    if (isNaN(count) || count < 1 || count > 100) {
      return { error: 'Veuillez spécifier un nombre entre 1 et 100.' };
    }
    
    // Supprimer les messages récents
    const messages = await Message.find({
      channelId: context.channel._id,
      serverId: context.server._id,
      isDeleted: false
    })
    .sort({ createdAt: -1 })
    .limit(count);
    
    const messageIds = messages.map(m => m._id);
    await Message.updateMany(
      { _id: { $in: messageIds } },
      { 
        isDeleted: true, 
        deletedAt: new Date(),
        deletedBy: context.user._id 
      }
    );
    
    return {
      type: 'embed',
      content: {
        title: '🧹 Messages supprimés',
        description: `${messages.length} message(s) supprimé(s) par ${context.user.username}`,
        color: 0x10b981
      }
    };
  }

  // ===== UTILITAIRES =====

  parseUserMention(mention) {
    // Format: <@123456789> ou <@!123456789> ou juste l'ID
    const match = mention.match(/^<@!?(\d+)>$/) || mention.match(/^(\d+)$/);
    return match ? match[1] : null;
  }
}

module.exports = new CommandHandler();