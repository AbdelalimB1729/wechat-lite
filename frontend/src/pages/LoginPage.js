// Page de connexion
import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import './AuthPages.css';

const LoginPage = () => {
  const { login, loading, error } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm({
    defaultValues: {
      login: '',
      password: '',
      rememberMe: false,
    },
  });

  // Rediriger si déjà connecté
  useEffect(() => {
    // Cette vérification est déjà gérée dans App.js, mais on peut la garder pour la sécurité
  }, []);

  const onSubmit = async (data) => {
    try {
      const result = await login({
        login: data.login.trim(),
        password: data.password,
      });

      if (result.success) {
        navigate('/app', { replace: true });
      }
    } catch (error) {
      console.error('Erreur lors de la connexion:', error);
    }
  };

  const handleDemoLogin = async () => {
    const demoCredentials = {
              login: 'demo@wechat.com',
      password: 'Demo123!',
    };

    await onSubmit(demoCredentials);
  };

  return (
    <div className="auth-page">
      <div className="auth-background">
        <div className="auth-pattern"></div>
      </div>

      <div className="auth-container">
        {/* Header avec logo et thème */}
        <div className="auth-header">
          <div className="auth-logo">
            <div className="logo-icon">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
                <path
                  d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419-.0189 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1568 2.4189Z"
                  fill="currentColor"
                />
              </svg>
            </div>
            <span className="logo-text">WeChat</span>
          </div>

          <div className="theme-toggle" onClick={toggleTheme}>
            {theme === 'dark' ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 6.343l-.707-.707m12.728 12.728l-.707-.707M6.343 17.657l-.707.707" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2"/>
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            )}
          </div>
        </div>

        {/* Formulaire de connexion */}
        <div className="auth-card">
          <div className="auth-card-header">
            <h1>Content de vous revoir !</h1>
            <p>Nous sommes ravis de vous revoir sur WeChat !</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="auth-form">
            {/* Champ Email/Nom d'utilisateur */}
            <div className="form-group">
              <label htmlFor="login">
                Email ou nom d'utilisateur <span className="required">*</span>
              </label>
              <input
                id="login"
                type="text"
                autoComplete="username"
                className={`form-input ${errors.login ? 'error' : ''}`}
                {...register('login', {
                  required: 'Email ou nom d\'utilisateur requis',
                  minLength: {
                    value: 3,
                    message: 'Minimum 3 caractères requis',
                  },
                })}
              />
              {errors.login && (
                <span className="error-message">{errors.login.message}</span>
              )}
            </div>

            {/* Champ Mot de passe */}
            <div className="form-group">
              <label htmlFor="password">
                Mot de passe <span className="required">*</span>
              </label>
              <div className="password-input-container">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={`form-input ${errors.password ? 'error' : ''}`}
                  {...register('password', {
                    required: 'Mot de passe requis',
                    minLength: {
                      value: 6,
                      message: 'Le mot de passe doit faire au moins 6 caractères',
                    },
                  })}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M1 1l22 22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  )}
                </button>
              </div>
              {errors.password && (
                <span className="error-message">{errors.password.message}</span>
              )}
            </div>

            {/* Lien mot de passe oublié */}
            <div className="form-links">
              <Link to="/forgot-password" className="forgot-password-link">
                Mot de passe oublié ?
              </Link>
            </div>

            {/* Message d'erreur global */}
            {error && (
              <div className="error-banner">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/>
                  <line x1="15" y1="9" x2="9" y2="15" stroke="currentColor" strokeWidth="2"/>
                  <line x1="9" y1="9" x2="15" y2="15" stroke="currentColor" strokeWidth="2"/>
                </svg>
                {error}
              </div>
            )}

            {/* Bouton de connexion */}
            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting || loading}
            >
              {isSubmitting || loading ? (
                <LoadingSpinner size="small" color="white" />
              ) : (
                'Se connecter'
              )}
            </button>

            {/* Bouton de démo */}
            <button
              type="button"
              className="btn-secondary"
              onClick={handleDemoLogin}
              disabled={isSubmitting || loading}
            >
              Essayer la démo
            </button>
          </form>

          {/* Lien vers l'inscription */}
          <div className="auth-footer">
            <span>Besoin d'un compte ? </span>
            <Link to="/register" className="auth-link">
              S'inscrire
            </Link>
          </div>
        </div>

        {/* Informations supplémentaires */}
        <div className="auth-info">
          <div className="info-card">
                    <h3>WeChat</h3>
        <p>
          Une application de chat moderne créée pour démontrer les 
              capacités modernes du développement web avec React et Node.js.
            </p>
            <ul>
              <li>✨ Chat en temps réel</li>
              <li>🖥 Gestion de serveurs</li>
              <li>👥 Système d'amis</li>
              <li>🔧 Interface intuitive</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;