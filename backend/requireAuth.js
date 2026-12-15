const jwt = require('jsonwebtoken');

// Builds the middleware that blocks a route unless a valid
// "Authorization: Bearer <token>" header is sent.
module.exports = function makeRequireAuth(pool) {
  return async function requireAuth(req, res, next) {
    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ error: 'Server is not configured for login' });
    }
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Not logged in' });
    }

    let user;
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const result = await pool.query(
        'SELECT id, name, email, role FROM users WHERE id = $1',
        [payload.id]
      );
      user = result.rows[0];
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    if (!user) {
      return res.status(401).json({ error: 'Account no longer exists' });
    }
    req.user = user;
    next();
  };
};