// Page des paramètres
import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import ConfirmModal from '../ui/ConfirmModal';
import toast from 'react-hot-toast';
import './SettingsPage.css';

const SettingsPage = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeSection, setActiveSection] = useState('account');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const handleEditUsername = () => {
    toast.error('Fonctionnalité de modification du nom d\'utilisateur à implémenter');
  };

  const handleEditEmail = () => {
    toast.error('Fonctionnalité de modification de l\'email à implémenter');
  };

  const handleChangePassword = () => {
    toast.error('Fonctionnalité de changement de mot de passe à implémenter');
  };

  const handleDeleteAccount = () => {
    setShowDeleteConfirm(true);
  };

  const confirmDeleteAccount = async () => {
    try {
      // TODO: Implémenter la suppression de compte
      toast.error('Fonctionnalité de suppression de compte à implémenter');
      setShowDeleteConfirm(false);
    } catch (error) {
      toast.error('Erreur lors de la suppression du compte');
    }
  };

  const sections = [
    { id: 'account', label: 'Mon compte', icon: '👤' },
    { id: 'appearance', label: 'Apparence', icon: '🎨' },
    { id: 'privacy', label: 'Confidentialité', icon: '🔒' },
    { id: 'notifications', label: 'Notifications', icon: '🔔' },
    { id: 'advanced', label: 'Avancé', icon: '⚙️' }
  ];

  const renderContent = () => {
    switch (activeSection) {
      case 'account':
        return (
          <div className="settings-content">
            <h2>Mon compte</h2>
            <div className="settings-group">
              <label>Nom d'utilisateur</label>
              <div className="input-group">
                <input type="text" value={user?.username || ''} disabled />
                <button className="btn-secondary" onClick={handleEditUsername}>Modifier</button>
              </div>
            </div>
            <div className="settings-group">
              <label>Email</label>
              <div className="input-group">
                <input type="email" value={user?.email || ''} disabled />
                <button className="btn-secondary" onClick={handleEditEmail}>Modifier</button>
              </div>
            </div>
            <div className="settings-group">
              <label>Mot de passe</label>
              <div className="input-group">
                <input type="password" value="••••••••" disabled />
                <button className="btn-secondary" onClick={handleChangePassword}>Changer</button>
              </div>
            </div>
          </div>
        );

      case 'appearance':
        return (
          <div className="settings-content">
            <h2>Apparence</h2>
            <div className="settings-group">
              <label>Thème</label>
              <div className="theme-selector">
                <button 
                  className={`theme-option ${theme === 'dark' ? 'active' : ''}`}
                  onClick={() => theme !== 'dark' && toggleTheme()}
                >
                  <div className="theme-preview dark">
                    <div className="preview-header"></div>
                    <div className="preview-content"></div>
                  </div>
                  <span>Sombre</span>
                </button>
                <button 
                  className={`theme-option ${theme === 'light' ? 'active' : ''}`}
                  onClick={() => theme !== 'light' && toggleTheme()}
                >
                  <div className="theme-preview light">
                    <div className="preview-header"></div>
                    <div className="preview-content"></div>
                  </div>
                  <span>Clair</span>
                </button>
              </div>
            </div>
          </div>
        );

      case 'privacy':
        return (
          <div className="settings-content">
            <h2>Confidentialité & sécurité</h2>
            <div className="settings-group">
              <div className="setting-item">
                <div className="setting-info">
                  <h3>Afficher le statut en ligne</h3>
                  <p>Permet aux autres utilisateurs de voir si vous êtes en ligne</p>
                </div>
                <label className="toggle">
                  <input type="checkbox" defaultChecked />
                  <span className="slider"></span>
                </label>
              </div>
            </div>
            <div className="settings-group">
              <div className="setting-item">
                <div className="setting-info">
                  <h3>Autoriser les messages privés</h3>
                  <p>Permet aux utilisateurs de vous envoyer des messages privés</p>
                </div>
                <label className="toggle">
                  <input type="checkbox" defaultChecked />
                  <span className="slider"></span>
                </label>
              </div>
            </div>
          </div>
        );

      case 'notifications':
        return (
          <div className="settings-content">
            <h2>Notifications</h2>
            <div className="settings-group">
              <div className="setting-item">
                <div className="setting-info">
                  <h3>Mentions</h3>
                  <p>Recevoir des notifications quand vous êtes mentionné</p>
                </div>
                <label className="toggle">
                  <input type="checkbox" defaultChecked />
                  <span className="slider"></span>
                </label>
              </div>
            </div>
            <div className="settings-group">
              <div className="setting-item">
                <div className="setting-info">
                  <h3>Messages privés</h3>
                  <p>Recevoir des notifications pour les nouveaux messages privés</p>
                </div>
                <label className="toggle">
                  <input type="checkbox" defaultChecked />
                  <span className="slider"></span>
                </label>
              </div>
            </div>
          </div>
        );

      case 'advanced':
        return (
          <div className="settings-content">
            <h2>Paramètres avancés</h2>
            <div className="settings-group">
              <h3>Zone de danger</h3>
              <div className="danger-zone">
                <button className="btn-danger" onClick={handleDeleteAccount}>Supprimer mon compte</button>
                <p>Cette action est irréversible. Toutes vos données seront supprimées.</p>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="settings-page">
      <div className="settings-header">
        <h1>Paramètres</h1>
        <p>Personnalisez votre expérience WeChat</p>
      </div>

      <div className="settings-layout">
        <div className="settings-sidebar">
          <nav className="settings-nav">
            {sections.map((section) => (
              <button
                key={section.id}
                className={`nav-item ${activeSection === section.id ? 'active' : ''}`}
                onClick={() => setActiveSection(section.id)}
              >
                <span className="nav-icon">{section.icon}</span>
                <span className="nav-label">{section.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="settings-main">
          {renderContent()}
        </div>
      </div>

      {/* Modal de confirmation de suppression */}
      <ConfirmModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={confirmDeleteAccount}
        title="Supprimer le compte"
        message={
          <div>
            <p><strong>Êtes-vous sûr de vouloir supprimer votre compte ?</strong></p>
            <p>Cette action est <strong>irréversible</strong>. Toutes vos données seront définitivement supprimées :</p>
            <ul style={{ textAlign: 'left', margin: '1rem 0' }}>
              <li>Votre profil et vos informations personnelles</li>
              <li>Tous vos messages et conversations</li>
              <li>Votre liste d'amis</li>
              <li>Vos serveurs et participations</li>
            </ul>
          </div>
        }
        confirmText="Supprimer définitivement"
        cancelText="Annuler"
        type="danger"
      />
    </div>
  );
};

export default SettingsPage;