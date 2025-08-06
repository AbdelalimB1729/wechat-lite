// Context pour la gestion de l'authentification
import React, { createContext, useContext, useReducer, useEffect } from 'react';
import toast from 'react-hot-toast';
import { authAPI } from '../services/api';

// État initial
const initialState = {
  user: null,
  loading: true,
  error: null,
  isAuthenticated: false,
};

// Types d'actions
const AUTH_ACTIONS = {
  SET_LOADING: 'SET_LOADING',
  SET_USER: 'SET_USER',
  SET_ERROR: 'SET_ERROR',
  LOGOUT: 'LOGOUT',
  UPDATE_USER: 'UPDATE_USER',
};

// Reducer pour gérer l'état d'authentification
const authReducer = (state, action) => {
  switch (action.type) {
    case AUTH_ACTIONS.SET_LOADING:
      return {
        ...state,
        loading: action.payload,
        error: null,
      };

    case AUTH_ACTIONS.SET_USER:
      return {
        ...state,
        user: action.payload,
        isAuthenticated: !!action.payload,
        loading: false,
        error: null,
      };

    case AUTH_ACTIONS.SET_ERROR:
      return {
        ...state,
        error: action.payload,
        loading: false,
      };

    case AUTH_ACTIONS.LOGOUT:
      return {
        ...initialState,
        loading: false,
      };

    case AUTH_ACTIONS.UPDATE_USER:
      return {
        ...state,
        user: { ...state.user, ...action.payload },
      };

    default:
      return state;
  }
};

// Création du contexte
const AuthContext = createContext();

// Provider du contexte d'authentification
export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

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

  // Fonction pour obtenir le token d'accès
  const getAccessToken = () => {
    return localStorage.getItem('accessToken');
  };

  // Fonction pour obtenir le refresh token
  const getRefreshToken = () => {
    return localStorage.getItem('refreshToken');
  };

  // Fonction de connexion
  const login = async (credentials) => {
    try {
      dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: true });

      const response = await authAPI.login(credentials);
      const { user, tokens } = response.data;

      // Sauvegarder les tokens
      saveTokens(tokens);

      // Mettre à jour l'état
      dispatch({ type: AUTH_ACTIONS.SET_USER, payload: user });

      toast.success(`Bienvenue, ${user.username} !`);
      return { success: true };
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Erreur de connexion';
      dispatch({ type: AUTH_ACTIONS.SET_ERROR, payload: errorMessage });
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  };

  // Fonction d'inscription
  const register = async (userData) => {
    try {
      dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: true });

      const response = await authAPI.register(userData);
      const { user, tokens } = response.data;

      // Sauvegarder les tokens
      saveTokens(tokens);

      // Mettre à jour l'état
      dispatch({ type: AUTH_ACTIONS.SET_USER, payload: user });

      toast.success(`Compte créé avec succès ! Bienvenue, ${user.username} !`);
      return { success: true };
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Erreur lors de l\'inscription';
      const details = error.response?.data?.details || [];
      
      dispatch({ type: AUTH_ACTIONS.SET_ERROR, payload: errorMessage });
      
      if (details.length > 0) {
        details.forEach(detail => toast.error(detail));
      } else {
        toast.error(errorMessage);
      }
      
      return { success: false, error: errorMessage, details };
    }
  };

  // Fonction de déconnexion
  const logout = async (showToast = true) => {
    try {
      const refreshToken = getRefreshToken();
      
      if (refreshToken) {
        await authAPI.logout({ refreshToken });
      }
    } catch (error) {
      console.error('Erreur lors de la déconnexion:', error);
    } finally {
      // Nettoyer l'état et les tokens quoi qu'il arrive
      clearTokens();
      dispatch({ type: AUTH_ACTIONS.LOGOUT });
      
      if (showToast) {
        toast.success('Vous avez été déconnecté');
      }
    }
  };

  // Fonction pour renouveler le token
  const refreshToken = async () => {
    try {
      const refreshTokenValue = getRefreshToken();
      
      if (!refreshTokenValue) {
        throw new Error('Aucun refresh token disponible');
      }

      const response = await authAPI.refreshToken({ refreshToken: refreshTokenValue });
      const { tokens } = response.data;

      // Sauvegarder les nouveaux tokens
      saveTokens(tokens);

      return tokens.accessToken;
    } catch (error) {
      console.error('Erreur lors du renouvellement du token:', error);
      // Si le refresh token est invalide, déconnecter l'utilisateur
      await logout(false);
      throw error;
    }
  };

  // Fonction pour vérifier et charger l'utilisateur au démarrage
  const loadUser = async () => {
    try {
      const token = getAccessToken();
      
      if (!token) {
        dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
        return;
      }

      const response = await authAPI.getMe();
      const { user } = response.data;

      dispatch({ type: AUTH_ACTIONS.SET_USER, payload: user });
    } catch (error) {
      console.error('Erreur lors du chargement de l\'utilisateur:', error);
      
      // Si le token est invalide, essayer de le renouveler
      try {
        await refreshToken();
        // Réessayer de charger l'utilisateur
        const response = await authAPI.getMe();
        const { user } = response.data;
        dispatch({ type: AUTH_ACTIONS.SET_USER, payload: user });
      } catch (refreshError) {
        // Si impossible de renouveler, déconnecter
        clearTokens();
        dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
      }
    }
  };

  // Fonction pour mettre à jour le profil utilisateur
  const updateUser = async (userData) => {
    try {
      const response = await authAPI.updateProfile(state.user._id, userData);
      const { user } = response.data;

      dispatch({ type: AUTH_ACTIONS.UPDATE_USER, payload: user });
      toast.success('Profil mis à jour avec succès');
      
      return { success: true, user };
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Erreur lors de la mise à jour';
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  };

  // Fonction pour changer le mot de passe
  const changePassword = async (passwordData) => {
    try {
      await authAPI.changePassword(passwordData);
      toast.success('Mot de passe changé avec succès. Veuillez vous reconnecter.');
      
      // Déconnecter l'utilisateur après changement de mot de passe
      await logout(false);
      
      return { success: true };
    } catch (error) {
      const errorMessage = error.response?.data?.error || 'Erreur lors du changement de mot de passe';
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  };

  // Charger l'utilisateur au démarrage
  useEffect(() => {
    loadUser();
  }, []);

  // Valeurs du contexte
  const contextValue = {
    // État
    ...state,
    
    // Fonctions d'authentification
    login,
    register,
    logout,
    refreshToken,
    loadUser,
    updateUser,
    changePassword,
    
    // Utilitaires pour les tokens
    getAccessToken,
    getRefreshToken,
    saveTokens,
    clearTokens,
  };

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

// Hook personnalisé pour utiliser le contexte d'authentification
export const useAuth = () => {
  const context = useContext(AuthContext);
  
  if (!context) {
    throw new Error('useAuth doit être utilisé dans un AuthProvider');
  }
  
  return context;
};

export default AuthContext;