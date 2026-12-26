const dns = require('dns');
const mongoose = require('mongoose');

let memoryServer = null;

/**
 * Connects to MongoDB using MONGO_URI from environment variables.
 * Uses a 10s selection timeout and public DNS resolvers for Atlas (mongodb+srv://)
 * clusters to prevent Windows Node.js c-ares querySrv ECONNREFUSED errors.
 * In development, if a local MongoDB URI (127.0.0.1/localhost) is unreachable,
 * falls back to an embedded MongoDB server via mongodb-memory-server.
 */
const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smart_electricity_grid';
  const isAtlas = mongoUri.startsWith('mongodb+srv://');

  if (isAtlas) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: isAtlas ? 10000 : 3000,
    });
    console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    const allowFallback =
      !isAtlas &&
      process.env.NODE_ENV !== 'production' &&
      process.env.DISABLE_MEMORY_DB !== 'true';

    if (!allowFallback) {
      console.error(`[MongoDB] Connection Error: ${error.message}`);
      throw error;
    }

    console.warn(
      `[MongoDB] No external MongoDB reachable at ${mongoUri} (${error.message}). Starting embedded MongoDB instance for local run...`
    );

    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: { dbName: 'smart_electricity_grid' },
    });
    const embeddedUri = memoryServer.getUri();
    const conn = await mongoose.connect(embeddedUri);
    console.log(`[MongoDB] Embedded instance ready: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  }
};

module.exports = connectDB;
