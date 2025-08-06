// Page principale du dashboard (interface utilisateur connecté)
import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import MainLayout from '../components/layout/MainLayout';
import LoadingSpinner from '../components/ui/LoadingSpinner';

// Import des pages/composants du dashboard
import HomePage from '../components/pages/HomePage';
import ServersPage from '../components/pages/ServersPage';
import FriendsPage from '../components/pages/FriendsPage';
import SettingsPage from '../components/pages/SettingsPage';
import ProfilePage from '../components/pages/ProfilePage';

import './DashboardPage.css';

const DashboardPage = () => {
  const { user, loading } = useAuth();
  const { isConnected } = useSocket();

  if (loading) {
    return (
      <div className="dashboard-loading">
        <LoadingSpinner size="large" />
        <p>Chargement de votre espace...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="dashboard-page">
      <MainLayout>
        <Routes>
          {/* Page d'accueil / Serveur par défaut */}
          <Route path="/" element={<HomePage />} />
          <Route path="/home" element={<HomePage />} />
          
          {/* Pages des serveurs */}
          <Route path="/servers" element={<ServersPage />} />
          <Route path="/servers/:serverId" element={<ServersPage />} />
          <Route path="/servers/:serverId/channels/:channelId" element={<ServersPage />} />
          
          {/* Page des amis et messages privés */}
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/friends/:userId" element={<FriendsPage />} />
          
          {/* Page de profil */}
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/profile/:userId" element={<ProfilePage />} />
          
          {/* Page des paramètres */}
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/:section" element={<SettingsPage />} />
          
          {/* Redirection par défaut */}
          <Route path="*" element={<Navigate to="/app/home" replace />} />
        </Routes>
      </MainLayout>

      {/* Indicateur de connexion Socket.IO */}
      {!isConnected && (
        <div className="connection-indicator">
          <div className="connection-status offline">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
              <path d="M8 12l2 2 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <span>Reconnexion en cours...</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;