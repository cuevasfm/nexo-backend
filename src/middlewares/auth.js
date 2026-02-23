const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
    // Obtener token del header
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
        return res.status(403).json({ status: 'error', message: 'No token provided' });
    }

    // Formato esperado: "Bearer <token>"
    const token = authHeader.split(' ')[1];
    if (!token) {
        return res.status(403).json({ status: 'error', message: 'Malformed authorization header' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded; // { id, rol, iat, exp }
        next();
    } catch (err) {
        return res.status(401).json({ status: 'error', message: 'Unauthorized! Token is invalid or expired' });
    }
};

const verifyAdmin = (req, res, next) => {
    if (req.user && req.user.rol === 'Admin') {
        next();
    } else {
        return res.status(403).json({ status: 'error', message: 'Require Admin Role!' });
    }
};

module.exports = {
    verifyToken,
    verifyAdmin
};
