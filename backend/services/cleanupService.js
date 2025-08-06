// Service de nettoyage automatique pour WeChat
const Server = require('../models/Server');
const Message = require('../models/Message');
const AuditLog = require('../models/AuditLog');

class CleanupService {
  constructor() {
    this.isRunning = false;
    this.lastCleanup = null;
    this.cleanupInterval = null;
  }

  // Démarrer le service de nettoyage automatique
  start(intervalMinutes = 15) {
    if (this.isRunning) {
      console.log('Service de nettoyage déjà en cours...');
      return;
    }

    console.log(`🧹 Démarrage du service de nettoyage (intervalle: ${intervalMinutes}min)`);
    
    this.isRunning = true;
    
    // Première exécution immédiate
    this.runCleanup();
    
    // Puis exécution périodique
    this.cleanupInterval = setInterval(() => {
      this.runCleanup();
    }, intervalMinutes * 60 * 1000);
  }

  // Arrêter le service
  stop() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.isRunning = false;
    console.log('🛑 Service de nettoyage arrêté');
  }

  // Exécuter toutes les tâches de nettoyage
  async runCleanup() {
    if (this.lastCleanup && Date.now() - this.lastCleanup < 5 * 60 * 1000) {
      // Éviter les exécutions trop rapprochées (moins de 5 minutes)
      return;
    }

    console.log('🔄 Début du nettoyage automatique...');
    this.lastCleanup = Date.now();

    try {
      const results = await Promise.allSettled([
        this.cleanupEphemeralChannels(),
        this.cleanupExpiredBans(),
        this.cleanupExpiredMutes(),
        this.cleanupOldAuditLogs(),
        this.updateServerStats()
      ]);

      // Logger les résultats
      results.forEach((result, index) => {
        const taskNames = [
          'Salons éphémères',
          'Bannissements expirés',
          'Sourdines expirées',
          'Anciens logs d\'audit',
          'Statistiques serveur'
        ];

        if (result.status === 'fulfilled') {
          console.log(`✅ ${taskNames[index]}: ${result.value.message}`);
        } else {
          console.error(`❌ ${taskNames[index]}: ${result.reason.message}`);
        }
      });

      console.log('✨ Nettoyage automatique terminé');

    } catch (error) {
      console.error('❌ Erreur lors du nettoyage automatique:', error);
    }
  }

  // Nettoyer les salons éphémères inactifs
  async cleanupEphemeralChannels() {
    try {
      const servers = await Server.find({
        'channels.isEphemeral': true
      });

      let totalCleaned = 0;

      for (const server of servers) {
        const initialChannelCount = server.channels.length;
        server.cleanupEphemeralChannels();
        const cleanedCount = initialChannelCount - server.channels.length;
        
        if (cleanedCount > 0) {
          await server.save();
          totalCleaned += cleanedCount;

          // Logger dans l'audit
          await AuditLog.createLog({
            server: server._id,
            action: 'CHANNEL_DELETED',
            details: {
              reason: 'Nettoyage automatique - salon éphémère inactif',
              count: cleanedCount,
              automatic: true
            }
          });
        }
      }

      return {
        success: true,
        message: `${totalCleaned} salon(s) éphémère(s) supprimé(s)`
      };

    } catch (error) {
      throw new Error(`Erreur lors du nettoyage des salons éphémères: ${error.message}`);
    }
  }

  // Nettoyer les bannissements expirés
  async cleanupExpiredBans() {
    try {
      const servers = await Server.find({
        'bannedUsers.expiresAt': { $lte: new Date() }
      });

      let totalCleaned = 0;

      for (const server of servers) {
        const initialBanCount = server.bannedUsers.length;
        
        // Filtrer les bannissements expirés
        server.bannedUsers = server.bannedUsers.filter(ban => {
          if (ban.expiresAt && ban.expiresAt <= new Date()) {
            return false; // Supprimer le bannissement expiré
          }
          return true;
        });

        const cleanedCount = initialBanCount - server.bannedUsers.length;
        
        if (cleanedCount > 0) {
          await server.save();
          totalCleaned += cleanedCount;

          // Logger dans l'audit
          await AuditLog.createLog({
            server: server._id,
            action: 'MEMBER_UNBANNED',
            details: {
              reason: 'Bannissement temporaire expiré',
              count: cleanedCount,
              automatic: true
            }
          });
        }
      }

      return {
        success: true,
        message: `${totalCleaned} bannissement(s) expiré(s) supprimé(s)`
      };

    } catch (error) {
      throw new Error(`Erreur lors du nettoyage des bannissements: ${error.message}`);
    }
  }

  // Nettoyer les sourdines expirées
  async cleanupExpiredMutes() {
    try {
      const servers = await Server.find({
        'mutedUsers.expiresAt': { $lte: new Date() }
      });

      let totalCleaned = 0;

      for (const server of servers) {
        const initialMuteCount = server.mutedUsers.length;
        
        // Filtrer les sourdines expirées
        server.mutedUsers = server.mutedUsers.filter(mute => {
          if (mute.expiresAt && mute.expiresAt <= new Date()) {
            return false; // Supprimer la sourdine expirée
          }
          return true;
        });

        const cleanedCount = initialMuteCount - server.mutedUsers.length;
        
        if (cleanedCount > 0) {
          await server.save();
          totalCleaned += cleanedCount;

          // Logger dans l'audit
          await AuditLog.createLog({
            server: server._id,
            action: 'MEMBER_UNMUTED',
            details: {
              reason: 'Sourdine temporaire expirée',
              count: cleanedCount,
              automatic: true
            }
          });
        }
      }

      return {
        success: true,
        message: `${totalCleaned} sourdine(s) expirée(s) supprimée(s)`
      };

    } catch (error) {
      throw new Error(`Erreur lors du nettoyage des sourdines: ${error.message}`);
    }
  }

  // Nettoyer les anciens logs d'audit (optionnel, car ils ont déjà un TTL)
  async cleanupOldAuditLogs() {
    try {
      // Supprimer les logs plus anciens que 6 mois
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

      const result = await AuditLog.deleteMany({
        createdAt: { $lt: sixMonthsAgo }
      });

      return {
        success: true,
        message: `${result.deletedCount} ancien(s) log(s) d'audit supprimé(s)`
      };

    } catch (error) {
      throw new Error(`Erreur lors du nettoyage des logs d'audit: ${error.message}`);
    }
  }

  // Mettre à jour les statistiques des serveurs
  async updateServerStats() {
    try {
      const servers = await Server.find({});
      let updatedCount = 0;

      for (const server of servers) {
        // Compter les utilisateurs actifs (connectés dans les 24h)
        const activeUsers = server.members.filter(member => {
          return member.lastSeen && 
                 (Date.now() - member.lastSeen.getTime()) < 24 * 60 * 60 * 1000;
        }).length;

        // Compter les messages totaux
        const totalMessages = await Message.countDocuments({
          serverId: server._id,
          isDeleted: false
        });

        // Mettre à jour si nécessaire
        if (server.stats.activeUsers !== activeUsers || 
            server.stats.totalMessages !== totalMessages) {
          
          server.stats.activeUsers = activeUsers;
          server.stats.totalMessages = totalMessages;
          
          await server.save();
          updatedCount++;
        }
      }

      return {
        success: true,
        message: `${updatedCount} serveur(s) mis à jour`
      };

    } catch (error) {
      throw new Error(`Erreur lors de la mise à jour des statistiques: ${error.message}`);
    }
  }

  // Nettoyage manuel d'un serveur spécifique
  async cleanupServer(serverId, options = {}) {
    try {
      const server = await Server.findById(serverId);
      if (!server) {
        throw new Error('Serveur non trouvé');
      }

      const results = {};
      const {
        ephemeralChannels = true,
        expiredBans = true,
        expiredMutes = true,
        oldMessages = false,
        messageDays = 30
      } = options;

      // Nettoyer les salons éphémères
      if (ephemeralChannels) {
        const initialChannels = server.channels.length;
        server.cleanupEphemeralChannels();
        results.ephemeralChannels = initialChannels - server.channels.length;
      }

      // Nettoyer les bannissements expirés
      if (expiredBans) {
        const initialBans = server.bannedUsers.length;
        server.bannedUsers = server.bannedUsers.filter(ban => {
          return !ban.expiresAt || ban.expiresAt > new Date();
        });
        results.expiredBans = initialBans - server.bannedUsers.length;
      }

      // Nettoyer les sourdines expirées
      if (expiredMutes) {
        const initialMutes = server.mutedUsers.length;
        server.mutedUsers = server.mutedUsers.filter(mute => {
          return !mute.expiresAt || mute.expiresAt > new Date();
        });
        results.expiredMutes = initialMutes - server.mutedUsers.length;
      }

      await server.save();

      // Nettoyer les anciens messages si demandé
      if (oldMessages) {
        const cutoffDate = new Date(Date.now() - messageDays * 24 * 60 * 60 * 1000);
        const deleteResult = await Message.deleteMany({
          serverId: serverId,
          createdAt: { $lt: cutoffDate },
          isPinned: false
        });
        results.oldMessages = deleteResult.deletedCount;
      }

      return {
        success: true,
        results,
        message: 'Nettoyage du serveur terminé avec succès'
      };

    } catch (error) {
      throw new Error(`Erreur lors du nettoyage du serveur: ${error.message}`);
    }
  }

  // Obtenir le statut du service
  getStatus() {
    return {
      isRunning: this.isRunning,
      lastCleanup: this.lastCleanup,
      nextCleanup: this.cleanupInterval ? 
        new Date(this.lastCleanup + (15 * 60 * 1000)) : null
    };
  }
}

// Export du singleton
module.exports = new CleanupService();