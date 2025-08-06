// Composant pour afficher les notifications de demandes d'amis
import React from 'react';
import { useFriendRequests } from '../../contexts/FriendRequestContext';
import './FriendRequestNotifications.css';

const FriendRequestNotifications = () => {
  const { friendRequests, acceptFriendRequest, rejectFriendRequest } = useFriendRequests();

  if (!friendRequests || friendRequests.length === 0) {
    return null;
  }

  return (
    <div className="friend-request-notifications">
      <div className="notification-header">
        <h4>Demandes d'amis ({friendRequests.length})</h4>
      </div>
      
      <div className="notification-list">
        {friendRequests.map((request) => (
          <div key={request._id || request.from._id} className="friend-request-item">
            <div className="request-user-info">
              <img 
                src={request.from.avatar || '/default-avatar.png'} 
                alt={request.from.username}
                className="request-avatar"
                onError={(e) => {
                  e.target.src = '/default-avatar.png';
                }}
              />
              <div className="request-details">
                <span className="request-username">{request.from.username}</span>
                {request.message && (
                  <p className="request-message">"{request.message}"</p>
                )}
                <span className="request-time">
                  {new Date(request.createdAt).toLocaleDateString('fr-FR', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </span>
              </div>
            </div>
            
            <div className="request-actions">
              <button
                className="request-btn request-btn-accept"
                onClick={() => acceptFriendRequest(request.from._id)}
                title="Accepter"
              >
                ✓
              </button>
              <button
                className="request-btn request-btn-reject"
                onClick={() => rejectFriendRequest(request.from._id)}
                title="Refuser"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default FriendRequestNotifications;