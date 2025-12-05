const config = require('../config');
const { verifyAccessToken } = require('../lib/jwt');

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({
      success: false,
      error: { code: 'UNAUTHORIZED', message: 'Missing access token' }
    });
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.user_id,
      tenantId: payload.tenant_id,
      role: payload.role,
      permissions: payload.permissions || []
    };
    next();
  } catch (err) {
    return res.status(401).json({
      success: false,
      error: { code: 'INVALID_TOKEN', message: 'Invalid or expired access token' }
    });
  }
}

function requireRole(allowedRoles) {
  return function (req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authenticated' }
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Insufficient role' }
      });
    }
    next();
  };
}

function forbidSuperAdmin(req, res, next) {
  if (req.user && req.user.role === 'SUPER_ADMIN') {
    return res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'SUPER_ADMIN cannot access CRM modules'
      }
    });
  }
  next();
}

module.exports = {
  authMiddleware,
  requireRole,
  forbidSuperAdmin
};
