import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Middleware to authenticate JWT token
const auth = async (req, res, next) => {
    // Get token from HTTP-only cookie
    const token = req.cookies && req.cookies.token;

    // Check if token exists
    if (!token) {
        return res.status(401).json({ error: 'No token, authorization denied' });
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        return res.status(401).json({ error: 'Token is not valid' });
    }

    try {
        // The token only proves identity. Role, station and approval are read from the
        // database so that deleting or changing a user takes effect immediately.
        const user = await User.findById(decoded.id).select(
            'username role station approvalStatus passwordChangedAt'
        );
        // Token times are in whole seconds
        const changedAt = Math.floor((user?.passwordChangedAt ?? 0) / 1000);
        if (!user || decoded.iat < changedAt) {
            return res.status(401).json({ error: 'Token is not valid' });
        }

        req.user = {
            id: user._id.toString(),
            username: user.username,
            role: user.role,
            station: user.station || null,
            approvalStatus: user.approvalStatus
        };
        next();
    } catch (error) {
        next(error);
    }
};

export default auth;
