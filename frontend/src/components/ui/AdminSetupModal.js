// Modal pour créer le premier administrateur
import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import api from '../../services/api';
import toast from 'react-hot-toast';

const AdminSetupModal = ({ isOpen, onClose, onAdminCreated }) => {
  const [formData, setFormData] = useState({
    username: 'admin',
    email: 'admin@wechat.local',
    password: 'admin123'
  });
  const [loading, setLoading] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);

  // Vérifier si l'application a besoin de configuration
  useEffect(() => {
    if (isOpen) {
      checkSetupStatus();
    }
  }, [isOpen]);

  const checkSetupStatus = async () => {
    try {
      const response = await api.get('/setup/status');
      setNeedsSetup(response.data.needsSetup);
      
      if (!response.data.needsSetup) {
        toast.info('Un administrateur existe déjà');
        onClose();
      }
    } catch (error) {
      console.error('Erreur lors de la vérification du statut:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.username.trim() || !formData.email.trim() || !formData.password.trim()) {
      toast.error('Tous les champs sont requis');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/setup/admin', formData);
      
      toast.success(response.data.message);
      
      if (response.data.warning) {
        toast.warning(response.data.warning, { duration: 6000 });
      }
      
      onClose();
      
      if (onAdminCreated) {
        onAdminCreated(response.data.admin);
      }
    } catch (error) {
      console.error('Erreur lors de la création de l\'administrateur:', error);
      
      if (error.response?.status === 409) {
        toast.error(error.response.data.error);
      } else {
        toast.error(error.response?.data?.error || 'Erreur lors de la création de l\'administrateur');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleClose = () => {
    if (!loading) {
      onClose();
    }
  };

  if (!needsSetup) {
    return null;
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Configuration Administrateur" size="medium">
      <div style={{ marginBottom: '1rem' }}>
        <div style={{
          padding: '1rem',
          backgroundColor: 'var(--accent-warning)',
          color: 'white',
          borderRadius: 'var(--radius-md)',
          marginBottom: '1rem'
        }}>
          <h4 style={{ margin: '0 0 0.5rem 0' }}>⚠️ Configuration Initiale Requise</h4>
          <p style={{ margin: 0, fontSize: '14px' }}>
            Aucun administrateur n'a été trouvé. Créez le premier compte administrateur pour configurer l'application.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="modal-form">
        <div className="modal-form-group">
          <label htmlFor="username">Nom d'utilisateur administrateur</label>
          <input
            id="username"
            name="username"
            type="text"
            value={formData.username}
            onChange={handleChange}
            placeholder="admin"
            disabled={loading}
            required
          />
        </div>

        <div className="modal-form-group">
          <label htmlFor="email">Email administrateur</label>
          <input
            id="email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="admin@wechat.local"
            disabled={loading}
            required
          />
        </div>

        <div className="modal-form-group">
          <label htmlFor="password">Mot de passe</label>
          <input
            id="password"
            name="password"
            type="password"
            value={formData.password}
            onChange={handleChange}
            placeholder="Mot de passe sécurisé"
            disabled={loading}
            required
          />
          <small style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
            Changez ce mot de passe après la première connexion !
          </small>
        </div>

        <div className="modal-form-actions">
          <button
            type="button"
            className="modal-btn modal-btn-secondary"
            onClick={handleClose}
            disabled={loading}
          >
            Annuler
          </button>
          <button
            type="submit"
            className="modal-btn modal-btn-primary"
            disabled={loading}
          >
            {loading ? 'Création...' : 'Créer l\'Administrateur'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AdminSetupModal;