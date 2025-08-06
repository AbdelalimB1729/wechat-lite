// Composant ServerList (barre latérale gauche avec les serveurs)
import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import './ServerList.css';

const ServerList = () => {
  const { user } = useAuth();

  // Serveurs factices pour la démo
  const servers = [
    {
      id: 'home',
      name: 'Accueil',
      icon: null,
      isHome: true
    }
  ];

  return (
    <div className="server-list">
      {/* Bouton Accueil */}
      <div className="server-item-container">
        <NavLink
          to="/app/home"
          className={({ isActive }) => `server-item ${isActive ? 'active' : ''} home-server`}
          title="Accueil"
        >
          <div className="server-icon">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              <polyline points="9,22 9,12 15,12 15,22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        </NavLink>
        <div className="server-tooltip">Accueil</div>
      </div>

      {/* Séparateur */}
      <div className="server-separator" />

      {/* Message si aucun serveur */}
      <div className="no-servers">
        <div className="no-servers-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" stroke="currentColor" strokeWidth="2"/>
            <circle cx="9" cy="9" r="2" stroke="currentColor" strokeWidth="2"/>
            <path d="M21 15.5c-2-2.5-5.5-4-9-4s-7 1.5-9 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
        <span className="no-servers-text">Aucun serveur</span>
      </div>

      {/* Bouton Ajouter un serveur */}
      <div className="server-item-container">
        <button className="server-item add-server" title="Ajouter un serveur">
          <div className="server-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
              <line x1="12" y1="8" x2="12" y2="16" stroke="currentColor" strokeWidth="2"/>
              <line x1="8" y1="12" x2="16" y2="12" stroke="currentColor" strokeWidth="2"/>
            </svg>
          </div>
        </button>
        <div className="server-tooltip">Ajouter un serveur</div>
      </div>

      {/* Bouton Explorer les serveurs publics */}
      <div className="server-item-container">
        <button className="server-item explore-server" title="Explorer les serveurs publics">
          <div className="server-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/>
              <path d="M21 21l-4.35-4.35" stroke="currentColor" strokeWidth="2"/>
            </svg>
          </div>
        </button>
        <div className="server-tooltip">Explorer les serveurs publics</div>
      </div>
    </div>
  );
};

export default ServerList;