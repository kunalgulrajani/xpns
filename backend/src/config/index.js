require('dotenv').config();

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET;

if (
  nodeEnv === 'production' &&
  (!jwtSecret || jwtSecret === 'dev-fallback-secret' || jwtSecret.length < 16)
) {
  throw new Error(
    'A strong JWT_SECRET environment variable (at least 16 characters) is required in production'
  );
}

module.exports = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/xpns',
  jwtSecret: jwtSecret || 'dev-only-local-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  nodeEnv,
  corsOrigin:
    process.env.CORS_ORIGIN ||
    'http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000,http://127.0.0.1:5173',
};
