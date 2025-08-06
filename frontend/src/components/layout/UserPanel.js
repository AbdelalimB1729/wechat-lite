// Composant UserPanel (panel utilisateur en bas de la sidebar)
import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import { useTheme } from '../../contexts/ThemeContext';
import { apiUtils } from '../../services/api';
import './UserPanel.css';

const UserPanel = () => {
  const { user, logout } = useAuth();
  const { isConnected, changeStatus } = useSocket();
  const { theme, toggleTheme } = useTheme();
  const [showMenu, setShowMenu] = useState(false);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const menuRef = useRef(null);
  const statusMenuRef = useRef(null);

  // Fermer les menus lors du clic à l'extérieur
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(false);
      }
      if (statusMenuRef.current && !statusMenuRef.current.contains(event.target)) {
        setShowStatusMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setShowMenu(false);
    await logout();
  };

  const handleStatusChange = (status) => {
    changeStatus(status);
    setShowStatusMenu(false);
  };

  const statusOptions = [
    { value: 'online', label: 'En ligne', color: '#3ba55d', icon: '🟢' },
    { value: 'idle', label: 'Absent', color: '#faa81a', icon: '🟡' },
    { value: 'dnd', label: 'Ne pas déranger', color: '#ed4245', icon: '🔴' },
    { value: 'offline', label: 'Invisible', color: '#747f8d', icon: '⚫' }
  ];

  const currentStatus = statusOptions.find(s => s.value === user?.status) || statusOptions[0];

  return (
    <div className="user-panel">
      <div className="user-info">
        {/* Avatar utilisateur */}
        <div className="user-avatar-container">
          <div className="user-avatar">
            {user?.avatar ? (
              <img 
                src={apiUtils.getAssetUrl(user.avatar)} 
                alt={user.username}
                onError={(e) => {
                  e.target.style.display = 'none';
                  e.target.nextSibling.style.display = 'flex';
                }}
              />
            ) : null}
            <div className="avatar-fallback" style={{ display: user?.avatar ? 'none' : 'flex' }}>
              {user?.username?.charAt(0)?.toUpperCase()}
            </div>
          </div>
          
          {/* Indicateur de statut */}
          <div 
            className={`status-indicator ${user?.status || 'offline'}`}
            style={{ backgroundColor: currentStatus.color }}
            onClick={() => setShowStatusMenu(!showStatusMenu)}
            title={`${currentStatus.label} - Cliquer pour changer`}
          />
          
          {/* Menu de changement de statut */}
          {showStatusMenu && (
            <div className="status-menu" ref={statusMenuRef}>
              <div className="status-menu-header">
                <span>Changer le statut</span>
              </div>
              {statusOptions.map((status) => (
                <button
                  key={status.value}
                  className={`status-option ${user?.status === status.value ? 'active' : ''}`}
                  onClick={() => handleStatusChange(status.value)}
                >
                  <span className="status-dot" style={{ backgroundColor: status.color }} />
                  <span className="status-label">{status.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Informations utilisateur */}
        <div className="user-details">
          <div className="username">{user?.username}</div>
          <div className="user-status">
            {isConnected ? (
              <span className="connection-status online">
                <span className="status-dot" />
                Connecté
              </span>
            ) : (
              <span className="connection-status offline">
                <span className="status-dot" />
                Déconnecté
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Actions utilisateur */}
      <div className="user-actions">
        {/* Bouton changement de thème */}
        <button 
          className="action-button theme-toggle"
          onClick={toggleTheme}
          title={`Passer au thème ${theme === 'dark' ? 'clair' : 'sombre'}`}
        >
          {theme === 'dark' ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 6.343l-.707-.707m12.728 12.728l-.707-.707M6.343 17.657l-.707.707" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2"/>
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          )}
        </button>

        {/* Bouton paramètres/menu */}
        <button 
          className="action-button settings-button"
          onClick={() => setShowMenu(!showMenu)}
          title="Paramètres utilisateur"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/>
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" stroke="currentColor" strokeWidth="2"/>
          </svg>
        </button>

        {/* Menu utilisateur */}
        {showMenu && (
          <div className="user-menu" ref={menuRef}>
            <div className="menu-section">
              <button className="menu-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <circle cx="12" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
                </svg>
                Mon profil
              </button>
              <button className="menu-item">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/>
                  <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z" stroke="currentColor" strokeWidth="2"/>
                </svg>
                Paramètres
              </button>
            </div>
            
            <div className="menu-separator" />
            
            <div className="menu-section">
              <button className="menu-item danger" onClick={handleLogout}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <polyline points="16,17 21,12 16,7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  <line x1="21" y1="12" x2="9" y2="12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
                Se déconnecter
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserPanel;