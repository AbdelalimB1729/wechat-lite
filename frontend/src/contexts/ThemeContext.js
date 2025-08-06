// Context pour la gestion du thème (clair/sombre)
import React, { createContext, useContext, useState, useEffect } from 'react';

// Création du contexte
const ThemeContext = createContext();

// Thèmes disponibles
export const THEMES = {
  DARK: 'dark',
  LIGHT: 'light',
};

// Provider du contexte de thème
export const ThemeProvider = ({ children }) => {
  // État du thème (par défaut sombre comme WeChat)
  const [theme, setTheme] = useState(THEMES.DARK);

  // Clé pour le localStorage
  const THEME_STORAGE_KEY = 'wechat-theme';

  // Charger le thème depuis le localStorage au démarrage
  useEffect(() => {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    
    if (savedTheme && Object.values(THEMES).includes(savedTheme)) {
      setTheme(savedTheme);
    } else {
      // Détecter la préférence du système si aucun thème sauvegardé
      const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      setTheme(systemPrefersDark ? THEMES.DARK : THEMES.LIGHT);
    }
  }, []);

  // Sauvegarder le thème dans le localStorage quand il change
  useEffect(() => {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  // Fonction pour changer le thème
  const toggleTheme = () => {
    setTheme(prevTheme => prevTheme === THEMES.DARK ? THEMES.LIGHT : THEMES.DARK);
  };

  // Fonction pour définir un thème spécifique
  const setSpecificTheme = (newTheme) => {
    if (Object.values(THEMES).includes(newTheme)) {
      setTheme(newTheme);
    } else {
      console.warn(`Thème invalide: ${newTheme}. Thèmes disponibles:`, THEMES);
    }
  };

  // Fonction pour obtenir les informations du thème actuel
  const getThemeInfo = () => {
    return {
      current: theme,
      isDark: theme === THEMES.DARK,
      isLight: theme === THEMES.LIGHT,
      available: THEMES,
    };
  };

  // Écouter les changements de préférence système
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleSystemThemeChange = (e) => {
      // Ne changer automatiquement que si l'utilisateur n'a pas de préférence sauvegardée
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      
      if (!savedTheme) {
        setTheme(e.matches ? THEMES.DARK : THEMES.LIGHT);
      }
    };

    // Ajouter l'écouteur
    mediaQuery.addEventListener('change', handleSystemThemeChange);

    // Nettoyer l'écouteur
    return () => {
      mediaQuery.removeEventListener('change', handleSystemThemeChange);
    };
  }, []);

  // Valeurs du contexte
  const contextValue = {
    theme,
    toggleTheme,
    setTheme: setSpecificTheme,
    getThemeInfo,
    ...getThemeInfo(),
  };

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};

// Hook personnalisé pour utiliser le contexte de thème
export const useTheme = () => {
  const context = useContext(ThemeContext);
  
  if (!context) {
    throw new Error('useTheme doit être utilisé dans un ThemeProvider');
  }
  
  return context;
};

export default ThemeContext;