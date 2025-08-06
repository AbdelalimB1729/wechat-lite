// Contexte pour gérer les demandes d'amis
import React, { createContext, useContext, useState, useEffect } from 'react';
import { useSocket } from './SocketContext';
import { useAuth } from './AuthContext';
import api from '../services/api';
import toast from 'react-hot-toast';

const FriendRequestContext = createContext();

export const useFriendRequests = () => {
  const context = useContext(FriendRequestContext);
  if (!context) {
    throw new Error('useFriendRequests must be used within a FriendRequestProvider');
  }
  return context;
};

export const FriendRequestProvider = ({ children }) => {
  const [friendRequests, setFriendRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const { socket } = useSocket();
  const { user } = useAuth();

  // Charger les demandes d'amis au démarrage
  useEffect(() => {
    if (user) {
      loadFriendRequests();
    }
  }, [user]);

  // Écouter les événements Socket.IO
  useEffect(() => {
    if (!socket) return;

    // Demandes d'amis en attente au connexion
    const handlePendingRequests = (data) => {
      setFriendRequests(data.requests || []);
    };

    // Nouvelle demande d'ami reçue
    const handleNewRequest = (data) => {
      setFriendRequests(prev => [data, ...prev]);
      toast(`${data.from.username} vous a envoyé une demande d'ami`, {
        icon: '👋',
        duration: 4000
      });
    };

    // Demande acceptée
    const handleRequestAccepted = (data) => {
      toast.success(`${data.user.username} a accepté votre demande d'ami !`);
    };

    // Demande refusée
    const handleRequestRejected = (data) => {
      toast(`${data.user.username} a refusé votre demande d'ami`, {
        icon: '😔',
        duration: 3000
      });
    };

    socket.on('pending_friend_requests', handlePendingRequests);
    socket.on('friend_request_received', handleNewRequest);
    socket.on('friend_request_accepted', handleRequestAccepted);
    socket.on('friend_request_rejected', handleRequestRejected);

    return () => {
      socket.off('pending_friend_requests', handlePendingRequests);
      socket.off('friend_request_received', handleNewRequest);
      socket.off('friend_request_accepted', handleRequestAccepted);
      socket.off('friend_request_rejected', handleRequestRejected);
    };
  }, [socket]);

  const loadFriendRequests = async () => {
    if (loading) return;
    
    setLoading(true);
    try {
      const response = await api.get('/users/me/friend-requests');
      setFriendRequests(response.data.friendRequests || []);
    } catch (error) {
      console.error('Erreur lors du chargement des demandes d\'amis:', error);
      toast.error('Erreur lors du chargement des demandes d\'amis');
    } finally {
      setLoading(false);
    }
  };

  const acceptFriendRequest = async (fromUserId) => {
    try {
      await api.put(`/users/${fromUserId}/friend-request`, {
        action: 'accept'
      });

      // Retirer de la liste des demandes
      setFriendRequests(prev => 
        prev.filter(req => req.from._id !== fromUserId)
      );

      toast.success('Demande d\'ami acceptée !');
      return true;
    } catch (error) {
      console.error('Erreur lors de l\'acceptation:', error);
      toast.error(error.response?.data?.error || 'Erreur lors de l\'acceptation');
      return false;
    }
  };

  const rejectFriendRequest = async (fromUserId) => {
    try {
      await api.put(`/users/${fromUserId}/friend-request`, {
        action: 'reject'
      });

      // Retirer de la liste des demandes
      setFriendRequests(prev => 
        prev.filter(req => req.from._id !== fromUserId)
      );

      toast.success('Demande d\'ami refusée');
      return true;
    } catch (error) {
      console.error('Erreur lors du refus:', error);
      toast.error(error.response?.data?.error || 'Erreur lors du refus');
      return false;
    }
  };

  const sendFriendRequest = async (userId, message = '') => {
    try {
      await api.post(`/users/${userId}/friend-request`, { message });
      toast.success('Demande d\'ami envoyée !');
      return true;
    } catch (error) {
      console.error('Erreur lors de l\'envoi:', error);
      
      if (error.response?.status === 400) {
        const errorMsg = error.response.data.error;
        if (errorMsg.includes('déjà')) {
          toast.error('Vous êtes déjà amis ou une demande est en attente');
        } else {
          toast.error(errorMsg);
        }
      } else {
        toast.error('Erreur lors de l\'envoi de la demande');
      }
      return false;
    }
  };

  const value = {
    friendRequests,
    loading,
    loadFriendRequests,
    acceptFriendRequest,
    rejectFriendRequest,
    sendFriendRequest
  };

  return (
    <FriendRequestContext.Provider value={value}>
      {children}
    </FriendRequestContext.Provider>
  );
};