export default () => ({
  port: parseInt(process.env.PORT ?? '5000', 10),
  // Proxies in front of the app. Without it, every visitor behind the host's
  // proxy has the same IP, so rate limits are shared by everyone.
  trustProxyHops: parseInt(process.env.TRUST_PROXY_HOPS ?? '0', 10) || 0,
  nodeEnv: process.env.NODE_ENV ?? 'development',
  mongoUrl: process.env.MONGO_URL,
  // For the System page only. 512 is the free MongoDB Atlas plan; 0 means no limit.
  databaseSizeLimitMb: parseInt(process.env.DATABASE_SIZE_LIMIT_MB || '512', 10),
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? process.env.JWT_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? `${process.env.JWT_SECRET}_refresh`,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '30d',
  },
  corsOrigins: (process.env.CORS_ORIGINS ?? '').split(',').filter(Boolean),
  frontendBaseUrl: process.env.FRONTEND_BASE_URL ?? 'http://localhost:3000',
  mail: {
    provider: process.env.MAIL_PROVIDER,
    brevoApiKey: process.env.BREVO_API_KEY,
    fromEmail: process.env.MAIL_FROM_EMAIL,
    fromName: process.env.MAIL_FROM_NAME,
    demoRequestTo: process.env.DEMO_REQUEST_EMAIL,
    dailySummaryLimit: parseInt(process.env.DAILY_SUMMARY_EMAIL_LIMIT || '200', 10),
  },
  // Delivery photos. Without all three, nobody can add one.
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  // Unset: errors are only in the log.
  sentryDsn: process.env.SENTRY_DSN,
  firebase: {
    serviceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
  },
  // DPDP field-level encryption (common/crypto). Required in every
  // environment: CryptoModule refuses to boot without them.
  pii: {
    keysJson: process.env.PII_ENCRYPTION_KEYS,
    activeKeyId: process.env.PII_ENCRYPTION_ACTIVE_KEY_ID,
    blindIndexKey: process.env.PII_BLIND_INDEX_KEY,
  },
});
