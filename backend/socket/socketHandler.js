// Gestionnaire Socket.IO pour la communication temps réel
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Server = require('../models/Server');
const Message = require('../models/Message');
const AuditLog = require('../models/AuditLog');
const commandHandler = require('../services/commandHandler');

// Map pour stocker les connexions actives
const connectedUsers = new Map(); // userId -> { socketId, status, rooms }
const socketToUser = new Map(); // socketId -> userId

// Middleware d'authentification Socket.IO
const authenticateSocket = async (socket, next) => {
  try {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return next(new Error('Token d\'authentification requis'));
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password -refreshTokens');
    
    if (!user) {
      return next(new Error('Utilisateur non trouvé'));
    }
    
    socket.userId = user._id.toString();
    socket.user = user;
    next();
  } catch (error) {
    next(new Error('Token invalide'));
  }
};

// Configuration principale du Socket.IO
const socketHandler = (io) => {
  // Middleware d'authentification
  io.use(authenticateSocket);
  
  io.on('connection', async (socket) => {
    const userId = socket.userId;
    const user = socket.user;
    
    console.log(`🔌 Utilisateur connecté: ${user.username} (${socket.id})`);
    
    try {
      // Mettre à jour le statut de l'utilisateur
      await User.findByIdAndUpdate(userId, {
        status: 'online',
        lastSeen: new Date()
      });
      
      // Enregistrer la connexion
      connectedUsers.set(userId, {
        socketId: socket.id,
        status: 'online',
        rooms: new Set()
      });
      socketToUser.set(socket.id, userId);
      
      // Rejoindre les salons des serveurs de l'utilisateur
      const userServers = await Server.find({
        'members.user': userId
      }).select('_id channels');
      
      for (const server of userServers) {
        // Rejoindre le salon principal du serveur
        socket.join(`server:${server._id}`);
        connectedUsers.get(userId).rooms.add(`server:${server._id}`);
        
        // Rejoindre tous les salons du serveur
        for (const channel of server.channels) {
          socket.join(`channel:${channel._id}`);
          connectedUsers.get(userId).rooms.add(`channel:${channel._id}`);
        }
      }
      
      // Rejoindre la room personnelle pour les DMs
      socket.join(`user:${userId}`);
      connectedUsers.get(userId).rooms.add(`user:${userId}`);
      
      // Notifier les amis de la connexion
      const friends = await User.findById(userId).populate('friends', '_id');
      for (const friend of friends.friends) {
        socket.to(`user:${friend._id}`).emit('friend_status_change', {
          userId: userId,
          username: user.username,
          status: 'online',
          lastSeen: new Date()
        });
      }
      
      // Envoyer la liste des utilisateurs en ligne sur les serveurs
      socket.emit('online_users', await getOnlineUsersForUser(userId));

      // Envoyer les demandes d'amis en attente
      const userWithRequests = await User.findById(userId)
        .populate('friendRequests.from', 'username avatar reputation')
        .select('friendRequests');
      
      if (userWithRequests.friendRequests.length > 0) {
        socket.emit('pending_friend_requests', {
          requests: userWithRequests.friendRequests
        });
      }
      
    } catch (error) {
      console.error('Erreur lors de la connexion Socket.IO:', error);
    }
    
    // === ÉVÉNEMENTS DE MESSAGERIE ===
    
    // Envoi d'un nouveau message
    socket.on('send_message', async (data) => {
      try {
        const { channelId, serverId, content, type = 'DEFAULT', replyTo } = data;
        
        // Validation de base
        if (!content || content.trim().length === 0 || content.length > 2000) {
          return socket.emit('error', { message: 'Contenu de message invalide' });
        }
        
        let server = null;
        
        // Vérifications pour les messages de serveur
        if (serverId) {
          server = await Server.findById(serverId);
          if (!server) {
            return socket.emit('error', { message: 'Serveur non trouvé' });
          }
          
          // Vérifier si l'utilisateur est banni
          if (server.isUserBanned(userId)) {
            return socket.emit('error', { message: 'Vous êtes banni de ce serveur' });
          }
          
          // Vérifier si l'utilisateur est en sourdine
          if (server.isUserMuted(userId, channelId)) {
            return socket.emit('error', { message: 'Vous êtes en sourdine sur ce salon' });
          }
          
          // Vérifier le mode lent
          const slowmodeCheck = server.checkSlowmode(userId, channelId);
          if (!slowmodeCheck.allowed) {
            return socket.emit('error', { message: slowmodeCheck.message });
          }
          
          // Vérifier les permissions
          if (!server.hasPermission(userId, 'SEND_MESSAGES')) {
            return socket.emit('error', { message: 'Permission insuffisante' });
          }
        }
        
        const trimmedContent = content.trim();
        
        // Vérifier si c'est une commande slash
        if (trimmedContent.startsWith('/')) {
          const commandParts = trimmedContent.slice(1).split(' ');
          const commandName = commandParts[0];
          const args = commandParts.slice(1);
          
          if (commandName.length > 0) {
            try {
              const channel = server ? server.channels.find(c => c._id.toString() === channelId) : null;
              const commandContext = {
                user,
                server,
                channel,
                channelId,
                io,
                socket
              };
              
              const result = await commandHandler.executeCommand(commandName, args, commandContext);
              
              if (result.success) {
                if (result.type === 'embed') {
                  // Créer un message système avec embed
                  const commandMessage = new Message({
                    content: '',
                    author: userId,
                    channelId,
                    serverId,
                    type: 'COMMAND',
                    embeds: [result.content],
                    commandInfo: {
                      name: commandName,
                      args: args,
                      executor: userId
                    }
                  });
                  
                  await commandMessage.save();
                  await commandMessage.populate('author', 'username avatar role');
                  
                  const roomName = serverId ? `channel:${channelId}` : `user:${channelId}`;
                  io.to(roomName).emit('new_message', commandMessage);
                  
                } else if (result.type === 'message' && result.content) {
                  // Créer un message normal
                  const commandMessage = new Message({
                    content: result.content,
                    author: userId,
                    channelId,
                    serverId,
                    type: 'COMMAND',
                    commandInfo: {
                      name: commandName,
                      args: args,
                      executor: userId
                    }
                  });
                  
                  await commandMessage.save();
                  await commandMessage.populate('author', 'username avatar role');
                  
                  const roomName = serverId ? `channel:${channelId}` : `user:${channelId}`;
                  io.to(roomName).emit('new_message', commandMessage);
                }
                
                // Actions spéciales pour certaines commandes
                if (result.action) {
                  switch (result.action) {
                    case 'user_kicked':
                    case 'user_banned':
                      // Déconnecter l'utilisateur du serveur
                      if (result.targetUserId) {
                        io.to(`user:${result.targetUserId}`).emit('server_action', {
                          action: result.action,
                          serverId: serverId,
                          reason: result.reason
                        });
                      }
                      break;
                  }
                }
                
              } else {
                // Envoyer l'erreur uniquement à l'utilisateur
                socket.emit('command_error', { 
                  command: commandName,
                  error: result.error 
                });
              }
              
              return; // Ne pas traiter comme un message normal
            } catch (commandError) {
              console.error('Erreur lors de l\'exécution de la commande:', commandError);
              socket.emit('command_error', { 
                command: commandName,
                error: 'Erreur lors de l\'exécution de la commande' 
              });
              return;
            }
          }
        }
        
        // Créer un message normal
        const message = new Message({
          content: trimmedContent,
          author: userId,
          channelId,
          serverId,
          type,
          replyTo
        });
        
        await message.save();
        await message.populate('author', 'username avatar role');
        
        if (replyTo) {
          await message.populate('replyTo', 'content author');
        }
        
        // Enregistrer pour le mode lent si applicable
        if (server) {
          server.recordSlowmodeMessage(userId, channelId);
          await server.save();
          
          // Mettre à jour l'activité du salon (pour les salons éphémères)
          await Server.updateOne(
            { _id: serverId, 'channels._id': channelId },
            { 
              $set: { 'channels.$.lastActivity': new Date() },
              $inc: { 'stats.totalMessages': 1 }
            }
          );
        }
        
        // Diffuser le message
        const roomName = serverId ? `channel:${channelId}` : `user:${channelId}`;
        io.to(roomName).emit('new_message', message);
        
        // Gérer les mentions
        if (message.mentions.users.length > 0) {
          for (const mentionedUserId of message.mentions.users) {
            io.to(`user:${mentionedUserId}`).emit('mention', {
              message: message,
              channelId,
              serverId
            });
          }
        }
        
      } catch (error) {
        console.error('Erreur lors de l\'envoi du message:', error);
        socket.emit('error', { message: 'Erreur lors de l\'envoi du message' });
      }
    });
    
    // Édition d'un message
    socket.on('edit_message', async (data) => {
      try {
        const { messageId, newContent } = data;
        
        const message = await Message.findById(messageId);
        if (!message || message.author.toString() !== userId) {
          return socket.emit('error', { message: 'Impossible d\'éditer ce message' });
        }
        
        await message.editMessage(newContent, userId);
        await message.populate('author', 'username avatar role');
        
        const roomName = message.serverId ? `channel:${message.channelId}` : `user:${message.channelId}`;
        io.to(roomName).emit('message_edited', message);
        
      } catch (error) {
        console.error('Erreur lors de l\'édition du message:', error);
        socket.emit('error', { message: error.message });
      }
    });
    
    // Suppression d'un message
    socket.on('delete_message', async (data) => {
      try {
        const { messageId } = data;
        
        const message = await Message.findById(messageId);
        if (!message) {
          return socket.emit('error', { message: 'Message non trouvé' });
        }
        
        // Vérifier les permissions (auteur ou modérateur)
        let canDelete = message.author.toString() === userId;
        
        if (!canDelete && message.serverId) {
          const server = await Server.findById(message.serverId);
          canDelete = server && server.hasPermission(userId, 'MANAGE_MESSAGES');
        }
        
        if (!canDelete) {
          return socket.emit('error', { message: 'Permission insuffisante' });
        }
        
        await message.deleteMessage(userId);
        
        const roomName = message.serverId ? `channel:${message.channelId}` : `user:${message.channelId}`;
        io.to(roomName).emit('message_deleted', { messageId, deletedBy: userId });
        
      } catch (error) {
        console.error('Erreur lors de la suppression du message:', error);
        socket.emit('error', { message: 'Erreur lors de la suppression' });
      }
    });
    
    // Réaction à un message
    socket.on('toggle_reaction', async (data) => {
      try {
        const { messageId, emoji } = data;
        
        const message = await Message.findById(messageId);
        if (!message) {
          return socket.emit('error', { message: 'Message non trouvé' });
        }
        
        await message.addReaction(emoji, userId);
        
        const roomName = message.serverId ? `channel:${message.channelId}` : `user:${message.channelId}`;
        io.to(roomName).emit('reaction_updated', {
          messageId,
          reactions: message.reactions
        });
        
      } catch (error) {
        console.error('Erreur lors de la réaction:', error);
        socket.emit('error', { message: 'Erreur lors de la réaction' });
      }
    });
    
    // === ÉVÉNEMENTS DE SERVEUR ===
    
    // Rejoindre un serveur
    socket.on('join_server', async (data) => {
      try {
        const { serverId } = data;
        const server = await Server.findById(serverId);
        
        if (!server) {
          return socket.emit('error', { message: 'Serveur non trouvé' });
        }
        
        // Vérifier si l'utilisateur est membre
        const isMember = server.members.some(member => 
          member.user.toString() === userId
        );
        
        if (!isMember) {
          return socket.emit('error', { message: 'Vous n\'êtes pas membre de ce serveur' });
        }
        
        // Rejoindre les salons du serveur
        socket.join(`server:${serverId}`);
        connectedUsers.get(userId).rooms.add(`server:${serverId}`);
        
        for (const channel of server.channels) {
          socket.join(`channel:${channel._id}`);
          connectedUsers.get(userId).rooms.add(`channel:${channel._id}`);
        }
        
        // Notifier les autres membres
        socket.to(`server:${serverId}`).emit('user_joined_server', {
          userId,
          username: user.username,
          avatar: user.avatar
        });
        
      } catch (error) {
        console.error('Erreur lors de la connexion au serveur:', error);
        socket.emit('error', { message: 'Erreur lors de la connexion au serveur' });
      }
    });
    
    // Quitter un serveur
    socket.on('leave_server', async (data) => {
      try {
        const { serverId } = data;
        
        socket.leave(`server:${serverId}`);
        connectedUsers.get(userId).rooms.delete(`server:${serverId}`);
        
        // Quitter tous les salons du serveur
        const server = await Server.findById(serverId);
        if (server) {
          for (const channel of server.channels) {
            socket.leave(`channel:${channel._id}`);
            connectedUsers.get(userId).rooms.delete(`channel:${channel._id}`);
          }
        }
        
        socket.to(`server:${serverId}`).emit('user_left_server', {
          userId,
          username: user.username
        });
        
      } catch (error) {
        console.error('Erreur lors de la déconnexion du serveur:', error);
      }
    });
    
    // === ÉVÉNEMENTS DE STATUT ===
    
    // Changement de statut
    socket.on('change_status', async (data) => {
      try {
        const { status } = data;
        const validStatuses = ['online', 'idle', 'dnd', 'offline'];
        
        if (!validStatuses.includes(status)) {
          return socket.emit('error', { message: 'Statut invalide' });
        }
        
        await User.findByIdAndUpdate(userId, { status });
        connectedUsers.get(userId).status = status;
        
        // Notifier les amis
        const friends = await User.findById(userId).populate('friends', '_id');
        for (const friend of friends.friends) {
          socket.to(`user:${friend._id}`).emit('friend_status_change', {
            userId,
            username: user.username,
            status,
            lastSeen: new Date()
          });
        }
        
      } catch (error) {
        console.error('Erreur lors du changement de statut:', error);
      }
    });
    
    // Indicateur de frappe
    socket.on('typing_start', (data) => {
      const { channelId, serverId } = data;
      const roomName = serverId ? `channel:${channelId}` : `user:${channelId}`;
      
      socket.to(roomName).emit('user_typing', {
        userId,
        username: user.username,
        channelId
      });
    });
    
    socket.on('typing_stop', (data) => {
      const { channelId, serverId } = data;
      const roomName = serverId ? `channel:${channelId}` : `user:${channelId}`;
      
      socket.to(roomName).emit('user_stop_typing', {
        userId,
        channelId
      });
    });
    
    // === ÉVÉNEMENTS DE DÉCONNEXION ===
    
    socket.on('disconnect', async () => {
      console.log(`🔌 Utilisateur déconnecté: ${user.username} (${socket.id})`);
      
      try {
        // Mettre à jour le statut
        await User.findByIdAndUpdate(userId, {
          status: 'offline',
          lastSeen: new Date()
        });
        
        // Nettoyer les connexions
        connectedUsers.delete(userId);
        socketToUser.delete(socket.id);
        
        // Notifier les amis
        const friends = await User.findById(userId).populate('friends', '_id');
        for (const friend of friends.friends) {
          socket.to(`user:${friend._id}`).emit('friend_status_change', {
            userId,
            username: user.username,
            status: 'offline',
            lastSeen: new Date()
          });
        }
        
      } catch (error) {
        console.error('Erreur lors de la déconnexion:', error);
      }
    });
  });
  
  console.log('🔌 Socket.IO configuré et prêt');
};

// Fonction utilitaire pour obtenir les utilisateurs en ligne pour un utilisateur donné
const getOnlineUsersForUser = async (userId) => {
  try {
    const user = await User.findById(userId).populate('friends servers');
    const onlineUsers = [];
    
    // Amis en ligne
    for (const friend of user.friends) {
      if (connectedUsers.has(friend._id.toString())) {
        onlineUsers.push({
          userId: friend._id,
          username: friend.username,
          avatar: friend.avatar,
          status: connectedUsers.get(friend._id.toString()).status,
          type: 'friend'
        });
      }
    }
    
    // Membres des serveurs en ligne
    for (const server of user.servers) {
      const serverWithMembers = await Server.findById(server._id).populate('members.user', 'username avatar');
      
      for (const member of serverWithMembers.members) {
        const memberId = member.user._id.toString();
        if (memberId !== userId && connectedUsers.has(memberId)) {
          onlineUsers.push({
            userId: member.user._id,
            username: member.user.username,
            avatar: member.user.avatar,
            status: connectedUsers.get(memberId).status,
            type: 'server_member',
            serverId: server._id,
            serverName: server.name
          });
        }
      }
    }
    
    return onlineUsers;
  } catch (error) {
    console.error('Erreur lors de la récupération des utilisateurs en ligne:', error);
    return [];
  }
};

module.exports = socketHandler;