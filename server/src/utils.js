import { randomInt } from 'crypto';
import { body, validationResult } from 'express-validator';
import jwt from 'jsonwebtoken';
import User from './models/User.js';

// `code` lets the client show a translated message for errors users commonly meet
export const fail = (res, status, message, code) =>
    res.status(status).json({ success: false, data: null, message, code });

const SESSION_DAYS = 7;

// Starts a session: the token is kept in a cookie that scripts on the page cannot read
export const setAuthCookie = (res, user) => {
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
        expiresIn: `${SESSION_DAYS}d`
    });
    res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000
    });
};

// Runs after express-validator checks and rejects the request if any of them failed
export const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (errors.isEmpty()) return next();
    return fail(res, 400, errors.array()[0].msg);
};

// Optional { latitude, longitude } object in the request body
export const validLocation = (field, { nullable = false } = {}) => [
    body(field, 'Invalid location')
        .optional({ values: nullable ? 'null' : 'undefined' })
        .isObject(),
    body(`${field}.latitude`, 'Invalid latitude')
        .if(body(field).isObject())
        .isFloat({ min: -90, max: 90 })
        .toFloat(),
    body(`${field}.longitude`, 'Invalid longitude')
        .if(body(field).isObject())
        .isFloat({ min: -180, max: 180 })
        .toFloat()
];

// Great-circle distance between two { latitude, longitude } points
export const distanceInKm = (a, b) => {
    const rad = (degrees) => (degrees * Math.PI) / 180;
    const h =
        Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 +
        Math.cos(rad(a.latitude)) *
            Math.cos(rad(b.latitude)) *
            Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
};

export const isDuplicateKeyError = (error) => error?.code === 11000;

// Station admins run the queue of their station. Drivers run it themselves where there is no admin.
export const canManageQueue = async (user, station) => {
    if (user.role === 'superadmin') return true;
    if (user.role === 'admin') return user.station === station;
    if (user.role === 'driver') {
        return (
            user.approvalStatus === 'approved' && !(await User.exists({ role: 'admin', station }))
        );
    }
    return false;
};

// Short code shown on the ticket, without characters that are easily confused (0/O, 1/I)
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const createTicketCode = () =>
    Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
