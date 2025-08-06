// Tableau de bord d'administration pour WeChat
import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../../contexts/AuthContext';
import api from '../../services/api';
import LoadingSpinner from '../ui/LoadingSpinner';
import './AdminDashboard.css';

const AdminDashboard = () => {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');

  // Vérifier si l'utilisateur a les permissions admin
  const hasAdminAccess = user && ['admin', 'modo'].includes(user.role);

  useEffect(() => {
    if (hasAdminAccess) {
      loadDashboardStats();
    }
  }, [hasAdminAccess]);

  const loadDashboardStats = async () => {
    try {
      setLoading(true);
      const response = await api.get('/admin/dashboard');
      setStats(response.data);
      setError(null);
    } catch (err) {
      console.error('Erreur lors du chargement des statistiques admin:', err);
      setError('Erreur lors du chargement des statistiques');
    } finally {
      setLoading(false);
    }
  };

  if (!hasAdminAccess) {
    return (
      <div className="admin-access-denied">
        <div className="access-denied-content">
          <h2>🚫 Accès refusé</h2>
          <p>Vous n'avez pas les permissions nécessaires pour accéder à cette page.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="admin-dashboard">
        <div className="admin-loading">
          <LoadingSpinner />
          <p>Chargement des statistiques d'administration...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="admin-dashboard">
        <div className="admin-error">
          <h2>❌ Erreur</h2>
          <p>{error}</p>
          <button onClick={loadDashboardStats} className="retry-button">
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      <div className="admin-header">
        <h1>🛡️ Console d'Administration</h1>
        <p>Bienvenue, {user.username} - Gestion globale de WeChat</p>
      </div>

      <div className="admin-tabs">
        <button 
          className={`tab-button ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('dashboard')}
        >
          📊 Tableau de Bord
        </button>
        <button 
          className={`tab-button ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => setActiveTab('users')}
        >
          👥 Utilisateurs
        </button>
        <button 
          className={`tab-button ${activeTab === 'servers' ? 'active' : ''}`}
          onClick={() => setActiveTab('servers')}
        >
          🖥 Serveurs
        </button>
        <button 
          className={`tab-button ${activeTab === 'moderation' ? 'active' : ''}`}
          onClick={() => setActiveTab('moderation')}
        >
          🔨 Modération
        </button>
      </div>

      <div className="admin-content">
        {activeTab === 'dashboard' && (
          <DashboardTab stats={stats} onRefresh={loadDashboardStats} />
        )}
        {activeTab === 'users' && (
          <UsersTab />
        )}
        {activeTab === 'servers' && (
          <ServersTab />
        )}
        {activeTab === 'moderation' && (
          <ModerationTab />
        )}
      </div>
    </div>
  );
};

// Composant onglet Tableau de Bord
const DashboardTab = ({ stats, onRefresh }) => {
  if (!stats) return null;

  const { globalStats, weeklyStats, topServers } = stats;

  return (
    <div className="dashboard-tab">
      <div className="stats-header">
        <h2>📈 Statistiques Globales</h2>
        <button onClick={onRefresh} className="refresh-button">
          🔄 Actualiser
        </button>
      </div>

      {/* Statistiques principales */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon">👥</div>
          <div className="stat-content">
            <h3>Utilisateurs Totaux</h3>
            <div className="stat-number">{globalStats.totalUsers.toLocaleString()}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">🟢</div>
          <div className="stat-content">
            <h3>Utilisateurs En Ligne</h3>
            <div className="stat-number">{globalStats.onlineUsers.toLocaleString()}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">🖥</div>
          <div className="stat-content">
            <h3>Serveurs Totaux</h3>
            <div className="stat-number">{globalStats.totalServers.toLocaleString()}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">🌐</div>
          <div className="stat-content">
            <h3>Serveurs Publics</h3>
            <div className="stat-number">{globalStats.publicServers.toLocaleString()}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">💬</div>
          <div className="stat-content">
            <h3>Messages Totaux</h3>
            <div className="stat-number">{globalStats.totalMessages.toLocaleString()}</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">📊</div>
          <div className="stat-content">
            <h3>Messages (24h)</h3>
            <div className="stat-number">{globalStats.messagesLast24h.toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* Graphique des messages par jour */}
      <div className="chart-section">
        <h3>📈 Messages par Jour (7 derniers jours)</h3>
        <div className="simple-chart">
          {weeklyStats && weeklyStats.map((day, index) => (
            <div key={index} className="chart-bar">
              <div 
                className="bar" 
                style={{ 
                  height: `${Math.max(20, (day.count / Math.max(...weeklyStats.map(d => d.count))) * 100)}px` 
                }}
                title={`${day._id}: ${day.count} messages`}
              ></div>
              <div className="bar-label">{day._id.split('-').pop()}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Top serveurs */}
      <div className="top-servers">
        <h3>🏆 Top 5 Serveurs les Plus Actifs</h3>
        <div className="servers-list">
          {topServers && topServers.map((server, index) => (
            <div key={server._id} className="server-item">
              <div className="server-rank">#{index + 1}</div>
              <div className="server-info">
                <h4>{server.name}</h4>
                <p>{server.memberCount} membres • {server.totalMessages} messages</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// Composant onglet Utilisateurs
const UsersTab = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    role: '',
    status: ''
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 25,
    total: 0,
    pages: 0
  });

  useEffect(() => {
    loadUsers();
  }, [pagination.page, search, filters]);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: pagination.page,
        limit: pagination.limit,
        ...(search && { search }),
        ...(filters.role && { role: filters.role }),
        ...(filters.status && { status: filters.status })
      });

      const response = await api.get(`/admin/users?${params}`);
      setUsers(response.data.users);
      setPagination(prev => ({
        ...prev,
        ...response.data.pagination
      }));
    } catch (error) {
      console.error('Erreur lors du chargement des utilisateurs:', error);
    } finally {
      setLoading(false);
    }
  };

  const changeUserRole = async (userId, newRole) => {
    try {
      await api.put(`/admin/users/${userId}/role`, { 
        role: newRole,
        reason: `Changement de rôle via console d'administration`
      });
      
      // Recharger la liste
      loadUsers();
    } catch (error) {
      console.error('Erreur lors du changement de rôle:', error);
      alert('Erreur lors du changement de rôle');
    }
  };

  return (
    <div className="users-tab">
      <div className="users-header">
        <h2>👥 Gestion des Utilisateurs</h2>
        
        <div className="users-controls">
          <input
            type="text"
            placeholder="Rechercher un utilisateur..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="search-input"
          />
          
          <select
            value={filters.role}
            onChange={(e) => setFilters(prev => ({ ...prev, role: e.target.value }))}
            className="filter-select"
          >
            <option value="">Tous les rôles</option>
            <option value="user">Utilisateur</option>
            <option value="modo">Modérateur</option>
            <option value="admin">Administrateur</option>
          </select>
          
          <select
            value={filters.status}
            onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
            className="filter-select"
          >
            <option value="">Tous les statuts</option>
            <option value="online">En ligne</option>
            <option value="idle">Absent</option>
            <option value="dnd">Ne pas déranger</option>
            <option value="offline">Hors ligne</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : (
        <>
          <div className="users-table">
            <table>
              <thead>
                <tr>
                  <th>Utilisateur</th>
                  <th>Email</th>
                  <th>Rôle</th>
                  <th>Statut</th>
                  <th>Réputation</th>
                  <th>Serveurs</th>
                  <th>Inscription</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(user => (
                  <tr key={user._id}>
                    <td>
                      <div className="user-info">
                        <img 
                          src={user.avatar || '/default-avatar.png'} 
                          alt={user.username}
                          className="user-avatar"
                        />
                        <span>{user.username}</span>
                      </div>
                    </td>
                    <td>{user.email}</td>
                    <td>
                      <select
                        value={user.role}
                        onChange={(e) => changeUserRole(user._id, e.target.value)}
                        className={`role-select role-${user.role}`}
                      >
                        <option value="user">Utilisateur</option>
                        <option value="modo">Modérateur</option>
                        <option value="admin">Administrateur</option>
                      </select>
                    </td>
                    <td>
                      <span className={`status-badge status-${user.status}`}>
                        {user.status}
                      </span>
                    </td>
                    <td>{user.reputation || 0}</td>
                    <td>{user.servers?.length || 0}</td>
                    <td>{new Date(user.createdAt).toLocaleDateString('fr-FR')}</td>
                    <td>
                      <div className="user-actions">
                        <button className="action-button view">👁️</button>
                        <button className="action-button suspend">⏸️</button>
                        <button className="action-button ban">🚫</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="pagination">
            <button 
              onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
              disabled={pagination.page <= 1}
            >
              ← Précédent
            </button>
            
            <span>
              Page {pagination.page} sur {pagination.pages} 
              ({pagination.total} utilisateurs)
            </span>
            
            <button 
              onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
              disabled={pagination.page >= pagination.pages}
            >
              Suivant →
            </button>
          </div>
        </>
      )}
    </div>
  );
};

// Composants simplifiés pour les autres onglets
const ServersTab = () => (
  <div className="servers-tab">
    <h2>🖥 Gestion des Serveurs</h2>
    <p>Interface de gestion des serveurs en cours de développement...</p>
  </div>
);

const ModerationTab = () => (
  <div className="moderation-tab">
    <h2>🔨 Outils de Modération</h2>
    <p>Outils de modération globale en cours de développement...</p>
  </div>
);

export default AdminDashboard;