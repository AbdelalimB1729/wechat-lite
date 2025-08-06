// Routes pour l'upload de fichiers
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { v4: uuidv4 } = require('uuid');
const { authenticateToken } = require('../middleware/auth');
const User = require('../models/User');

const router = express.Router();

// Configuration des dossiers d'upload
const UPLOAD_PATHS = {
  avatars: path.join(__dirname, '../uploads/avatars'),
  attachments: path.join(__dirname, '../uploads/attachments'),
  serverIcons: path.join(__dirname, '../uploads/server-icons'),
  temp: path.join(__dirname, '../uploads/temp')
};

// Créer les dossiers d'upload s'ils n'existent pas
const ensureUploadDirsExist = async () => {
  for (const [key, uploadPath] of Object.entries(UPLOAD_PATHS)) {
    try {
      await fs.access(uploadPath);
    } catch (error) {
      await fs.mkdir(uploadPath, { recursive: true });
      console.log(`📁 Dossier créé: ${uploadPath}`);
    }
  }
};

// Initialiser les dossiers au démarrage
ensureUploadDirsExist();

// Configuration Multer pour les avatars
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_PATHS.avatars);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${req.userId}_${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

// Configuration Multer pour les attachments
const attachmentStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_PATHS.attachments);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}_${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

// Configuration Multer pour les icônes de serveur
const serverIconStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_PATHS.serverIcons);
  },
  filename: (req, file, cb) => {
    const uniqueName = `server_${uuidv4()}_${Date.now()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

// Filtres de fichiers
const imageFileFilter = (req, file, cb) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Type de fichier non autorisé. Formats acceptés: JPEG, PNG, GIF, WebP'), false);
  }
};

const attachmentFileFilter = (req, file, cb) => {
  const allowedMimes = [
    // Images
    'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
    // Documents
    'application/pdf', 'text/plain', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    // Archives
    'application/zip', 'application/x-rar-compressed', 'application/x-7z-compressed',
    // Audio
    'audio/mpeg', 'audio/wav', 'audio/ogg',
    // Vidéo (petites tailles seulement)
    'video/mp4', 'video/webm', 'video/ogg'
  ];
  
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Type de fichier non autorisé'), false);
  }
};

// Configuration des uploads
const avatarUpload = multer({
  storage: avatarStorage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB max pour les avatars
    files: 1
  }
});

const attachmentUpload = multer({
  storage: attachmentStorage,
  fileFilter: attachmentFileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max pour les attachments
    files: 5 // Maximum 5 fichiers par message
  }
});

const serverIconUpload = multer({
  storage: serverIconStorage,
  fileFilter: imageFileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2MB max pour les icônes de serveur
    files: 1
  }
});

// Middleware de gestion d'erreurs Multer
const handleMulterError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return res.status(400).json({
          error: 'Fichier trop volumineux',
          details: ['La taille du fichier dépasse la limite autorisée']
        });
      case 'LIMIT_FILE_COUNT':
        return res.status(400).json({
          error: 'Trop de fichiers',
          details: ['Nombre de fichiers dépassé']
        });
      case 'LIMIT_UNEXPECTED_FILE':
        return res.status(400).json({
          error: 'Champ de fichier inattendu',
          details: ['Champ de fichier non autorisé']
        });
      default:
        return res.status(400).json({
          error: 'Erreur d\'upload',
          details: [error.message]
        });
    }
  }
  
  if (error.message.includes('Type de fichier non autorisé')) {
    return res.status(400).json({
      error: 'Type de fichier non autorisé',
      details: [error.message]
    });
  }
  
  next(error);
};

// POST /api/upload/avatar - Upload d'avatar utilisateur
router.post('/avatar', authenticateToken, avatarUpload.single('avatar'), handleMulterError, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'Aucun fichier fourni',
        details: ['Veuillez sélectionner un fichier avatar']
      });
    }
    
    const user = await User.findById(req.userId);
    
    // Supprimer l'ancien avatar s'il existe
    if (user.avatar && user.avatar.startsWith('/uploads/')) {
      const oldAvatarPath = path.join(__dirname, '..', user.avatar);
      try {
        await fs.unlink(oldAvatarPath);
      } catch (error) {
        console.log('Ancien avatar non trouvé ou déjà supprimé');
      }
    }
    
    // Mettre à jour l'avatar de l'utilisateur
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    user.avatar = avatarUrl;
    await user.save();
    
    res.json({
      message: 'Avatar mis à jour avec succès',
      avatar: avatarUrl,
      file: {
        filename: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype
      }
    });
    
  } catch (error) {
    console.error('Erreur lors de l\'upload d\'avatar:', error);
    
    // Supprimer le fichier en cas d'erreur
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error('Erreur lors de la suppression du fichier temporaire:', unlinkError);
      }
    }
    
    res.status(500).json({
      error: 'Erreur interne du serveur',
      details: ['Impossible de mettre à jour l\'avatar']
    });
  }
});

// POST /api/upload/attachments - Upload d'attachments pour messages
router.post('/attachments', authenticateToken, attachmentUpload.array('attachments', 5), handleMulterError, async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        error: 'Aucun fichier fourni',
        details: ['Veuillez sélectionner au moins un fichier']
      });
    }
    
    // Traiter chaque fichier uploadé
    const attachments = req.files.map(file => {
      const isImage = file.mimetype.startsWith('image/');
      
      return {
        filename: file.filename,
        originalName: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        url: `/uploads/attachments/${file.filename}`,
        isImage,
        // Pour les images, on pourrait ajouter des dimensions avec une librairie comme sharp
        uploadedAt: new Date()
      };
    });
    
    res.json({
      message: 'Fichiers uploadés avec succès',
      attachments,
      count: attachments.length
    });
    
  } catch (error) {
    console.error('Erreur lors de l\'upload d\'attachments:', error);
    
    // Supprimer les fichiers en cas d'erreur
    if (req.files) {
      for (const file of req.files) {
        try {
          await fs.unlink(file.path);
        } catch (unlinkError) {
          console.error('Erreur lors de la suppression du fichier temporaire:', unlinkError);
        }
      }
    }
    
    res.status(500).json({
      error: 'Erreur interne du serveur',
      details: ['Impossible d\'uploader les fichiers']
    });
  }
});

// POST /api/upload/server-icon - Upload d'icône de serveur
router.post('/server-icon', authenticateToken, serverIconUpload.single('icon'), handleMulterError, async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: 'Aucun fichier fourni',
        details: ['Veuillez sélectionner une icône']
      });
    }
    
    const iconUrl = `/uploads/server-icons/${req.file.filename}`;
    
    res.json({
      message: 'Icône uploadée avec succès',
      icon: iconUrl,
      file: {
        filename: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype
      }
    });
    
  } catch (error) {
    console.error('Erreur lors de l\'upload d\'icône de serveur:', error);
    
    // Supprimer le fichier en cas d'erreur
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (unlinkError) {
        console.error('Erreur lors de la suppression du fichier temporaire:', unlinkError);
      }
    }
    
    res.status(500).json({
      error: 'Erreur interne du serveur',
      details: ['Impossible d\'uploader l\'icône']
    });
  }
});

// DELETE /api/upload/file/:filename - Supprimer un fichier (admin/propriétaire)
router.delete('/file/:filename', authenticateToken, async (req, res) => {
  try {
    const { filename } = req.params;
    const { type } = req.query; // avatar, attachment, server-icon
    
    if (!type || !['avatar', 'attachment', 'server-icon'].includes(type)) {
      return res.status(400).json({
        error: 'Type de fichier invalide'
      });
    }
    
    let filePath;
    let canDelete = false;
    
    switch (type) {
      case 'avatar':
        filePath = path.join(UPLOAD_PATHS.avatars, filename);
        // Seul le propriétaire de l'avatar peut le supprimer
        canDelete = filename.startsWith(`${req.userId}_`);
        break;
        
      case 'attachment':
        filePath = path.join(UPLOAD_PATHS.attachments, filename);
        // Pour les attachments, on pourrait vérifier qui a posté le message
        canDelete = true; // Pour l'instant, simplification
        break;
        
      case 'server-icon':
        filePath = path.join(UPLOAD_PATHS.serverIcons, filename);
        // Vérifier les permissions de serveur (à implémenter)
        canDelete = true; // Pour l'instant, simplification
        break;
    }
    
    if (!canDelete) {
      return res.status(403).json({
        error: 'Permission insuffisante pour supprimer ce fichier'
      });
    }
    
    // Vérifier que le fichier existe
    try {
      await fs.access(filePath);
    } catch (error) {
      return res.status(404).json({
        error: 'Fichier non trouvé'
      });
    }
    
    // Supprimer le fichier
    await fs.unlink(filePath);
    
    // Si c'est un avatar, mettre à jour l'utilisateur
    if (type === 'avatar') {
      await User.findByIdAndUpdate(req.userId, { avatar: null });
    }
    
    res.json({
      message: 'Fichier supprimé avec succès'
    });
    
  } catch (error) {
    console.error('Erreur lors de la suppression du fichier:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/upload/info/:filename - Obtenir les informations d'un fichier
router.get('/info/:filename', authenticateToken, async (req, res) => {
  try {
    const { filename } = req.params;
    const { type } = req.query;
    
    if (!type || !['avatar', 'attachment', 'server-icon'].includes(type)) {
      return res.status(400).json({
        error: 'Type de fichier invalide'
      });
    }
    
    let filePath;
    switch (type) {
      case 'avatar':
        filePath = path.join(UPLOAD_PATHS.avatars, filename);
        break;
      case 'attachment':
        filePath = path.join(UPLOAD_PATHS.attachments, filename);
        break;
      case 'server-icon':
        filePath = path.join(UPLOAD_PATHS.serverIcons, filename);
        break;
    }
    
    try {
      const stats = await fs.stat(filePath);
      
      res.json({
        filename,
        type,
        size: stats.size,
        created: stats.birthtime,
        modified: stats.mtime,
        exists: true
      });
    } catch (error) {
      res.status(404).json({
        error: 'Fichier non trouvé',
        filename,
        type,
        exists: false
      });
    }
    
  } catch (error) {
    console.error('Erreur lors de la récupération des informations du fichier:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

// GET /api/upload/stats - Statistiques d'utilisation de l'espace de stockage (admin)
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    // Cette route pourrait être limitée aux admins
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        error: 'Permission insuffisante'
      });
    }
    
    const stats = {};
    
    for (const [type, uploadPath] of Object.entries(UPLOAD_PATHS)) {
      try {
        const files = await fs.readdir(uploadPath);
        let totalSize = 0;
        let fileCount = 0;
        
        for (const file of files) {
          try {
            const filePath = path.join(uploadPath, file);
            const stat = await fs.stat(filePath);
            if (stat.isFile()) {
              totalSize += stat.size;
              fileCount++;
            }
          } catch (fileError) {
            // Ignorer les fichiers inaccessibles
          }
        }
        
        stats[type] = {
          fileCount,
          totalSize,
          totalSizeMB: Math.round(totalSize / (1024 * 1024) * 100) / 100
        };
      } catch (dirError) {
        stats[type] = {
          error: 'Dossier inaccessible',
          fileCount: 0,
          totalSize: 0,
          totalSizeMB: 0
        };
      }
    }
    
    res.json({
      uploadStats: stats,
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('Erreur lors de la récupération des statistiques:', error);
    res.status(500).json({
      error: 'Erreur interne du serveur'
    });
  }
});

module.exports = router;