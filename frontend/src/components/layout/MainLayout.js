// Layout principal de l'application (structure WeChat-like)
import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useSocket } from '../../contexts/SocketContext';
import Sidebar from './Sidebar';
import ServerList from './ServerList';
import UserPanel from './UserPanel';
import './MainLayout.css';

const MainLayout = ({ children }) => {
  const { user } = useAuth();
  const { isConnected } = useSocket();
  const location = useLocation();
  
  // État pour gérer l'affichage mobile
  const [isMobile, setIsMobile] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Détecter les changements de taille d'écran
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
      if (window.innerWidth > 768) {
        setSidebarOpen(false);
      }
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Fermer la sidebar mobile lors du changement de route
  useEffect(() => {
    if (isMobile) {
      setSidebarOpen(false);
    }
  }, [location.pathname, isMobile]);

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  return (
    <div className="main-layout">
      {/* Liste des serveurs (masquée pour WeChat style) */}

      {/* Sidebar principale */}
      <div className={`sidebar-container ${sidebarOpen && isMobile ? 'mobile-open' : ''}`}>
        <Sidebar onClose={() => setSidebarOpen(false)} />
      </div>

      {/* Contenu principal */}
      <div className="main-content">
        {/* Header mobile */}
        {isMobile && (
          <div className="mobile-header">
            <button className="sidebar-toggle" onClick={toggleSidebar}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M3 12h18M3 6h18M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
              </svg>
            </button>
            
            <div className="mobile-title">
              <span className="user-name">{user?.username}</span>
              <div className={`connection-dot ${isConnected ? 'connected' : 'disconnected'}`} />
            </div>

            <div className="mobile-actions">
              {/* Boutons d'action mobiles */}
            </div>
          </div>
        )}

        {/* Zone de contenu */}
        <div className="content-area">
          {children}
        </div>
      </div>

      {/* Panel utilisateur (en bas de la sidebar) */}
      <div className="user-panel-container">
        <UserPanel />
      </div>

      {/* Overlay mobile pour fermer la sidebar */}
      {isMobile && sidebarOpen && (
        <div 
          className="mobile-overlay" 
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
};

export default MainLayout;