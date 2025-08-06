# 💬 WeChat - Application de Chat Temps Réel

Une application de chat moderne inspirée de WeChat, développée avec la stack MERN (MongoDB, Express, React, Node.js) et Socket.IO pour la communication temps réel.

![Version](https://img.shields.io/badge/Version-1.0.0-blue)
![Node](https://img.shields.io/badge/Node-%3E%3D16.0.0-green)
![MongoDB](https://img.shields.io/badge/MongoDB-Local-green)
![License](https://img.shields.io/badge/License-MIT-green)

## ✨ Fonctionnalités

### 👤 Système Utilisateurs
- ✅ Inscription/Connexion avec authentification JWT
- ✅ Profils utilisateurs personnalisables avec avatars
- ✅ Système d'amis (demandes/acceptation/blocage)
- ✅ Statuts en ligne/hors ligne/absent/ne pas déranger
- ✅ Gestion des préférences utilisateur

### 🖥 Gestion des Serveurs
- ✅ Création de serveurs (publics/privés)
- ✅ Salons textuels organisés en catégories
- ✅ Permissions par rôles (Owner/Admin/Modo/Membre)
- ✅ Invitations via liens uniques
- ✅ Salons éphémères (disparaissent après inactivité)

### 💬 Système de Messagerie
- ✅ Messages temps réel avec Socket.IO
- ✅ Édition/suppression de messages
- ✅ @mentions et notifications
- ✅ Réactions aux messages (emojis)
- ✅ Messages privés (DM)
- ✅ Threads de réponses
- ✅ Messages épinglés
- ✅ Recherche de messages

### 🎨 Interface Utilisateur
- ✅ Design moderne inspiré de WeChat
- ✅ Thème clair et sombre
- ✅ Interface responsive (mobile/desktop)
- ✅ Animations fluides
- ✅ Accessibilité améliorée

### 📁 Gestion des Fichiers
- ✅ Upload d'avatars utilisateur
- ✅ Upload d'icônes de serveur
- ✅ Attachments de messages
- ✅ Stockage local des fichiers

## 🛠 Technologies Utilisées

### Backend
- **Node.js** - Environnement d'exécution JavaScript
- **Express.js** - Framework web minimaliste
- **MongoDB** - Base de données NoSQL
- **Mongoose** - ODM pour MongoDB
- **Socket.IO** - Communication temps réel
- **JWT** - Authentification par tokens
- **Multer** - Upload de fichiers
- **Bcrypt** - Hachage des mots de passe

### Frontend
- **React 18** - Bibliothèque d'interface utilisateur
- **React Router** - Navigation côté client
- **React Hook Form** - Gestion des formulaires
- **React Query** - Gestion des états serveur
- **Socket.IO Client** - Communication temps réel
- **Axios** - Client HTTP
- **Zustand** - Gestion d'état global
- **CSS Variables** - Système de thèmes

## 🚀 Installation et Démarrage

### Prérequis
- Node.js (version 16 ou supérieure)
- MongoDB (installation locale)
- npm ou yarn

### 1. Cloner le Projet
```bash
git clone <votre-repo>
cd WeChat
```

### 2. Installation des Dépendances

#### Backend
```bash
cd backend
npm install
```

#### Frontend
```bash
cd frontend
npm install
```

### 3. Configuration MongoDB

Assurez-vous que MongoDB est installé et démarré :

**Windows :**
```bash
# Démarrer MongoDB
mongod
```

**macOS (avec Homebrew) :**
```bash
brew services start mongodb-community
```

**Linux :**
```bash
sudo systemctl start mongod
```

### 4. Configuration Environnement

Créer un fichier `.env` dans le dossier `backend` :

```env
# Serveur
PORT=5000
NODE_ENV=development

# Base de données MongoDB locale
MONGODB_URI=mongodb://localhost:27017/wechat

# JWT Configuration
JWT_SECRET=wechat_jwt_secret_development_only_change_in_production
JWT_REFRESH_SECRET=wechat_refresh_secret_development_only_change_in_production
JWT_EXPIRE=15m
JWT_REFRESH_EXPIRE=7d

# Upload Configuration
UPLOAD_PATH=./uploads
MAX_FILE_SIZE=52428800
ALLOWED_FILE_TYPES=image/jpeg,image/png,image/gif,image/webp

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# CORS Configuration
CORS_ORIGIN=http://localhost:3000

# Logs
LOG_LEVEL=info
```

### 5. Démarrage des Services

#### Terminal 1 - Backend
```bash
cd backend
npm run dev
```

#### Terminal 2 - Frontend
```bash
cd frontend
npm start
```

### 6. Accès à l'Application

- **Frontend** : http://localhost:3000
- **Backend API** : http://localhost:5000/api
- **Documentation API** : http://localhost:5000/api

## 📚 Structure du Projet

```
WeChat/
├── backend/                 # Serveur Express + Socket.IO
│   ├── config/             # Configuration (DB, etc.)
│   ├── middleware/         # Middlewares Express
│   ├── models/            # Modèles MongoDB/Mongoose
│   ├── routes/            # Routes API
│   ├── socket/            # Gestionnaires Socket.IO
│   ├── uploads/           # Fichiers uploadés
│   ├── server.js          # Point d'entrée principal
│   └── package.json       # Dépendances backend
│
├── frontend/               # Application React
│   ├── public/            # Fichiers statiques
│   ├── src/
│   │   ├── components/    # Composants React
│   │   │   ├── layout/    # Composants de layout
│   │   │   ├── pages/     # Pages principales
│   │   │   └── ui/        # Composants UI réutilisables
│   │   ├── contexts/      # Contextes React (Auth, Socket, Theme)
│   │   ├── services/      # Services API
│   │   ├── App.js         # Composant principal
│   │   └── index.js       # Point d'entrée React
│   └── package.json       # Dépendances frontend
│
└── README.md              # Documentation
```

## 🔧 Scripts Disponibles

### Backend
```bash
npm start          # Démarrage production
npm run dev        # Démarrage développement (nodemon)
npm test           # Tests (à implémenter)
```

### Frontend
```bash
npm start          # Serveur de développement
npm run build      # Build de production
npm test           # Tests React
npm run eject      # Éjection Create React App
```

## 📖 API Documentation

### Endpoints Principaux

#### Authentification (`/api/auth`)
- `POST /register` - Inscription
- `POST /login` - Connexion
- `POST /refresh` - Renouveler le token
- `POST /logout` - Déconnexion
- `GET /me` - Profil utilisateur connecté

#### Utilisateurs (`/api/users`)
- `GET /` - Rechercher des utilisateurs
- `GET /:id` - Profil utilisateur
- `PUT /:id` - Mettre à jour le profil
- `POST /:id/friend-request` - Demande d'ami
- `GET /me/friends` - Liste des amis

#### Serveurs (`/api/servers`)
- `GET /` - Serveurs de l'utilisateur
- `POST /` - Créer un serveur
- `GET /:id` - Détails d'un serveur
- `POST /:id/join` - Rejoindre un serveur
- `POST /:id/channels` - Créer un salon

#### Messages (`/api/messages`)
- `GET /` - Messages d'un salon
- `POST /` - Envoyer un message
- `PUT /:id` - Éditer un message
- `DELETE /:id` - Supprimer un message
- `POST /:id/reactions` - Réactions

#### Upload (`/api/upload`)
- `POST /avatar` - Upload avatar
- `POST /attachments` - Upload fichiers
- `POST /server-icon` - Upload icône serveur

### WebSocket Events (Socket.IO)

#### Messagerie
- `send_message` - Envoyer un message
- `new_message` - Nouveau message reçu
- `edit_message` - Éditer un message
- `delete_message` - Supprimer un message

#### Statut et Présence
- `change_status` - Changer le statut
- `typing_start` - Commencer à taper
- `typing_stop` - Arrêter de taper
- `friend_status_change` - Changement statut ami

## 🔒 Sécurité

- **Authentification JWT** avec refresh tokens
- **Rate limiting** sur les endpoints sensibles
- **Validation** des données d'entrée
- **Permissions** granulaires par serveur
- **Upload sécurisé** avec validation des types de fichiers
- **Hachage bcrypt** des mots de passe (salt 12)
- **Protection CORS** configurée

## 🌐 Fonctionnalités Temps Réel

Grâce à Socket.IO, l'application offre :
- Messages instantanés
- Notifications de frappe
- Changements de statut en temps réel
- Connexions/déconnexions d'amis
- Réactions aux messages en direct

## 🎨 Personnalisation

### Thèmes
- **Thème sombre** (par défaut)
- **Thème clair**
- **Détection automatique** des préférences système
- **Basculement instantané** sans rechargement

### CSS Variables
Le système de thème utilise des variables CSS pour une personnalisation facile :
```css
:root {
  --bg-primary: #36393f;
  --bg-secondary: #2f3136;
  --accent-primary: #5865f2;
  /* ... */
}
```

## 📱 Responsive Design

L'interface s'adapte automatiquement :
- **Desktop** (1024px+) : Layout complet avec sidebars
- **Tablet** (768px-1024px) : Layout adapté
- **Mobile** (< 768px) : Interface mobile avec navigation hamburger

## ♿ Accessibilité

- **Navigation clavier** complète
- **Focus visible** pour tous les éléments interactifs
- **Contrastes** respectant les standards WCAG
- **Screen readers** supportés
- **Réduction des animations** si préférée par l'utilisateur

## 🚦 États de l'Application

### Gestion d'Erreurs
- Messages d'erreur utilisateur conviviaux
- Retry automatique pour les requêtes réseau
- Fallbacks pour les échecs de connexion

### États de Chargement
- Spinners et skeletons appropriés
- Feedback visuel pour toutes les actions
- Gestion des états vides

## 🔄 Prochaines Fonctionnalités

- [ ] Commandes slash (/gif, /ban, /kick)
- [ ] Système de réputation avancé
- [ ] Salons vocaux (WebRTC)
- [ ] Bots et intégrations
- [ ] Thèmes personnalisés
- [ ] Mode développeur
- [ ] Statistiques avancées
- [ ] Modération automatique

## 🤝 Contribution

Ce projet est une démonstration éducative. Les contributions sont les bienvenues :

1. Fork le projet
2. Créer une branche (`git checkout -b feature/amazing-feature`)
3. Commit les changes (`git commit -m 'Add amazing feature'`)
4. Push vers la branche (`git push origin feature/amazing-feature`)
5. Ouvrir une Pull Request

## 📝 Licence

Ce projet est sous licence MIT. Voir le fichier `LICENSE` pour plus de détails.

## ⚠️ Notes Importantes

- **Développement uniquement** : Cette application est conçue pour la démonstration et l'apprentissage
- **Sécurité** : Changez les secrets JWT en production
- **Base de données** : Utilisez MongoDB Atlas pour la production
- **HTTPS** : Activez HTTPS en production
- **Variables d'environnement** : Ne commitez jamais les fichiers `.env`

## 📞 Support

Pour toute question ou problème :
- Ouvrir une issue sur GitHub
- Consulter la documentation API
- Vérifier les logs du serveur et du navigateur

---

**WeChat** - Une démonstration moderne du développement web fullstack avec React et Node.js 🚀