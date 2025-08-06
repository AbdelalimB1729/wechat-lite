// Modal pour créer un serveur
import React, { useState } from 'react';
import Modal from './Modal';
import { serverAPI } from '../../services/api';
import toast from 'react-hot-toast';

const ServerCreateModal = ({ isOpen, onClose, onServerCreated }) => {
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    isPublic: true
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name.trim()) {
      toast.error('Le nom du serveur est requis');
      return;
    }

    setLoading(true);
    try {
      const response = await serverAPI.createServer({
        name: formData.name.trim(),
        description: formData.description.trim(),
        isPublic: formData.isPublic
      });

      toast.success(`Serveur "${formData.name}" créé avec succès !`);
      setFormData({ name: '', description: '', isPublic: true });
      onClose();
      
      if (onServerCreated) {
        onServerCreated(response.data);
      }
    } catch (error) {
      console.error('Erreur lors de la création du serveur:', error);
      toast.error(error.response?.data?.message || 'Erreur lors de la création du serveur');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleClose = () => {
    if (!loading) {
      setFormData({ name: '', description: '', isPublic: true });
      onClose();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Créer un serveur" size="medium">
      <form onSubmit={handleSubmit} className="modal-form">
        <div className="modal-form-group">
          <label htmlFor="serverName">Nom du serveur *</label>
          <input
            id="serverName"
            name="name"
            type="text"
            value={formData.name}
            onChange={handleChange}
            placeholder="Mon super serveur"
            maxLength={50}
            disabled={loading}
            required
          />
        </div>

        <div className="modal-form-group">
          <label htmlFor="serverDescription">Description (optionnelle)</label>
          <textarea
            id="serverDescription"
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Décrivez votre serveur..."
            maxLength={200}
            disabled={loading}
          />
        </div>

        <div className="modal-form-group">
          <label>
            <input
              type="checkbox"
              name="isPublic"
              checked={formData.isPublic}
              onChange={handleChange}
              disabled={loading}
            />
            <span style={{ marginLeft: '8px' }}>Serveur public (visible dans les découvertes)</span>
          </label>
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
            disabled={loading || !formData.name.trim()}
          >
            {loading ? 'Création...' : 'Créer le serveur'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ServerCreateModal;