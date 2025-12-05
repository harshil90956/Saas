require('dotenv').config();

const config = {
  env: process.env.NODE_ENV || 'development',
  port: process.env.PORT || 4000,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret',
  jwtAccessTtlSeconds: 15 * 60,
  jwtRefreshTtlSeconds: 7 * 24 * 60 * 60,
  pg: {
    connectionString: process.env.DATABASE_URL
  },
  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379'
  },
  email: {
    provider: process.env.EMAIL_PROVIDER || 'resend',
    apiKey: process.env.EMAIL_API_KEY || '',
    fromAddress: process.env.EMAIL_FROM_ADDRESS || 'no-reply@example.com'
  },
  featureFlags: {
    managerCanCreateUnits: process.env.FEATURE_MANAGER_CAN_CREATE_UNITS === 'true',
    emailEnabled: process.env.FEATURE_EMAIL_ENABLED !== 'false',
    smsEnabled: false
  }
};

module.exports = config;
