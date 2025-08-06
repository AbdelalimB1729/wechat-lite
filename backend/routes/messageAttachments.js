// Routes pour l'upload d'attachments dans les messages
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const { v4: uuidv4 } = require('uuid');
const sharp = require('sharp'); // Pour le traitement d'images
const { authenticateToken } = require('../middleware/auth');
const Message = require('../models/Message');
const Server = require('../models/Server');

const router = express.Router();

// Configuration de stockage pour les attachments de messages
const messageStorage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(process.env.UPLOAD_PATH || './uploads', 'messages');
    
    try {
      await fs.mkdir(uploadDir, { recursive: true });
      cb(null, uploadDir);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

// Filtres pour les types de fichiers autorisés
const fileFilter = (req, file, cb) => {
  // Types d'images autorisés
  const allowedImageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
  
  // Documents autorisés
  const allowedDocTypes = [
    'application/pdf',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];
  
  const allowedTypes = [...allowedImageTypes, ...allowedDocTypes];
  
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Type de fichier non autorisé'), false);
  }
};

// Configuration multer pour les messages
const uploadMessageFile = multer({
  storage: messageStorage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_MESSAGE_FILE_SIZE) || 50 * 1024 * 1024, // 50MB
    files: 10 // Maximum 10 fichiers par message
  }
});

// POST /api/messages/upload - Upload d'un fichier pour un message
router.post('/upload', authenticateToken, uploadMessageFile.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        error: 'Aucun fichier fourni'
      });
    }

    const { channelId, serverId } = req.body;

    if (!channelId) {
      return res.status(400).json({
        error: 'ID du salon requis'
      });
    }

    // Vérifier les permissions pour le serveur si applicable
    if (serverId) {
      const server = await Server.findById(serverId);
      if (!server) {
        return res.status(404).json({ error: 'Serveur non trouvé' });
      }

      if (!server.hasPermission(req.userId, 'ATTACH_FILES')) {
        return res.status(403).json({
          error: 'Permission insuffisante pour joindre des fichiers'
        });
      }

      // Vérifier si l'utilisateur est banni ou en sourdine
      if (server.isUserBanned(req.userId) || server.isUserMuted(req.userId, channelId)) {
        return res.status(403).json({
          error: 'Vous ne pouvez pas envoyer de fichiers'
        });
      }
    }

    const processedAttachments = [];

    // Traiter chaque fichier
    for (const file of req.files) {
      const attachment = {
        filename: file.filename,
        originalName: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        url: `/uploads/messages/${file.filename}`,
        uploadedAt: new Date()
      };

      // Traitement spécial pour les images
      if (file.mimetype.startsWith('image/')) {
        try {
          const imagePath = file.path;
          const metadata = await sharp(imagePath).metadata();
          
          attachment.width = metadata.width;
          attachment.height = metadata.height;

          // Créer un thumbnail pour les grandes images
          if (metadata.width > 300 || metadata.height > 300) {
            const thumbnailName = `thumb_${file.filename}`;
            const thumbnailPath = path.join(path.dirname(imagePath), thumbnailName);
            
            await sharp(imagePath)
              .resize(300, 300, {
                fit: 'inside',
                withoutEnlargement: true
              })
              .jpeg({ quality: 80 })
              .toFile(thumbnailPath);
            
            attachment.thumbnail = `/uploads/messages/${thumbnailName}`;
          }
        } catch (imageError) {
          console.error('Erreur lors du traitement de l\'image:', imageError);
          // Continuer sans les métadonnées d'image
        }
      }

      processedAttachments.push(attachment);
    }

    res.json({
      success: true,
      attachments: processedAttachments,
      message: `${processedAttachments.length} fichier(s) uploadé(s) avec succès`
    });

  } catch (error) {
    console.error('Erreur lors de l\'upload de fichier pour message:', error);
    
    // Nettoyer les fichiers en cas d'erreur
    if (req.files) {
      for (const file of req.files) {
        try {
          await fs.unlink(file.path);
        } catch (unlinkError) {
          console.error('Erreur lors de la suppression du fichier:', unlinkError);
        }
      }
    }

    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          error: 'Fichier trop volumineux (max 50MB)'
        });
      }
      if (error.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({
          error: 'Trop de fichiers (max 10 par message)'
        });
      }
    }

    res.status(500).json({
      error: 'Erreur lors de l\'upload'
    });
  }
});

// POST /api/messages/embed-url - Créer un embed à partir d'une URL
router.post('/embed-url', authenticateToken, async (req, res) => {
  try {
    const { url, channelId, serverId } = req.body;

    if (!url || !channelId) {
      return res.status(400).json({
        error: 'URL et ID du salon requis'
      });
    }

    // Vérifications de permissions similaires à l'upload
    if (serverId) {
      const server = await Server.findById(serverId);
      if (!server) {
        return res.status(404).json({ error: 'Serveur non trouvé' });
      }

      if (!server.hasPermission(req.userId, 'EMBED_LINKS')) {
        return res.status(403).json({
          error: 'Permission insuffisante pour créer des embeds'
        });
      }
    }

    // Ici on pourrait utiliser une bibliothèque comme node-fetch pour récupérer les métadonnées
    // Pour la démo, on crée un embed basique
    const embed = {
      url: url,
      title: 'Lien partagé',
      description: `Lien partagé par ${req.user.username}`,
      color: 0x5865f2,
      timestamp: new Date(),
      author: {
        name: req.user.username,
        iconUrl: req.user.avatar
      }
    };

    // Si c'est une image directe, l'ajouter comme image
    if (/\.(jpg|jpeg|png|gif|webp)$/i.test(url)) {
      embed.image = {
        url: url
      };
      embed.title = 'Image partagée';
    }

    // Si c'est une vidéo YouTube, traitement spécial
    const youtubeMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/);
    if (youtubeMatch) {
      const videoId = youtubeMatch[1];
      embed.title = 'Vidéo YouTube';
      embed.thumbnail = {
        url: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`
      };
    }

    res.json({
      success: true,
      embed: embed
    });

  } catch (error) {
    console.error('Erreur lors de la création de l\'embed:', error);
    res.status(500).json({
      error: 'Erreur lors de la création de l\'embed'
    });
  }
});

// DELETE /api/messages/attachments/:filename - Supprimer un attachment
router.delete('/attachments/:filename', authenticateToken, async (req, res) => {
  try {
    const { filename } = req.params;
    
    // Vérifier que le fichier appartient à un message de l'utilisateur
    const message = await Message.findOne({
      'attachments.filename': filename,
      author: req.userId
    });

    if (!message) {
      return res.status(404).json({
        error: 'Fichier non trouvé ou vous n\'êtes pas autorisé à le supprimer'
      });
    }

    // Supprimer le fichier du système de fichiers
    const filePath = path.join(process.env.UPLOAD_PATH || './uploads', 'messages', filename);
    
    try {
      await fs.unlink(filePath);
      
      // Supprimer le thumbnail s'il existe
      const thumbnailPath = path.join(process.env.UPLOAD_PATH || './uploads', 'messages', `thumb_${filename}`);
      try {
        await fs.unlink(thumbnailPath);
      } catch (e) {
        // Le thumbnail n'existe peut-être pas, c'est OK
      }
    } catch (fileError) {
      console.error('Erreur lors de la suppression du fichier:', fileError);
    }

    // Supprimer l'attachment du message
    message.attachments = message.attachments.filter(att => att.filename !== filename);
    await message.save();

    res.json({
      success: true,
      message: 'Fichier supprimé avec succès'
    });

  } catch (error) {
    console.error('Erreur lors de la suppression de l\'attachment:', error);
    res.status(500).json({
      error: 'Erreur lors de la suppression'
    });
  }
});

// GET /api/messages/attachments/info/:messageId - Obtenir les infos des attachments d'un message
router.get('/attachments/info/:messageId', authenticateToken, async (req, res) => {
  try {
    const { messageId } = req.params;
    
    const message = await Message.findById(messageId)
      .select('attachments embeds author channelId serverId')
      .populate('author', 'username avatar');

    if (!message) {
      return res.status(404).json({
        error: 'Message non trouvé'
      });
    }

    // Vérifier les permissions de lecture
    if (message.serverId) {
      const server = await Server.findById(message.serverId);
      if (!server || !server.hasPermission(req.userId, 'READ_MESSAGES')) {
        return res.status(403).json({
          error: 'Permission insuffisante'
        });
      }
    }

    res.json({
      success: true,
      attachments: message.attachments,
      embeds: message.embeds,
      author: message.author
    });

  } catch (error) {
    console.error('Erreur lors de la récupération des attachments:', error);
    res.status(500).json({
      error: 'Erreur lors de la récupération'
    });
  }
});

module.exports = router;