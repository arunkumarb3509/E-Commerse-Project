const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../../../Configurations/jwt');

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const tokenMatch = authHeader.match(/^Bearer\s+(\S+)$/i);

  if (!tokenMatch) {
    return res.status(401).json({ message: 'Authentication required. No token provided.' });
  }

  let decoded;
  try {
    decoded = jwt.verify(tokenMatch[1], getJwtSecret());
  } catch (error) {
    if (error.code === 'JWT_CONFIG_MISSING') {
      return res.status(500).json({ message: 'Authentication is not configured' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Session expired. Please sign in again.' });
    }
    return res.status(401).json({ message: 'Invalid authentication token' });
  }

  if (
    decoded.purpose !== 'session' ||
    !Number.isInteger(decoded.id) ||
    typeof decoded.email !== 'string'
  ) {
    return res.status(401).json({ message: 'Invalid token payload' });
  }

  req.userId = decoded.id;
  req.email = decoded.email;
  req.customerType = (decoded.customerType || '').toLowerCase();

  next();
};

const requireRole = (...allowedRoles) => {
  const normalized = allowedRoles.map((r) => r.toLowerCase());
  return (req, res, next) => {
    if (!req.userId || !req.customerType) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    if (!normalized.includes(req.customerType)) {
      return res.status(403).json({ message: 'Access denied. Insufficient permissions.' });
    }
    next();
  };
};

const requireSeller = requireRole('seller');
const requireCustomer = requireRole('customer');

const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const tokenMatch = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!tokenMatch) {
    return next();
  }
  try {
    const decoded = jwt.verify(tokenMatch[1], getJwtSecret());
    if (
      decoded &&
      decoded.purpose === 'session' &&
      Number.isInteger(decoded.id) &&
      typeof decoded.email === 'string'
    ) {
      req.userId = decoded.id;
      req.email = decoded.email;
      req.customerType = (decoded.customerType || '').toLowerCase();
    }
  } catch {
    // Guest fallback when token is missing, invalid, or expired on optional endpoints
  }
  next();
};

module.exports = {
  verifyToken,
  optionalAuth,
  requireRole,
  requireSeller,
  requireCustomer,
};
