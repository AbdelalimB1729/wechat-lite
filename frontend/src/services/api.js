// Services API pour la communication avec le backend
import axios from 'axios';
import toast from 'react-hot-toast';

// Configuration de base d'Axios
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// Instance Axios principale
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 secondes
  headers: {
    'Content-Type': 'application/json',
  },
});

// Fonction pour obtenir le token d'accès
const getAccessToken = () => localStorage.getItem('accessToken');

// Fonction pour obtenir le refresh token
const getRefreshToken = () => localStorage.getItem('refreshToken');

// Fonction pour sauvegarder les tokens
const saveTokens = (tokens) => {
  localStorage.setItem('accessToken', tokens.accessToken);
  localStorage.setItem('refreshToken', tokens.refreshToken);
};

// Fonction pour supprimer les tokens
const clearTokens = () => {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
};

// Intercepteur de requête pour ajouter le token d'authentification
api.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Variable pour éviter les refresh multiples simultanés
let isRefreshing = false;
let failedQueue = [];

// Fonction pour traiter la queue des requêtes en attente
const processQueue = (error, token = null) => {
  failedQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve(token);
    }
  });
  
  failedQueue = [];
};

// Intercepteur de réponse pour gérer les erreurs et le renouvellement de token
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Si l'erreur est 401 et qu'on n'a pas déjà essayé de refresh
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // Si un refresh est déjà en cours, mettre la requête en queue
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        }).catch(err => {
          return Promise.reject(err);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = getRefreshToken();
      
      if (!refreshToken) {
        clearTokens();
        window.location.href = '/login';
        return Promise.reject(error);
      }

      try {
        // Essayer de renouveler le token
        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refreshToken: refreshToken
        });

        const { tokens } = response.data;
        saveTokens(tokens);
        
        // Traiter les requêtes en queue
        processQueue(null, tokens.accessToken);
        
        // Réessayer la requête originale
        originalRequest.headers.Authorization = `Bearer ${tokens.accessToken}`;
        return api(originalRequest);
        
      } catch (refreshError) {
        // Si le refresh échoue, déconnecter l'utilisateur
        processQueue(refreshError, null);
        clearTokens();
        window.location.href = '/login';
        toast.error('Session expirée, veuillez vous reconnecter');
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// === SERVICES D'AUTHENTIFICATION ===
export const authAPI = {
  // Connexion
  login: (credentials) => api.post('/auth/login', credentials),
  
  // Inscription
  register: (userData) => api.post('/auth/register', userData),
  
  // Déconnexion
  logout: (data) => api.post('/auth/logout', data),
  
  // Renouveler le token
  refreshToken: (data) => api.post('/auth/refresh', data),
  
  // Obtenir le profil de l'utilisateur connecté
  getMe: () => api.get('/auth/me'),
  
  // Changer le mot de passe
  changePassword: (data) => api.put('/auth/change-password', data),
  
  // Mettre à jour le profil
  updateProfile: (userId, data) => api.put(`/users/${userId}`, data),
};

// === SERVICES UTILISATEURS ===
export const userAPI = {
  // Rechercher des utilisateurs
  searchUsers: (params) => api.get('/users', { params }),
  
  // Obtenir un profil utilisateur
  getProfile: (userId) => api.get(`/users/${userId}`),
  
  // Mettre à jour un profil
  updateProfile: (userId, data) => api.put(`/users/${userId}`, data),
  
  // Envoyer une demande d'ami
  sendFriendRequest: (userId, data) => api.post(`/users/${userId}/friend-request`, data),
  
  // Accepter/refuser une demande d'ami
  respondToFriendRequest: (userId, action) => api.put(`/users/${userId}/friend-request`, { action }),
  
  // Supprimer un ami
  removeFriend: (userId) => api.delete(`/users/${userId}/friend`),
  
  // Bloquer un utilisateur
  blockUser: (userId) => api.post(`/users/${userId}/block`),
  
  // Débloquer un utilisateur
  unblockUser: (userId) => api.delete(`/users/${userId}/block`),
  
  // Obtenir la liste des amis
  getFriends: () => api.get('/users/me/friends'),
  
  // Obtenir les demandes d'amis
  getFriendRequests: () => api.get('/users/me/friend-requests'),
  
  // Obtenir les utilisateurs bloqués
  getBlockedUsers: () => api.get('/users/me/blocked'),
};

// === SERVICES SERVEURS ===
export const serverAPI = {
  // Obtenir tous les serveurs de l'utilisateur
  getMyServers: () => api.get('/servers'),
  
  // Créer un nouveau serveur
  createServer: (data) => api.post('/servers', data),
  
  // Obtenir les détails d'un serveur
  getServer: (serverId) => api.get(`/servers/${serverId}`),
  
  // Mettre à jour un serveur
  updateServer: (serverId, data) => api.put(`/servers/${serverId}`, data),
  
  // Supprimer un serveur
  deleteServer: (serverId) => api.delete(`/servers/${serverId}`),
  
  // Rejoindre un serveur
  joinServer: (serverId, data) => api.post(`/servers/${serverId}/join`, data),
  
  // Quitter un serveur
  leaveServer: (serverId) => api.post(`/servers/${serverId}/leave`),
  
  // Créer une invitation
  createInvite: (serverId, data) => api.post(`/servers/${serverId}/invites`, data),
  
  // Obtenir les invitations d'un serveur
  getInvites: (serverId) => api.get(`/servers/${serverId}/invites`),
  
  // Supprimer une invitation
  deleteInvite: (serverId, inviteCode) => api.delete(`/servers/${serverId}/invites/${inviteCode}`),
  
  // Créer un salon
  createChannel: (serverId, data) => api.post(`/servers/${serverId}/channels`, data),
  
  // Modifier un salon
  updateChannel: (serverId, channelId, data) => api.put(`/servers/${serverId}/channels/${channelId}`, data),
  
  // Supprimer un salon
  deleteChannel: (serverId, channelId) => api.delete(`/servers/${serverId}/channels/${channelId}`),
};

// === SERVICES MESSAGES ===
export const messageAPI = {
  // Obtenir les messages d'un salon
  getMessages: (params) => api.get('/messages', { params }),
  
  // Envoyer un message
  sendMessage: (data) => api.post('/messages', data),
  
  // Éditer un message
  editMessage: (messageId, data) => api.put(`/messages/${messageId}`, data),
  
  // Supprimer un message
  deleteMessage: (messageId) => api.delete(`/messages/${messageId}`),
  
  // Ajouter/supprimer une réaction
  toggleReaction: (messageId, data) => api.post(`/messages/${messageId}/reactions`, data),
  
  // Épingler/désépingler un message
  togglePin: (messageId) => api.post(`/messages/${messageId}/pin`),
  
  // Rechercher des messages
  searchMessages: (params) => api.get('/messages/search', { params }),
  
  // Obtenir un thread de réponses
  getThread: (messageId, params) => api.get(`/messages/${messageId}/thread`, { params }),
  
  // Obtenir les messages épinglés
  getPinnedMessages: (params) => api.get('/messages/pinned', { params }),
};

// === SERVICES UPLOAD ===
export const uploadAPI = {
  // Upload d'avatar
  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return api.post('/upload/avatar', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  
  // Upload d'attachments
  uploadAttachments: (files) => {
    const formData = new FormData();
    files.forEach(file => {
      formData.append('attachments', file);
    });
    return api.post('/upload/attachments', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  
  // Upload d'icône de serveur
  uploadServerIcon: (file) => {
    const formData = new FormData();
    formData.append('icon', file);
    return api.post('/upload/server-icon', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  
  // Supprimer un fichier
  deleteFile: (filename, type) => api.delete(`/upload/file/${filename}`, { params: { type } }),
  
  // Obtenir les informations d'un fichier
  getFileInfo: (filename, type) => api.get(`/upload/info/${filename}`, { params: { type } }),
  
  // Obtenir les statistiques d'upload (admin)
  getUploadStats: () => api.get('/upload/stats'),
};

// === UTILITAIRES ===
export const apiUtils = {
  // Construire une URL complète pour les assets
  getAssetUrl: (path) => {
    if (!path) return null;
    if (path.startsWith('http')) return path;
    return `${API_BASE_URL.replace('/api', '')}${path}`;
  },
  
  // Gérer les erreurs API de manière standardisée
  handleApiError: (error, defaultMessage = 'Une erreur est survenue') => {
    const message = error.response?.data?.error || error.message || defaultMessage;
    const details = error.response?.data?.details || [];
    
    console.error('Erreur API:', error);
    
    return {
      message,
      details,
      status: error.response?.status,
      code: error.response?.data?.code,
    };
  },
  
  // Créer des paramètres de pagination
  createPaginationParams: (page = 1, limit = 20, additionalParams = {}) => {
    return {
      page,
      limit,
      ...additionalParams,
    };
  },
  
  // Valider une réponse API
  validateResponse: (response, expectedFields = []) => {
    if (!response?.data) {
      throw new Error('Réponse API invalide');
    }
    
    for (const field of expectedFields) {
      if (!(field in response.data)) {
        throw new Error(`Champ manquant dans la réponse: ${field}`);
      }
    }
    
    return response.data;
  },
};

// Export par défaut de l'instance API
export default api;