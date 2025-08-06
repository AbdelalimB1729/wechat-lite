// Modal pour ajouter des amis avec liste d'utilisateurs
import React, { useState, useEffect } from 'react';
import Modal from './Modal';
import { userAPI } from '../../services/api';
import { useFriendRequests } from '../../contexts/FriendRequestContext';
import toast from 'react-hot-toast';
import './AddFriendModal.css';

const AddFriendModal = ({ isOpen, onClose, onFriendRequestSent }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sendingRequests, setSendingRequests] = useState(new Set());
  const { sendFriendRequest } = useFriendRequests();

  // Charger la liste des utilisateurs
  useEffect(() => {
    if (isOpen) {
      loadUsers();
    }
  }, [isOpen]);

  // Filtrer les utilisateurs selon la recherche
  useEffect(() => {
    if (searchTerm.trim()) {
      const filtered = users.filter(user => 
        user.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredUsers(filtered);
    } else {
      setFilteredUsers(users);
    }
  }, [searchTerm, users]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const response = await userAPI.searchUsers({ limit: 50 });
      setUsers(response.data.users || []);
    } catch (error) {
      console.error('Erreur lors du chargement des utilisateurs:', error);
      toast.error('Erreur lors du chargement des utilisateurs');
    } finally {
      setLoading(false);
    }
  };

  const handleSendFriendRequest = async (userId, username) => {
    if (sendingRequests.has(userId)) return;

    setSendingRequests(prev => new Set([...prev, userId]));
    
    try {
      const success = await sendFriendRequest(userId, '');
      
      if (success && onFriendRequestSent) {
        onFriendRequestSent(userId);
      }
    } finally {
      setSendingRequests(prev => {
        const newSet = new Set(prev);
        newSet.delete(userId);
        return newSet;
      });
    }
  };

  const handleClose = () => {
    setSearchTerm('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Ajouter un ami" size="medium">
      <div className="add-friend-content">
        {/* Barre de recherche */}
        <div className="search-section">
          <div className="search-input-group">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="search-icon">
              <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2"/>
              <path d="M21 21l-4.35-4.35" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <input
              type="text"
              placeholder="Rechercher par nom d'utilisateur ou email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>
        </div>

        {/* Liste des utilisateurs */}
        <div className="users-section">
          {loading ? (
            <div className="loading-state">
              <div className="loading-spinner"></div>
              <p>Chargement des utilisateurs...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="empty-state">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" className="empty-icon">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <h3>Aucun utilisateur trouvé</h3>
              <p>{searchTerm ? 'Essayez avec d\'autres termes de recherche' : 'Aucun utilisateur disponible'}</p>
            </div>
          ) : (
            <div className="users-list">
              {filteredUsers.map(user => (
                <div key={user._id} className="user-item">
                  <div className="user-avatar">
                    {user.avatar ? (
                      <img src={user.avatar} alt={user.username} />
                    ) : (
                      <div className="avatar-fallback">
                        {user.username.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  
                  <div className="user-info">
                    <div className="user-name">{user.username}</div>
                    <div className="user-email">{user.email}</div>
                    {user.reputation && (
                      <div className="user-reputation">
                        {user.reputation} points de réputation
                      </div>
                    )}
                  </div>

                  <div className="user-actions">
                    <button
                      className="send-request-btn"
                      onClick={() => handleSendFriendRequest(user._id, user.username)}
                      disabled={sendingRequests.has(user._id)}
                    >
                      {sendingRequests.has(user._id) ? (
                        <>
                          <div className="btn-spinner"></div>
                          Envoi...
                        </>
                      ) : (
                        <>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
                            <line x1="19" y1="8" x2="19" y2="14" stroke="currentColor" strokeWidth="2"/>
                            <line x1="22" y1="11" x2="16" y2="11" stroke="currentColor" strokeWidth="2"/>
                          </svg>
                          Ajouter
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default AddFriendModal;