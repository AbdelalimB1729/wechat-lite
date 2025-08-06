// Composant pour l'upload de fichiers dans le chat
import React, { useState, useRef, useContext } from 'react';
import { AuthContext } from '../../contexts/AuthContext';
import api from '../../services/api';
import './FileUpload.css';

const FileUpload = ({ 
  channelId, 
  serverId, 
  onFilesUploaded, 
  onUploadStart, 
  onUploadEnd,
  maxFiles = 10,
  maxFileSize = 50 * 1024 * 1024 // 50MB
}) => {
  const { user } = useContext(AuthContext);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState(null);
  
  const fileInputRef = useRef(null);
  const dropZoneRef = useRef(null);

  // Types de fichiers autorisés
  const allowedTypes = [
    'image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp',
    'application/pdf', 'text/plain',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];

  // Vérifier si un fichier est valide
  const isValidFile = (file) => {
    if (!allowedTypes.includes(file.type)) {
      return { valid: false, error: `Type de fichier non autorisé: ${file.type}` };
    }
    
    if (file.size > maxFileSize) {
      return { valid: false, error: `Fichier trop volumineux: ${formatFileSize(file.size)} (max ${formatFileSize(maxFileSize)})` };
    }
    
    return { valid: true };
  };

  // Formater la taille des fichiers
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  // Obtenir l'icône du fichier
  const getFileIcon = (type) => {
    if (type.startsWith('image/')) return '🖼️';
    if (type.includes('pdf')) return '📄';
    if (type.includes('word') || type.includes('document')) return '📝';
    if (type === 'text/plain') return '📄';
    return '📄';
  };

  // Gérer la sélection de fichiers
  const handleFileSelect = (files) => {
    const fileArray = Array.from(files);
    
    if (fileArray.length > maxFiles) {
      setError(`Trop de fichiers sélectionnés (max ${maxFiles})`);
      return;
    }

    const validFiles = [];
    const errors = [];

    fileArray.forEach(file => {
      const validation = isValidFile(file);
      if (validation.valid) {
        validFiles.push(file);
      } else {
        errors.push(`${file.name}: ${validation.error}`);
      }
    });

    if (errors.length > 0) {
      setError(`Erreurs de validation:\n${errors.join('\n')}`);
    } else {
      setError(null);
    }

    setSelectedFiles(validFiles);
    if (validFiles.length > 0) {
      setShowPreview(true);
    }
  };

  // Gérer le clic sur le bouton d'upload
  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  // Gérer le drag & drop
  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Ne désactiver le drag que si on sort vraiment de la zone
    if (!dropZoneRef.current?.contains(e.relatedTarget)) {
      setIsDragging(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files);
    }
  };

  // Uploader les fichiers
  const uploadFiles = async () => {
    if (selectedFiles.length === 0 || !channelId) return;

    setIsUploading(true);
    setUploadProgress(0);
    onUploadStart?.();

    try {
      const formData = new FormData();
      
      selectedFiles.forEach(file => {
        formData.append('files', file);
      });
      
      formData.append('channelId', channelId);
      if (serverId) {
        formData.append('serverId', serverId);
      }

      const response = await api.post('/message-attachments/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        },
        onUploadProgress: (progressEvent) => {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(progress);
        }
      });

      // Succès
      setSelectedFiles([]);
      setShowPreview(false);
      setError(null);
      onFilesUploaded?.(response.data.attachments);

    } catch (error) {
      console.error('Erreur lors de l\'upload:', error);
      
      let errorMessage = 'Erreur lors de l\'upload des fichiers';
      if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      }
      
      setError(errorMessage);
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      onUploadEnd?.();
    }
  };

  // Supprimer un fichier de la sélection
  const removeFile = (index) => {
    const newFiles = selectedFiles.filter((_, i) => i !== index);
    setSelectedFiles(newFiles);
    
    if (newFiles.length === 0) {
      setShowPreview(false);
      setError(null);
    }
  };

  // Annuler l'upload
  const cancelUpload = () => {
    setSelectedFiles([]);
    setShowPreview(false);
    setError(null);
  };

  return (
    <div className="file-upload">
      {/* Zone de drop */}
      <div
        ref={dropZoneRef}
        className={`drop-zone ${isDragging ? 'dragging' : ''}`}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleButtonClick}
      >
        <div className="drop-zone-content">
          <div className="drop-zone-icon">📎</div>
          <div className="drop-zone-text">
            <span className="drop-main">Cliquez ou glissez vos fichiers ici</span>
            <span className="drop-sub">
              Images, PDF, documents • Max {formatFileSize(maxFileSize)} • {maxFiles} fichiers max
            </span>
          </div>
        </div>
        
        {isDragging && (
          <div className="drop-overlay">
            <div className="drop-overlay-content">
              <div className="drop-overlay-icon">📁</div>
              <div className="drop-overlay-text">Déposez vos fichiers ici</div>
            </div>
          </div>
        )}
      </div>

      {/* Input file caché */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={allowedTypes.join(',')}
        onChange={(e) => handleFileSelect(e.target.files)}
        style={{ display: 'none' }}
      />

      {/* Affichage des erreurs */}
      {error && (
        <div className="upload-error">
          <div className="error-icon">⚠️</div>
          <div className="error-text">{error}</div>
        </div>
      )}

      {/* Prévisualisation des fichiers sélectionnés */}
      {showPreview && selectedFiles.length > 0 && (
        <div className="file-preview">
          <div className="preview-header">
            <h4>Fichiers sélectionnés ({selectedFiles.length})</h4>
            <button 
              className="cancel-button"
              onClick={cancelUpload}
              disabled={isUploading}
            >
              ✕
            </button>
          </div>

          <div className="preview-files">
            {selectedFiles.map((file, index) => (
              <div key={index} className="preview-file">
                <div className="file-icon">{getFileIcon(file.type)}</div>
                
                <div className="file-details">
                  <div className="file-name">{file.name}</div>
                  <div className="file-meta">
                    {formatFileSize(file.size)} • {file.type}
                  </div>
                </div>

                {!isUploading && (
                  <button
                    className="remove-file"
                    onClick={() => removeFile(index)}
                    aria-label="Supprimer ce fichier"
                  >
                    🗑️
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Barre de progression */}
          {isUploading && (
            <div className="upload-progress">
              <div className="progress-bar">
                <div 
                  className="progress-fill"
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
              <div className="progress-text">{uploadProgress}%</div>
            </div>
          )}

          {/* Boutons d'action */}
          <div className="preview-actions">
            <button
              className="upload-button"
              onClick={uploadFiles}
              disabled={isUploading || selectedFiles.length === 0}
            >
              {isUploading ? '⏳ Upload en cours...' : `📤 Envoyer ${selectedFiles.length} fichier(s)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default FileUpload;