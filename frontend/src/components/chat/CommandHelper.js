// Composant d'aide pour les commandes slash
import React, { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../../contexts/AuthContext';
import './CommandHelper.css';

const CommandHelper = ({ 
  isVisible, 
  onClose, 
  onSelectCommand, 
  currentInput = '',
  serverPermissions = {}
}) => {
  const { user } = useContext(AuthContext);
  const [filteredCommands, setFilteredCommands] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Définition des commandes disponibles
  const allCommands = [
    // Commandes générales
    {
      name: 'help',
      description: 'Affiche la liste des commandes disponibles',
      usage: '/help',
      category: 'general',
      permission: null
    },
    {
      name: 'me',
      description: 'Envoie un message en troisième personne',
      usage: '/me <action>',
      example: '/me danse',
      category: 'general',
      permission: null
    },
    {
      name: 'shrug',
      description: 'Affiche un shrug ¯\\_(ツ)_/¯',
      usage: '/shrug',
      category: 'fun',
      permission: null
    },
    {
      name: 'flip',
      description: 'Lance une pièce',
      usage: '/flip',
      category: 'fun',
      permission: null
    },
    {
      name: 'roll',
      description: 'Lance un dé',
      usage: '/roll [nombre]',
      example: '/roll 20',
      category: 'fun',
      permission: null
    },
    {
      name: '8ball',
      description: 'Pose une question à la boule magique',
      usage: '/8ball <question>',
      example: '/8ball Vais-je réussir ?',
      category: 'fun',
      permission: null
    },
    {
      name: 'gif',
      description: 'Recherche et affiche un GIF',
      usage: '/gif <recherche>',
      example: '/gif chat mignon',
      category: 'fun',
      permission: null
    },
    {
      name: 'quote',
      description: 'Affiche une citation aléatoire',
      usage: '/quote [utilisateur]',
      category: 'fun',
      permission: null
    },

    // Commandes de modération
    {
      name: 'kick',
      description: 'Expulse un utilisateur du serveur',
      usage: '/kick <@utilisateur> [raison]',
      example: '/kick @John Spam',
      category: 'moderation',
      permission: 'KICK_MEMBERS'
    },
    {
      name: 'ban',
      description: 'Bannit un utilisateur du serveur',
      usage: '/ban <@utilisateur> [raison]',
      example: '/ban @John Comportement toxique',
      category: 'moderation',
      permission: 'BAN_MEMBERS'
    },
    {
      name: 'unban',
      description: 'Débannit un utilisateur',
      usage: '/unban <@utilisateur>',
      example: '/unban @John',
      category: 'moderation',
      permission: 'BAN_MEMBERS'
    },
    {
      name: 'mute',
      description: 'Réduit un utilisateur au silence',
      usage: '/mute <@utilisateur> [durée]',
      example: '/mute @John 10m',
      category: 'moderation',
      permission: 'MUTE_MEMBERS'
    },
    {
      name: 'unmute',
      description: 'Retire le silence d\'un utilisateur',
      usage: '/unmute <@utilisateur>',
      example: '/unmute @John',
      category: 'moderation',
      permission: 'MUTE_MEMBERS'
    },
    {
      name: 'clear',
      description: 'Supprime des messages récents',
      usage: '/clear [nombre]',
      example: '/clear 10',
      category: 'moderation',
      permission: 'MANAGE_MESSAGES'
    },
    {
      name: 'warn',
      description: 'Avertit un utilisateur',
      usage: '/warn <@utilisateur> <raison>',
      example: '/warn @John Ne respecte pas les règles',
      category: 'moderation',
      permission: 'KICK_MEMBERS'
    },

    // Commandes d'administration
    {
      name: 'announce',
      description: 'Fait une annonce importante',
      usage: '/announce <message>',
      example: '/announce Maintenance prévue ce soir',
      category: 'admin',
      permission: 'MANAGE_GUILD'
    },
    {
      name: 'lock',
      description: 'Verrouille le salon actuel',
      usage: '/lock',
      category: 'admin',
      permission: 'MANAGE_CHANNELS'
    },
    {
      name: 'unlock',
      description: 'Déverrouille le salon actuel',
      usage: '/unlock',
      category: 'admin',
      permission: 'MANAGE_CHANNELS'
    },
    {
      name: 'slowmode',
      description: 'Active le mode lent sur le salon',
      usage: '/slowmode <secondes>',
      example: '/slowmode 30',
      category: 'admin',
      permission: 'MANAGE_CHANNELS'
    }
  ];

  // Filtrer les commandes basées sur les permissions et la recherche
  useEffect(() => {
    let filtered = allCommands.filter(command => {
      // Vérifier les permissions
      if (command.permission && !serverPermissions[command.permission]) {
        return false;
      }

      // Filtrer par la recherche
      if (currentInput.startsWith('/')) {
        const searchTerm = currentInput.slice(1).toLowerCase();
        return command.name.toLowerCase().startsWith(searchTerm);
      }

      return true;
    });

    // Grouper par catégorie
    const categories = {
      general: filtered.filter(cmd => cmd.category === 'general'),
      fun: filtered.filter(cmd => cmd.category === 'fun'),
      moderation: filtered.filter(cmd => cmd.category === 'moderation'),
      admin: filtered.filter(cmd => cmd.category === 'admin')
    };

    // Aplatir tout en gardant l'ordre des catégories
    filtered = [
      ...categories.general,
      ...categories.fun,
      ...categories.moderation,
      ...categories.admin
    ];

    setFilteredCommands(filtered);
    setSelectedIndex(0);
  }, [currentInput, serverPermissions]);

  // Gestion du clavier
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!isVisible) return;

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => Math.max(0, prev - 1));
          break;
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => Math.min(filteredCommands.length - 1, prev + 1));
          break;
        case 'Enter':
          e.preventDefault();
          if (filteredCommands[selectedIndex]) {
            onSelectCommand(filteredCommands[selectedIndex]);
          }
          break;
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isVisible, filteredCommands, selectedIndex, onSelectCommand, onClose]);

  if (!isVisible) return null;

  const getCategoryIcon = (category) => {
    switch (category) {
      case 'general': return '🔧';
      case 'fun': return '🎉';
      case 'moderation': return '🔨';
      case 'admin': return '🛡️';
      default: return '📄';
    }
  };

  const getCategoryName = (category) => {
    switch (category) {
      case 'general': return 'Générales';
      case 'fun': return 'Amusement';
      case 'moderation': return 'Modération';
      case 'admin': return 'Administration';
      default: return 'Autres';
    }
  };

  return (
    <div className="command-helper">
      <div className="command-helper-header">
        <h3>💬 Commandes Disponibles</h3>
        <button onClick={onClose} className="close-button">✕</button>
      </div>

      <div className="command-helper-content">
        {filteredCommands.length === 0 ? (
          <div className="no-commands">
            <p>Aucune commande trouvée</p>
            {currentInput.startsWith('/') && (
              <p className="suggestion">
                Essayez de taper le début d'une commande comme <code>/help</code>
              </p>
            )}
          </div>
        ) : (
          <div className="commands-list">
            {filteredCommands.map((command, index) => (
              <div
                key={command.name}
                className={`command-item ${index === selectedIndex ? 'selected' : ''}`}
                onClick={() => onSelectCommand(command)}
              >
                <div className="command-header">
                  <div className="command-name">
                    <span className="category-icon">
                      {getCategoryIcon(command.category)}
                    </span>
                    <span className="name">/{command.name}</span>
                    {command.permission && (
                      <span className="permission-badge">
                        {command.category === 'admin' ? '🛡️' : '🔨'}
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="command-description">
                  {command.description}
                </div>
                
                <div className="command-usage">
                  <code>{command.usage}</code>
                  {command.example && (
                    <div className="command-example">
                      <span>Exemple: </span>
                      <code>{command.example}</code>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="command-helper-footer">
        <div className="navigation-help">
          <span>↑↓ Navigation</span>
          <span>↵ Sélectionner</span>
          <span>Esc Fermer</span>
        </div>
      </div>
    </div>
  );
};

// Composant pour l'autocomplétion inline des commandes
export const CommandSuggestion = ({ 
  input, 
  onSuggestionSelect,
  serverPermissions = {}
}) => {
  const [suggestion, setSuggestion] = useState(null);

  useEffect(() => {
    if (!input.startsWith('/') || input.length < 2) {
      setSuggestion(null);
      return;
    }

    const searchTerm = input.slice(1).toLowerCase();
    
    // Commandes simples pour l'autocomplétion
    const quickCommands = [
      'help', 'me', 'shrug', 'flip', 'roll', '8ball', 'gif', 'quote',
      ...(serverPermissions.KICK_MEMBERS ? ['kick', 'warn', 'clear'] : []),
      ...(serverPermissions.BAN_MEMBERS ? ['ban', 'unban'] : []),
      ...(serverPermissions.MUTE_MEMBERS ? ['mute', 'unmute'] : []),
      ...(serverPermissions.MANAGE_GUILD ? ['announce'] : []),
      ...(serverPermissions.MANAGE_CHANNELS ? ['lock', 'unlock', 'slowmode'] : [])
    ];

    const match = quickCommands.find(cmd => 
      cmd.toLowerCase().startsWith(searchTerm) && cmd !== searchTerm
    );

    setSuggestion(match);
  }, [input, serverPermissions]);

  if (!suggestion) return null;

  const suggestionText = `/${suggestion}`;
  const currentText = input;

  return (
    <div className="command-suggestion">
      <span className="current-text">{currentText}</span>
      <span 
        className="suggestion-text"
        onClick={() => onSuggestionSelect(suggestionText)}
      >
        {suggestionText.slice(currentText.length)}
      </span>
      <span className="suggestion-hint">Tab pour compléter</span>
    </div>
  );
};

export default CommandHelper;