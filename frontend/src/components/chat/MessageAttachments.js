// Composant pour afficher les attachments dans les messages
import React, { useState, useContext } from 'react';
import { AuthContext } from '../../contexts/AuthContext';
import api from '../../services/api';
import './MessageAttachments.css';

const MessageAttachments = ({ attachments, embeds, messageId, canDelete = false }) => {
  const { user } = useContext(AuthContext);
  const [deletingAttachment, setDeletingAttachment] = useState(null);
  const [imageModal, setImageModal] = useState(null);

  // Supprimer un attachment
  const handleDeleteAttachment = async (filename) => {
    if (!canDelete) return;

    try {
      setDeletingAttachment(filename);
      await api.delete(`/message-attachments/attachments/${filename}`);
      
      // Rafraîchir la page ou émettre un événement pour mettre à jour le message
      window.location.reload(); // Solution simple, peut être améliorée
    } catch (error) {
      console.error('Erreur lors de la suppression de l\'attachment:', error);
      alert('Erreur lors de la suppression du fichier');
    } finally {
      setDeletingAttachment(null);
    }
  };

  // Formater la taille des fichiers
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Obtenir l'icône selon le type de fichier
  const getFileIcon = (mimetype) => {
    if (mimetype.startsWith('image/')) return '🖼️';
    if (mimetype.startsWith('video/')) return '🎥';
    if (mimetype.startsWith('audio/')) return '🎵';
    if (mimetype.includes('pdf')) return '📄';
    if (mimetype.includes('word') || mimetype.includes('document')) return '📝';
    if (mimetype.includes('zip') || mimetype.includes('archive')) return '📦';
    return '📄';
  };

  // Vérifier si c'est une image
  const isImage = (mimetype) => mimetype.startsWith('image/');

  // Ouvrir l'image en modal
  const openImageModal = (attachment) => {
    setImageModal(attachment);
  };

  if (!attachments?.length && !embeds?.length) {
    return null;
  }

  return (
    <div className="message-attachments">
      {/* Attachments (images et fichiers) */}
      {attachments && attachments.length > 0 && (
        <div className="attachments-container">
          {/* Images */}
          {attachments.filter(att => isImage(att.mimetype)).map((attachment, index) => (
            <div key={index} className="attachment-image">
              <div className="image-container">
                <img
                  src={attachment.thumbnail || attachment.url}
                  alt={attachment.originalName}
                  className="attachment-img"
                  onClick={() => openImageModal(attachment)}
                />
                
                {/* Informations sur l'image */}
                <div className="image-info">
                  <span className="image-name">{attachment.originalName}</span>
                  <span className="image-size">
                    {attachment.width}x{attachment.height} • {formatFileSize(attachment.size)}
                  </span>
                </div>

                {/* Bouton de suppression */}
                {canDelete && (
                  <button
                    className="delete-attachment"
                    onClick={() => handleDeleteAttachment(attachment.filename)}
                    disabled={deletingAttachment === attachment.filename}
                    title="Supprimer l'image"
                  >
                    {deletingAttachment === attachment.filename ? '⏳' : '🗑️'}
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Fichiers non-images */}
          {attachments.filter(att => !isImage(att.mimetype)).map((attachment, index) => (
            <div key={index} className="attachment-file">
              <div className="file-container">
                <div className="file-icon">
                  {getFileIcon(attachment.mimetype)}
                </div>
                
                <div className="file-info">
                  <div className="file-name">
                    <a 
                      href={attachment.url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="file-link"
                    >
                      {attachment.originalName}
                    </a>
                  </div>
                  <div className="file-details">
                    <span className="file-size">{formatFileSize(attachment.size)}</span>
                    <span className="file-type">{attachment.mimetype}</span>
                  </div>
                </div>

                {canDelete && (
                  <button
                    className="delete-attachment"
                    onClick={() => handleDeleteAttachment(attachment.filename)}
                    disabled={deletingAttachment === attachment.filename}
                    title="Supprimer le fichier"
                  >
                    {deletingAttachment === attachment.filename ? '⏳' : '🗑️'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Embeds */}
      {embeds && embeds.length > 0 && (
        <div className="embeds-container">
          {embeds.map((embed, index) => (
            <div key={index} className="embed" style={{ borderLeftColor: embed.color ? `#${embed.color.toString(16).padStart(6, '0')}` : '#5865f2' }}>
              {/* Auteur de l'embed */}
              {embed.author && (
                <div className="embed-author">
                  {embed.author.iconUrl && (
                    <img src={embed.author.iconUrl} alt="" className="embed-author-icon" />
                  )}
                  <span className="embed-author-name">
                    {embed.author.url ? (
                      <a href={embed.author.url} target="_blank" rel="noopener noreferrer">
                        {embed.author.name}
                      </a>
                    ) : (
                      embed.author.name
                    )}
                  </span>
                </div>
              )}

              {/* Titre */}
              {embed.title && (
                <div className="embed-title">
                  {embed.url ? (
                    <a href={embed.url} target="_blank" rel="noopener noreferrer">
                      {embed.title}
                    </a>
                  ) : (
                    embed.title
                  )}
                </div>
              )}

              {/* Description */}
              {embed.description && (
                <div className="embed-description">
                  {embed.description}
                </div>
              )}

              {/* Champs */}
              {embed.fields && embed.fields.length > 0 && (
                <div className="embed-fields">
                  {embed.fields.map((field, fieldIndex) => (
                    <div key={fieldIndex} className={`embed-field ${field.inline ? 'inline' : ''}`}>
                      <div className="embed-field-name">{field.name}</div>
                      <div className="embed-field-value">{field.value}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Thumbnail */}
              {embed.thumbnail && (
                <div className="embed-thumbnail">
                  <img src={embed.thumbnail.url} alt="" />
                </div>
              )}

              {/* Image principale */}
              {embed.image && (
                <div className="embed-image">
                  <img 
                    src={embed.image.url} 
                    alt=""
                    onClick={() => openImageModal({ 
                      url: embed.image.url, 
                      originalName: 'Image intégrée',
                      width: embed.image.width,
                      height: embed.image.height 
                    })}
                  />
                </div>
              )}

              {/* Footer */}
              {embed.footer && (
                <div className="embed-footer">
                  {embed.footer.iconUrl && (
                    <img src={embed.footer.iconUrl} alt="" className="embed-footer-icon" />
                  )}
                  <span className="embed-footer-text">{embed.footer.text}</span>
                  {embed.timestamp && (
                    <span className="embed-timestamp">
                      {new Date(embed.timestamp).toLocaleString('fr-FR')}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal pour afficher les images en grand */}
      {imageModal && (
        <div className="image-modal" onClick={() => setImageModal(null)}>
          <div className="image-modal-content" onClick={(e) => e.stopPropagation()}>
            <button 
              className="image-modal-close"
              onClick={() => setImageModal(null)}
            >
              ✕
            </button>
            
            <img 
              src={imageModal.url} 
              alt={imageModal.originalName}
              className="image-modal-img"
            />
            
            <div className="image-modal-info">
              <span className="modal-image-name">{imageModal.originalName}</span>
              {imageModal.width && imageModal.height && (
                <span className="modal-image-dimensions">
                  {imageModal.width} × {imageModal.height}
                </span>
              )}
              <a 
                href={imageModal.url} 
                target="_blank" 
                rel="noopener noreferrer"
                className="modal-image-link"
              >
                Ouvrir dans un nouvel onglet
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MessageAttachments;