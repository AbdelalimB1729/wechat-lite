// Page de profil utilisateur
import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import './ProfilePage.css';

const ProfilePage = () => {
  const { user } = useAuth();

  const handleChangeAvatar = () => {
    toast.error('Fonctionnalité de changement d\'avatar à implémenter');
  };

  const handleEditProfile = () => {
    toast.error('Fonctionnalité de modification du profil à implémenter');
  };

  const handleChangePassword = () => {
    toast.error('Fonctionnalité de changement de mot de passe à implémenter');
  };

  return (
    <div className="profile-page">
      <div className="profile-header">
        <h1>Mon profil</h1>
        <p>Gérez vos informations personnelles</p>
      </div>

      <div className="profile-content">
        <div className="profile-card">
          <div className="profile-avatar-section">
            <div className="profile-avatar">
              {user?.avatar ? (
                <img src={user.avatar} alt={user.username} />
              ) : (
                <div className="avatar-fallback">
                  {user?.username?.charAt(0)?.toUpperCase()}
                </div>
              )}
            </div>
            <button className="change-avatar-btn" onClick={handleChangeAvatar}>Changer l'avatar</button>
          </div>

          <div className="profile-info">
            <div className="info-group">
              <label>Nom d'utilisateur</label>
              <div className="info-value">{user?.username}</div>
            </div>

            <div className="info-group">
              <label>Email</label>
              <div className="info-value">{user?.email}</div>
            </div>

            <div className="info-group">
              <label>Réputation</label>
              <div className="info-value">{user?.reputation || 0} points</div>
            </div>

            <div className="info-group">
              <label>Membre depuis</label>
              <div className="info-value">
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString('fr-FR') : 'N/A'}
              </div>
            </div>
          </div>

          <div className="profile-actions">
            <button className="btn-primary" onClick={handleEditProfile}>Modifier le profil</button>
            <button className="btn-secondary" onClick={handleChangePassword}>Changer le mot de passe</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;