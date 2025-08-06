// Modal pour rejoindre un serveur
import React, { useState } from 'react';
import Modal from './Modal';
import { serverAPI } from '../../services/api';
import toast from 'react-hot-toast';

const ServerJoinModal = ({ isOpen, onClose, onServerJoined }) => {
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!inviteCode.trim()) {
      toast.error('Le code d\'invitation est requis');
      return;
    }

    setLoading(true);
    try {
      const response = await serverAPI.joinServer(inviteCode.trim());
      
      toast.success(`Vous avez rejoint le serveur avec succès !`);
      setInviteCode('');
      onClose();
      
      if (onServerJoined) {
        onServerJoined(response.data);
      }
    } catch (error) {
      console.error('Erreur lors de la tentative de rejoindre le serveur:', error);
      if (error.response?.status === 404) {
        toast.error('Code d\'invitation invalide');
      } else if (error.response?.status === 409) {
        toast.error('Vous êtes déjà membre de ce serveur');
      } else {
        toast.error(error.response?.data?.message || 'Erreur lors de la tentative de rejoindre le serveur');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      setInviteCode('');
      onClose();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Rejoindre un serveur" size="small">
      <form onSubmit={handleSubmit} className="modal-form">
        <div className="modal-form-group">
          <label htmlFor="inviteCode">Code d'invitation</label>
          <input
            id="inviteCode"
            type="text"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            placeholder="abc123 ou https://wechat.app/invite/abc123"
            disabled={loading}
            required
          />
          <small style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
            Collez le lien d'invitation ou juste le code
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
            disabled={loading || !inviteCode.trim()}
          >
            {loading ? 'Connexion...' : 'Rejoindre'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default ServerJoinModal;