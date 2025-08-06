// Configuration de la base de données MongoDB locale
const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // URI MongoDB local par défaut
    const mongoURI = process.env.MONGODB_URI || 'mongodb://0.0.0.0:27017/WeChat';
    
    const conn = await mongoose.connect(mongoURI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log(`✅ MongoDB connecté: ${conn.connection.host}`);
    
    // Événements de connexion
    mongoose.connection.on('error', (err) => {
      console.error('❌ Erreur MongoDB:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('🔌 MongoDB déconnecté');
    });

    // Fermeture propre lors de l'arrêt du processus
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('🔒 Connexion MongoDB fermée suite à l\'arrêt de l\'application');
      process.exit(0);
    });

  } catch (error) {
    console.error('❌ Erreur de connexion MongoDB:', error.message);
    // Réessayer la connexion après 5 secondes
    setTimeout(connectDB, 5000);
  }
};

module.exports = connectDB;