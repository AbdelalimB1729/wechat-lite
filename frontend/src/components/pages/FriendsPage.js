// Page des amis et messages privés
import React, { useState } from 'react';
import { useFriendRequests } from '../../contexts/FriendRequestContext';
import AddFriendModal from '../ui/AddFriendModal';
import './FriendsPage.css';

const FriendsPage = () => {
  const { friendRequests, acceptFriendRequest, rejectFriendRequest } = useFriendRequests();
  const [activeTab, setActiveTab] = useState('online');
  const [showAddFriendModal, setShowAddFriendModal] = useState(false);

  const handleAddFriend = () => {
    setShowAddFriendModal(true);
  };

  const handleFriendRequestSent = (userId) => {
    console.log('Demande d\'ami envoyée à:', userId);
  };
  return (
    <div className="friends-page">
      <div className="friends-header">
        <h1>Amis</h1>
        <p>Gérez vos amis et messages privés</p>
      </div>

      <div className="friends-content">
        <div className="friends-tabs">
          <button 
            className={`tab-button ${activeTab === 'online' ? 'active' : ''}`}
            onClick={() => setActiveTab('online')}
          >
            En ligne
          </button>
          <button 
            className={`tab-button ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            Tous
          </button>
          <button 
            className={`tab-button ${activeTab === 'pending' ? 'active' : ''}`}
            onClick={() => setActiveTab('pending')}
          >
            En attente ({friendRequests.length})
          </button>
          <button 
            className={`tab-button ${activeTab === 'blocked' ? 'active' : ''}`}
            onClick={() => setActiveTab('blocked')}
          >
            Bloqués
          </button>
          <button className="tab-button add-friend" onClick={handleAddFriend}>
            Ajouter un ami
          </button>
        </div>

        <div className="friends-list">
          <div className="empty-state">
            <div className="empty-icon">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
                <path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2"/>
                <path d="M22 21v-2a4 4 0 00-3-3.87" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M16 3.13a4 4 0 010 7.75" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <h3>Aucun ami en ligne</h3>
            <p>Ajoutez des amis pour commencer à discuter !</p>
          </div>
        </div>
      </div>

      {/* Modal pour ajouter un ami */}
      <AddFriendModal
        isOpen={showAddFriendModal}
        onClose={() => setShowAddFriendModal(false)}
        onFriendRequestSent={handleFriendRequestSent}
      />
    </div>
  );
};

export default FriendsPage;