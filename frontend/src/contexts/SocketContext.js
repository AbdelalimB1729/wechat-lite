// Context pour la gestion des connexions Socket.IO
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { useAuth } from './AuthContext';

// Création du contexte
const SocketContext = createContext();

// URL du serveur Socket.IO
const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';

// Provider du contexte Socket.IO
export const SocketProvider = ({ children }) => {
  const { user, getAccessToken, isAuthenticated } = useAuth();
  const socketRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [connectionAttempts, setConnectionAttempts] = useState(0);
  const maxReconnectAttempts = 5;

  // État pour les événements temps réel
  const [typingUsers, setTypingUsers] = useState(new Map()); // channelId -> Set(userIds)
  const [lastActivity, setLastActivity] = useState(Date.now());

  // Fonction pour se connecter au socket
  const connect = () => {
    if (socketRef.current?.connected || !isAuthenticated) {
      return;
    }

    const token = getAccessToken();
    if (!token) {
      console.warn('Aucun token d\'accès disponible pour la connexion Socket.IO');
      return;
    }

    try {
      // Créer la connexion Socket.IO
      socketRef.current = io(SOCKET_URL, {
        auth: {
          token: token,
        },
        transports: ['websocket', 'polling'],
        upgrade: true,
        timeout: 10000,
        forceNew: true,
      });

      // Événements de connexion
      socketRef.current.on('connect', () => {
        console.log('✅ Connecté au serveur Socket.IO');
        setIsConnected(true);
        setConnectionAttempts(0);
      });

      socketRef.current.on('disconnect', (reason) => {
        console.log('🔌 Déconnecté du serveur Socket.IO:', reason);
        setIsConnected(false);
        
        // Toast uniquement si ce n'est pas une déconnexion volontaire
        if (reason !== 'io client disconnect') {
          toast.error('Connexion perdue avec le serveur');
        }
      });

      socketRef.current.on('connect_error', (error) => {
        console.error('❌ Erreur de connexion Socket.IO:', error);
        setIsConnected(false);
        setConnectionAttempts(prev => prev + 1);
        
        if (connectionAttempts < maxReconnectAttempts) {
          toast.error(`Tentative de reconnexion... (${connectionAttempts + 1}/${maxReconnectAttempts})`);
        } else {
          toast.error('Impossible de se connecter au serveur');
        }
      });

      // Événements utilisateurs
      socketRef.current.on('online_users', (users) => {
        setOnlineUsers(users);
      });

      socketRef.current.on('friend_status_change', (data) => {
        const { userId, username, status } = data;
        setOnlineUsers(prev => {
          const updated = prev.map(user => 
            user.userId === userId 
              ? { ...user, status }
              : user
          );
          return updated;
        });
      });

      // Événements de frappe
      socketRef.current.on('user_typing', (data) => {
        const { userId, username, channelId } = data;
        
        setTypingUsers(prev => {
          const newMap = new Map(prev);
          const channelTyping = newMap.get(channelId) || new Set();
          channelTyping.add({ userId, username });
          newMap.set(channelId, channelTyping);
          return newMap;
        });

        // Supprimer automatiquement après 3 secondes
        setTimeout(() => {
          setTypingUsers(prev => {
            const newMap = new Map(prev);
            const channelTyping = newMap.get(channelId);
            if (channelTyping) {
              const filtered = new Set([...channelTyping].filter(user => user.userId !== userId));
              if (filtered.size === 0) {
                newMap.delete(channelId);
              } else {
                newMap.set(channelId, filtered);
              }
            }
            return newMap;
          });
        }, 3000);
      });

      socketRef.current.on('user_stop_typing', (data) => {
        const { userId, channelId } = data;
        
        setTypingUsers(prev => {
          const newMap = new Map(prev);
          const channelTyping = newMap.get(channelId);
          if (channelTyping) {
            const filtered = new Set([...channelTyping].filter(user => user.userId !== userId));
            if (filtered.size === 0) {
              newMap.delete(channelId);
            } else {
              newMap.set(channelId, filtered);
            }
          }
          return newMap;
        });
      });

      // Événements d'erreur
      socketRef.current.on('error', (error) => {
        console.error('Erreur Socket.IO:', error);
        toast.error(error.message || 'Erreur de connexion');
      });

    } catch (error) {
      console.error('Erreur lors de la création de la connexion Socket.IO:', error);
      toast.error('Impossible de se connecter au serveur');
    }
  };

  // Fonction pour se déconnecter
  const disconnect = () => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
      setIsConnected(false);
      setOnlineUsers([]);
      setTypingUsers(new Map());
    }
  };

  // Fonction pour émettre un événement
  const emit = (event, data, callback) => {
    if (socketRef.current?.connected) {
      if (callback) {
        socketRef.current.emit(event, data, callback);
      } else {
        socketRef.current.emit(event, data);
      }
    } else {
      console.warn(`Tentative d'émission de l'événement ${event} sans connexion active`);
      toast.error('Connexion non disponible');
    }
  };

  // Fonction pour écouter un événement
  const on = (event, handler) => {
    if (socketRef.current) {
      socketRef.current.on(event, handler);
    }
  };

  // Fonction pour supprimer un écouteur
  const off = (event, handler) => {
    if (socketRef.current) {
      socketRef.current.off(event, handler);
    }
  };

  // Fonctions utilitaires pour les messages
  const sendMessage = (messageData) => {
    emit('send_message', messageData);
    setLastActivity(Date.now());
  };

  const editMessage = (messageId, newContent) => {
    emit('edit_message', { messageId, newContent });
  };

  const deleteMessage = (messageId) => {
    emit('delete_message', { messageId });
  };

  const toggleReaction = (messageId, emoji) => {
    emit('toggle_reaction', { messageId, emoji });
  };

  // Fonctions pour la frappe
  const startTyping = (channelId, serverId) => {
    emit('typing_start', { channelId, serverId });
  };

  const stopTyping = (channelId, serverId) => {
    emit('typing_stop', { channelId, serverId });
  };

  // Fonctions pour les serveurs
  const joinServer = (serverId) => {
    emit('join_server', { serverId });
  };

  const leaveServer = (serverId) => {
    emit('leave_server', { serverId });
  };

  // Fonction pour changer le statut
  const changeStatus = (status) => {
    emit('change_status', { status });
  };

  // Effet pour gérer la connexion basée sur l'authentification
  useEffect(() => {
    if (isAuthenticated && user) {
      connect();
    } else {
      disconnect();
    }

    // Nettoyer lors du démontage
    return () => {
      disconnect();
    };
  }, [isAuthenticated, user]);

  // Effet pour détecter l'inactivité et changer le statut
  useEffect(() => {
    let inactivityTimer;

    const resetTimer = () => {
      clearTimeout(inactivityTimer);
      setLastActivity(Date.now());
      
      // Passer en "idle" après 5 minutes d'inactivité
      inactivityTimer = setTimeout(() => {
        if (isConnected) {
          changeStatus('idle');
        }
      }, 5 * 60 * 1000);
    };

    const activityEvents = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart', 'click'];
    
    activityEvents.forEach(event => {
      document.addEventListener(event, resetTimer, true);
    });

    resetTimer();

    return () => {
      clearTimeout(inactivityTimer);
      activityEvents.forEach(event => {
        document.removeEventListener(event, resetTimer, true);
      });
    };
  }, [isConnected]);

  // Fonction pour obtenir les utilisateurs qui tapent dans un salon
  const getTypingUsers = (channelId) => {
    const typing = typingUsers.get(channelId);
    return typing ? Array.from(typing) : [];
  };

  // Valeurs du contexte
  const contextValue = {
    // État de la connexion
    socket: socketRef.current,
    isConnected,
    onlineUsers,
    connectionAttempts,
    
    // Fonctions de connexion
    connect,
    disconnect,
    
    // Fonctions d'événements
    emit,
    on,
    off,
    
    // Fonctions de messagerie
    sendMessage,
    editMessage,
    deleteMessage,
    toggleReaction,
    
    // Fonctions de frappe
    startTyping,
    stopTyping,
    getTypingUsers,
    
    // Fonctions de serveur
    joinServer,
    leaveServer,
    
    // Fonctions de statut
    changeStatus,
    
    // État de frappe
    typingUsers,
    lastActivity,
  };

  return (
    <SocketContext.Provider value={contextValue}>
      {children}
    </SocketContext.Provider>
  );
};

// Hook personnalisé pour utiliser le contexte Socket.IO
export const useSocket = () => {
  const context = useContext(SocketContext);
  
  if (!context) {
    throw new Error('useSocket doit être utilisé dans un SocketProvider');
  }
  
  return context;
};

export default SocketContext;