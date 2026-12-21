const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const logger = require('../utils/logger');

/**
 * Hybrid Database Adapter:
 * - Uses MongoDB Atlas (via Mongoose) when DB_URI / MONGODB_URI is configured.
 * - Falls back to local JSON files (backend/data/*.json) when no DB_URI is set.
 */

const getDbUri = () => process.env.DB_URI || process.env.MONGODB_URI || '';

const isMongoEnabled = () => Boolean(getDbUri());

const isMongoConnected = () => mongoose.connection.readyState === 1;

const connectDB = async () => {
  const uri = getDbUri();
  if (!uri) {
    logger.info('DB_URI not set — running with local JSON file storage.');
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    return true;
  }

  try {
    await mongoose.connect(uri);
    logger.info('Connected to MongoDB Atlas successfully.');
    return true;
  } catch (err) {
    logger.error('MongoDB connection error', { error: err.message });
    throw err;
  }
};

const getFilePath = (fileName) => path.join(__dirname, '..', 'data', fileName);

const readData = (fileName) => {
  try {
    const file = getFilePath(fileName);
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, JSON.stringify([]));
      return [];
    }
    const data = fs.readFileSync(file, 'utf8');
    return JSON.parse(data || '[]');
  } catch (err) {
    console.error(`Error reading ${fileName}:`, err.message);
    return [];
  }
};

const writeData = (fileName, data) => {
  try {
    const file = getFilePath(fileName);
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error(`Error writing ${fileName}:`, err.message);
    return false;
  }
};

module.exports = {
  connectDB,
  isMongoEnabled,
  isMongoConnected,
  readData,
  writeData
};
