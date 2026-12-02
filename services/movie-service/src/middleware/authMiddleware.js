const jwt = require("jsonwebtoken");

function authenticateToken(allowedRoles = []) {
  return (req, res, next) => {

    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ message: "Token missing" });

    const secret = process.env.ACCESS_TOKEN

    jwt.verify(token, secret, (err, user) => {
      if (err) {
        console.log("JWT verification failed:", err);
        return res.status(403).json({ message: "Invalid token" });
      }

      req.user = user;

      const userRole = (user.role || "").toUpperCase();
      const allowed = allowedRoles.map(r => r.toUpperCase());

      if (allowed.length && !allowed.includes(userRole)) {
        return res.status(403).json({ message: "Access denied: insufficient role" });
      }

      next();
    });
  };
}

module.exports = authenticateToken;
