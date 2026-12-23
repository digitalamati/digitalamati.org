'use strict';

exports.port = process.env.PORT || 3000;
exports.mongodb = {
  uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/drywall'
};
exports.companyName = 'The Digital Amati Project';
exports.projectName = 'Digital Amati';
exports.systemEmail = process.env.SYSTEM_EMAIL || '';
exports.cryptoKey = process.env.CRYPTO_KEY;
if (!exports.cryptoKey) {
  throw new Error('CRYPTO_KEY is required');
}
// Proxies in front of this app (edge Caddy, dz-core Caddy).
exports.trustProxy = parseInt(process.env.TRUST_PROXY || '0', 10);
exports.newUserNotify = process.env.NEW_USER_NOTIFY || '';
exports.loginAttempts = {
  forIp: parseInt(process.env.LOGIN_ATTEMPTS_PER_IP || '50', 10),
  forIpAndUser: 7,
  logExpiration: '20m'
};
exports.requireAccountVerification = false;
exports.smtp = {
  from: {
    name: process.env.SMTP_FROM_NAME || exports.projectName +' Service',
    address: process.env.SMTP_FROM_ADDRESS || ''
  },
  // Email is off until a host is set.
  credentials: {
    user: process.env.SMTP_USERNAME || '',
    password: process.env.SMTP_PASSWORD || '',
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '465', 10)
  }
};
exports.oauth = {
  twitter: {
    key: process.env.TWITTER_OAUTH_KEY || '',
    secret: process.env.TWITTER_OAUTH_SECRET || ''
  },
  facebook: {
    key: process.env.FACEBOOK_OAUTH_KEY || '',
    secret: process.env.FACEBOOK_OAUTH_SECRET || ''
  },
  github: {
    key: process.env.GITHUB_OAUTH_KEY || '',
    secret: process.env.GITHUB_OAUTH_SECRET || ''
  },
  google: {
    key: process.env.GOOGLE_OAUTH_KEY || '',
    secret: process.env.GOOGLE_OAUTH_SECRET || ''
  },
  tumblr: {
    key: process.env.TUMBLR_OAUTH_KEY || '',
    secret: process.env.TUMBLR_OAUTH_SECRET || ''
  }
};
