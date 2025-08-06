# WeChat Backend

Backend Express.js + Socket.IO pour l'application WeChat.

## 🚀 Installation et Démarrage

### Prérequis
- Node.js (v16+)
- MongoDB (local)
- npm ou yarn

### Installation
```bash
cd backend
npm install
```

### Configuration
Créer un fichier `.env` dans le dossier backend avec le contenu suivant :

```env
# Serveur
PORT=5000
NODE_ENV=development

# Base de données MongoDB locale
MONGODB_URI=mongodb://localhost:27017/wechat

# JWT Configuration - REMPLACER par de vraies valeurs sécurisées !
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

### Démarrage MongoDB
Assurez-vous que MongoDB est démarré localement :

```bash
# Sur Windows
mongod

# Sur macOS avec Homebrew
brew services start mongodb-community

# Sur Linux
sudo systemctl start mongod
```

### Démarrage du serveur
```bash
# Mode développement avec nodemon
npm run dev

# Mode production
npm start
```

## 📚 API Documentation

### Endpoints disponibles

#### Authentication (`/api/auth`)
- `POST /api/auth/register` - Inscription
- `POST /api/auth/login` - Connexion
- `POST /api/auth/refresh` - Renouveler le token
- `POST /api/auth/logout` - Déconnexion
- `GET /api/auth/me` - Profil utilisateur
- `PUT /api/auth/change-password` - Changer le mot de passe

#### Users (`/api/users`)
- `GET /api/users` - Rechercher des utilisateurs
- `GET /api/users/:id` - Profil utilisateur
- `PUT /api/users/:id` - Mettre à jour le profil
- `POST /api/users/:id/friend-request` - Demande d'ami
- `PUT /api/users/:id/friend-request` - Accepter/refuser demande
- `DELETE /api/users/:id/friend` - Supprimer un ami
- `POST /api/users/:id/block` - Bloquer un utilisateur
- `GET /api/users/me/friends` - Liste des amis
- `GET /api/users/me/friend-requests` - Demandes d'amis

#### Servers (`/api/servers`)
- `GET /api/servers` - Serveurs de l'utilisateur
- `POST /api/servers` - Créer un serveur
- `GET /api/servers/:id` - Détails d'un serveur
- `PUT /api/servers/:id` - Modifier un serveur
- `DELETE /api/servers/:id` - Supprimer un serveur
- `POST /api/servers/:id/join` - Rejoindre un serveur
- `POST /api/servers/:id/leave` - Quitter un serveur
- `POST /api/servers/:id/invites` - Créer une invitation
- `POST /api/servers/:id/channels` - Créer un salon

#### Messages (`/api/messages`)
- `GET /api/messages` - Messages d'un salon
- `POST /api/messages` - Envoyer un message
- `PUT /api/messages/:id` - Éditer un message
- `DELETE /api/messages/:id` - Supprimer un message
- `POST /api/messages/:id/reactions` - Réactions
- `POST /api/messages/:id/pin` - Épingler un message
- `GET /api/messages/search` - Rechercher des messages

#### Upload (`/api/upload`)
- `POST /api/upload/avatar` - Upload avatar
- `POST /api/upload/attachments` - Upload fichiers
- `POST /api/upload/server-icon` - Upload icône serveur
- `DELETE /api/upload/file/:filename` - Supprimer un fichier

### WebSocket Events (Socket.IO)

#### Événements de Messagerie
- `send_message` - Envoyer un message
- `edit_message` - Éditer un message
- `delete_message` - Supprimer un message
- `toggle_reaction` - Ajouter/supprimer réaction
- `new_message` - Nouveau message reçu
- `message_edited` - Message édité
- `message_deleted` - Message supprimé

#### Événements de Serveur
- `join_server` - Rejoindre un serveur
- `leave_server` - Quitter un serveur
- `user_joined_server` - Utilisateur a rejoint
- `user_left_server` - Utilisateur a quitté

#### Événements de Statut
- `change_status` - Changer le statut
- `typing_start` - Commencer à taper
- `typing_stop` - Arrêter de taper
- `friend_status_change` - Changement statut ami

## 🗄️ Modèles de Données

### User
- Informations utilisateur (username, email, avatar)
- Liste d'amis et demandes d'amis
- Serveurs rejoints
- Préférences et permissions

### Server
- Informations serveur (nom, description, icône)
- Salons organisés en catégories
- Membres avec rôles et permissions
- Invitations avec codes uniques

### Message
- Contenu et métadonnées
- Réactions et mentions
- Réponses (threads)
- Attachments et embeds

## 🛡️ Sécurité

- Authentification JWT avec refresh tokens
- Rate limiting sur les endpoints sensibles
- Validation des données d'entrée
- Permissions granulaires par serveur
- Upload sécurisé avec validation des types de fichiers

## 📝 Structure des Dossiers

```
backend/
├── config/          # Configuration (DB, etc.)
├── middleware/      # Middlewares Express
├── models/          # Modèles MongoDB/Mongoose
├── routes/          # Routes API
├── socket/          # Gestionnaires Socket.IO
├── uploads/         # Fichiers uploadés
├── server.js        # Point d'entrée principal
└── package.json     # Dépendances
```

## 🔧 Développement

### Scripts disponibles
- `npm run dev` - Démarrage avec nodemon
- `npm start` - Démarrage production
- `npm test` - Tests (à implémenter)

### Variables d'environnement importantes
- `PORT` - Port du serveur (défaut: 5000)
- `MONGODB_URI` - URI de connexion MongoDB
- `JWT_SECRET` - Clé secrète pour les tokens JWT
- `CORS_ORIGIN` - Origine autorisée pour CORS

## 🚨 Important

- **SÉCURITÉ** : Changez les secrets JWT en production !
- **BASE DE DONNÉES** : MongoDB doit être démarré avant le serveur
- **UPLOADS** : Les dossiers d'upload sont créés automatiquement
- **LOGS** : Consultez la console pour les messages d'état

## 📞 Support

En cas de problème :
1. Vérifiez que MongoDB est démarré
2. Vérifiez les variables d'environnement dans `.env`
3. Consultez les logs de la console
4. Vérifiez les permissions des dossiers d'upload