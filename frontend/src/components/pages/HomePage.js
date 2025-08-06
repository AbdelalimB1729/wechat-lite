// Page d'accueil du dashboard
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { useNavigate } from 'react-router-dom';
import ServerCreateModal from '../ui/ServerCreateModal';
import ServerJoinModal from '../ui/ServerJoinModal';
import AddFriendModal from '../ui/AddFriendModal';
import AdminSetupModal from '../ui/AdminSetupModal';
import api from '../../services/api';
import './HomePage.css';

const HomePage = () => {
  const { user } = useAuth();
  const { isConnected, onlineUsers } = useSocket();
  const navigate = useNavigate();

  // États des modals
  const [showCreateServerModal, setShowCreateServerModal] = useState(false);
  const [showJoinServerModal, setShowJoinServerModal] = useState(false);
  const [showAddFriendModal, setShowAddFriendModal] = useState(false);
  const [showAdminSetup, setShowAdminSetup] = useState(false);

  // Vérifier s'il faut afficher la configuration admin
  useEffect(() => {
    const checkAdminSetup = async () => {
      try {
        const response = await api.get('/setup/status');
        if (response.data.needsSetup && user?.role !== 'admin') {
          setShowAdminSetup(true);
        }
      } catch (error) {
        console.error('Erreur lors de la vérification admin:', error);
      }
    };

    if (user) {
      checkAdminSetup();
    }
  }, [user]);

  const handleAddFriend = () => {
    setShowAddFriendModal(true);
  };

  const handleCreateServer = () => {
    setShowCreateServerModal(true);
  };

  const handleJoinServer = () => {
    setShowJoinServerModal(true);
  };

  const handleSettings = () => {
    navigate('/app/settings');
  };

  const handleServerCreated = (server) => {
    // Optionnel: naviguer vers le nouveau serveur
    console.log('Serveur créé:', server);
  };

  const handleServerJoined = (server) => {
    // Optionnel: naviguer vers le serveur rejoint
    console.log('Serveur rejoint:', server);
  };

  const handleFriendRequestSent = (userId) => {
    console.log('Demande d\'ami envoyée à:', userId);
  };

  const currentTime = new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit'
  });

  return (
    <div className="home-page">
      <div className="home-header">
        <div className="welcome-section">
          <h1>Bienvenue, {user?.username} ! 👋</h1>
          <p>Il est {currentTime} - Prêt à discuter ?</p>
        </div>
        
        <div className="status-indicator">
          <div className={`status-dot ${isConnected ? 'online' : 'offline'}`} />
          <span>{isConnected ? 'En ligne' : 'Déconnecté'}</span>
        </div>
      </div>

      <div className="home-content">
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div className="stat-content">
              <h3>{onlineUsers.length}</h3>
              <p>Amis en ligne</p>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div className="stat-content">
              <h3>0</h3>
              <p>Messages non lus</p>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2" stroke="currentColor" strokeWidth="2"/>
                <circle cx="9" cy="9" r="2" stroke="currentColor" strokeWidth="2"/>
                <path d="M21 15.5c-2-2.5-5.5-4-9-4s-7 1.5-9 4" stroke="currentColor" strokeWidth="2"/>
              </svg>
            </div>
            <div className="stat-content">
              <h3>{user?.servers?.length || 0}</h3>
              <p>Serveurs</p>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <div className="stat-content">
              <h3>{user?.reputation || 0}</h3>
              <p>Réputation</p>
            </div>
          </div>
        </div>

        <div className="quick-actions">
          <h2>Actions rapides</h2>
          <div className="actions-grid">
            <button className="action-card" onClick={handleAddFriend}>
              <div className="action-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
                  <line x1="19" y1="8" x2="19" y2="14" stroke="currentColor" strokeWidth="2"/>
                  <line x1="22" y1="11" x2="16" y2="11" stroke="currentColor" strokeWidth="2"/>
                </svg>
              </div>
              <span>Ajouter un ami</span>
            </button>

            <button className="action-card" onClick={handleCreateServer}>
              <div className="action-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                  <line x1="12" y1="8" x2="12" y2="16" stroke="currentColor" strokeWidth="2"/>
                  <line x1="8" y1="12" x2="16" y2="12" stroke="currentColor" strokeWidth="2"/>
                </svg>
              </div>
              <span>Créer un serveur</span>
            </button>

            <button className="action-card" onClick={handleJoinServer}>
              <div className="action-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.29 1.51 4.04 3 5.5l7 7z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <span>Rejoindre un serveur</span>
            </button>

            <button className="action-card" onClick={handleSettings}>
              <div className="action-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/>
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1 1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="currentColor" strokeWidth="2"/>
                </svg>
              </div>
              <span>Paramètres</span>
            </button>
          </div>
        </div>

        <div className="recent-activity">
          <h2>Activité récente</h2>
          <div className="activity-list">
            <div className="activity-item">
              <div className="activity-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M2 17l10 5 10-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <path d="M2 12l10 5 10-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </div>
              <div className="activity-content">
                <p><strong>Bienvenue sur WeChat !</strong></p>
                <span>Il y a quelques instants</span>
              </div>
            </div>

            {onlineUsers.length > 0 && (
              <div className="activity-item">
                <div className="activity-icon">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <div className="activity-content">
                  <p><strong>{onlineUsers.length} ami(s) en ligne</strong></p>
                  <span>En temps réel</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <ServerCreateModal
        isOpen={showCreateServerModal}
        onClose={() => setShowCreateServerModal(false)}
        onServerCreated={handleServerCreated}
      />
      
      <ServerJoinModal
        isOpen={showJoinServerModal}
        onClose={() => setShowJoinServerModal(false)}
        onServerJoined={handleServerJoined}
      />

      <AddFriendModal
        isOpen={showAddFriendModal}
        onClose={() => setShowAddFriendModal(false)}
        onFriendRequestSent={handleFriendRequestSent}
      />

      <AdminSetupModal
        isOpen={showAdminSetup}
        onClose={() => setShowAdminSetup(false)}
        onAdminCreated={() => {
          setShowAdminSetup(false);
          window.location.reload(); // Recharger pour mettre à jour les permissions
        }}
      />
    </div>
  );
};

export default HomePage;