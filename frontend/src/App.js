// Composant principal de l'application WeChat
import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuth } from './contexts/AuthContext';
import { useTheme } from './contexts/ThemeContext';
import { FriendRequestProvider } from './contexts/FriendRequestContext';

// Import des pages
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import LoadingSpinner from './components/ui/LoadingSpinner';

// Import des styles de composants
import './App.css';

const App = () => {
  const { user, loading } = useAuth();
  const { theme } = useTheme();

  // Appliquer le thème sur le document
  React.useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Afficher un spinner pendant le chargement initial
  if (loading) {
    return (
      <div className="app-loading">
        <LoadingSpinner size="large" />
        <p className="loading-text">Chargement de WeChat...</p>
      </div>
    );
  }

  return (
    <div className="app" data-theme={theme}>
      {/* Configuration des toasts */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: 'var(--bg-floating)',
            color: 'var(--text-normal)',
            border: '1px solid var(--border-light)',
            borderRadius: 'var(--radius-md)',
            fontSize: '14px',
            boxShadow: 'var(--shadow-lg)',
          },
          success: {
            iconTheme: {
              primary: 'var(--accent-positive)',
              secondary: 'white',
            },
          },
          error: {
            iconTheme: {
              primary: 'var(--accent-danger)',
              secondary: 'white',
            },
          },
          loading: {
            iconTheme: {
              primary: 'var(--accent-primary)',
              secondary: 'white',
            },
          },
        }}
      />

      {/* Routes principales */}
      <Routes>
        {/* Routes publiques (non authentifiées) */}
        {!user ? (
          <>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </>
        ) : (
          <>
            {/* Routes privées (authentifiées) */}
            <Route path="/app/*" element={<DashboardPage />} />
            <Route path="/" element={<Navigate to="/app" replace />} />
            <Route path="/login" element={<Navigate to="/app" replace />} />
            <Route path="/register" element={<Navigate to="/app" replace />} />
            <Route path="*" element={<Navigate to="/app" replace />} />
          </>
        )}
      </Routes>
    </div>
  );
};

export default App;