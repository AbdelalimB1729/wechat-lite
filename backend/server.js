// Serveur principal Express + Socket.IO pour WeChat
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

// Import des modules locaux
const connectDB = require('./config/database');
const socketHandler = require('./socket/socketHandler');
const cleanupService = require('./services/cleanupService');

// Import des routes
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const serverRoutes = require('./routes/servers');
const messageRoutes = require('./routes/messages');
const uploadRoutes = require('./routes/upload');
const adminRoutes = require('./routes/admin');
const setupRoutes = require('./routes/setup');
const messageAttachmentRoutes = require('./routes/messageAttachments');

const app = express();
const server = http.createServer(app);

// Configuration CORS pour Socket.IO
const io = socketIo(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || "http://localhost:3000",
    methods: ["GET", "POST"],
    credentials: true
  },
  pingTimeout: 60000,
  pingInterval: 25000
});

// Connexion à la base de données
connectDB();

// Middlewares de sécurité
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// Configuration CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || "http://localhost:3000",
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: {
    error: 'Trop de requêtes depuis cette IP, veuillez réessayer plus tard.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);

// Middlewares généraux
app.use(compression()); // Compression gzip
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev')); // Logs
app.use(express.json({ limit: '10mb' })); // Parse JSON avec limite
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Servir les fichiers statiques (uploads)
const uploadsPath = process.env.UPLOAD_PATH || './uploads';
app.use('/uploads', express.static(path.join(__dirname, uploadsPath)));

// Routes API
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/servers', serverRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/message-attachments', messageAttachmentRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/setup', setupRoutes);

// Route de health check
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    version: require('./package.json').version
  });
});

// Route de documentation API basique
app.get('/api', (req, res) => {
  res.json({
    message: 'WeChat API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth (POST /register, /login, /refresh, /logout)',
      users: '/api/users (GET /, GET /:id, PUT /:id, etc.)',
      servers: '/api/servers (GET /, POST /, GET /:id, etc.)',
      messages: '/api/messages (GET /, POST /, PUT /:id, DELETE /:id)',
      upload: '/api/upload (POST /avatar, POST /attachment)',
      health: '/health',
      websocket: 'Socket.IO sur le même port'
    }
  });
});

// Middleware pour les routes non trouvées
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route non trouvée',
    method: req.method,
    url: req.originalUrl,
    timestamp: new Date().toISOString()
  });
});

// Middleware de gestion d'erreurs globales
app.use((error, req, res, next) => {
  console.error('🚨 Erreur serveur:', error);
  
  // Erreur de validation Mongoose
  if (error.name === 'ValidationError') {
    const errors = Object.values(error.errors).map(err => err.message);
    return res.status(400).json({
      error: 'Erreur de validation',
      details: errors
    });
  }
  
  // Erreur de duplication MongoDB
  if (error.code === 11000) {
    const field = Object.keys(error.keyValue)[0];
    return res.status(400).json({
      error: 'Données dupliquées',
      details: [`${field} déjà utilisé`]
    });
  }
  
  // Erreur JWT
  if (error.name === 'JsonWebTokenError') {
    return res.status(401).json({
      error: 'Token invalide'
    });
  }
  
  if (error.name === 'TokenExpiredError') {
    return res.status(401).json({
      error: 'Token expiré'
    });
  }
  
  // Erreur par défaut
  res.status(error.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Erreur interne du serveur' : error.message,
    stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
    timestamp: new Date().toISOString()
  });
});

// Configuration Socket.IO
socketHandler(io);

// Variables d'environnement
const PORT = process.env.PORT || 5000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Démarrage du serveur
server.listen(PORT, () => {
  console.log('🚀 =======================================');
  console.log(`🚀 WeChat Backend démarré !`);
  console.log(`🚀 Port: ${PORT}`);
  console.log(`🚀 Environnement: ${NODE_ENV}`);
  console.log(`🚀 Base de données: ${process.env.MONGODB_URI || 'mongodb://localhost:27017/wechat'}`);
  console.log(`🚀 CORS: ${process.env.CORS_ORIGIN || 'http://localhost:3000'}`);
  console.log('🚀 =======================================');
  
  console.log('📡 Routes disponibles:');
  console.log('   📝 API Documentation: http://localhost:' + PORT + '/api');
  console.log('   ❤️  Health Check: http://localhost:' + PORT + '/health');
  console.log('   🔐 Auth: http://localhost:' + PORT + '/api/auth');
  console.log('   👥 Users: http://localhost:' + PORT + '/api/users');
  console.log('   🖥  Servers: http://localhost:' + PORT + '/api/servers');
  console.log('   💬 Messages: http://localhost:' + PORT + '/api/messages');
  console.log('   📁 Upload: http://localhost:' + PORT + '/api/upload');
  console.log('   🔌 WebSocket: ws://localhost:' + PORT);
  
  // Démarrer le service de nettoyage automatique
  cleanupService.start(15); // Nettoyage toutes les 15 minutes
});

// Gestion propre de l'arrêt du serveur
process.on('SIGTERM', () => {
  console.log('🔴 SIGTERM reçu, arrêt gracieux du serveur...');
  cleanupService.stop();
  server.close(() => {
    console.log('🔴 Serveur HTTP fermé.');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('🔴 SIGINT reçu, arrêt gracieux du serveur...');
  cleanupService.stop();
  server.close(() => {
    console.log('🔴 Serveur HTTP fermé.');
    process.exit(0);
  });
});

// Gestion des erreurs non capturées
process.on('uncaughtException', (error) => {
  console.error('🚨 Exception non capturée:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('🚨 Promesse rejetée non gérée à:', promise, 'raison:', reason);
  process.exit(1);
});

module.exports = { app, server, io };