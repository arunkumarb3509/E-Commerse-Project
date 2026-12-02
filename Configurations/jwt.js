const { createHash } = require('crypto');

const getJwtSecret = () => {
  const { JWT_SECRET } = process.env;

  if (!JWT_SECRET || JWT_SECRET.length < 32) {
    const error = new Error('JWT_SECRET must be configured with at least 32 characters');
    error.code = 'JWT_CONFIG_MISSING';
    throw error;
  }

  return JWT_SECRET;
};

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

module.exports = {
  getJwtSecret,
  hashToken,
};
