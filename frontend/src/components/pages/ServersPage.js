// Page des serveurs
import React, { useState } from 'react';
import ServerCreateModal from '../ui/ServerCreateModal';
import ServerJoinModal from '../ui/ServerJoinModal';
import './ServersPage.css';

const ServersPage = () => {
  const [showCreateServerModal, setShowCreateServerModal] = useState(false);
  const [showJoinServerModal, setShowJoinServerModal] = useState(false);

  const handleCreateServer = () => {
    setShowCreateServerModal(true);
  };

  const handleJoinServer = () => {
    setShowJoinServerModal(true);
  };

  const handleServerCreated = (server) => {
    console.log('Serveur créé:', server);
  };

  const handleServerJoined = (server) => {
    console.log('Serveur rejoint:', server);
  };
  return (
    <div className="servers-page">
      <div className="servers-header">
        <h1>Serveurs</h1>
        <p>Gérez vos serveurs et salons</p>
      </div>

      <div className="servers-content">
        <div className="empty-state">
          <div className="empty-icon">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" stroke="currentColor" strokeWidth="2"/>
              <circle cx="9" cy="9" r="2" stroke="currentColor" strokeWidth="2"/>
              <path d="M21 15.5c-2-2.5-5.5-4-9-4s-7 1.5-9 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <h3>Aucun serveur</h3>
          <p>Créez ou rejoignez un serveur pour commencer à discuter avec une communauté !</p>
          <div className="action-buttons">
            <button className="btn-primary" onClick={handleCreateServer}>Créer un serveur</button>
            <button className="btn-secondary" onClick={handleJoinServer}>Rejoindre un serveur</button>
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
    </div>
  );
};

export default ServersPage;