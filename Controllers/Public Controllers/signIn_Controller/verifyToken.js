const jwt = require('jsonwebtoken');
const { getJwtSecret } = require('../../../Configurations/jwt');

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const tokenMatch = authHeader.match(/^Bearer\s+(\S+)$/i);

  if (!tokenMatch) return res.status(403).json({ message: 'No token provided' });

  let decoded;
  try {
    decoded = jwt.verify(tokenMatch[1], getJwtSecret());
  } catch (error) {
    if (error.code === 'JWT_CONFIG_MISSING') {
      return res.status(500).json({ message: 'Authentication is not configured' });
    }
    return res.status(401).json({ message: 'Invalid token' });
  }

  if (
    decoded.purpose !== 'session' ||
    !Number.isInteger(decoded.id) ||
    typeof decoded.email !== 'string'
  ) {
    return res.status(401).json({ message: 'Invalid token' });
  }

  req.userId = decoded.id;
  req.email = decoded.email;
  req.customerType = decoded.customerType;

  next();
};

module.exports = { verifyToken };
