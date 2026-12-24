import { randomInt } from 'crypto';
import { validationResult } from 'express-validator';
import User from './models/User.js';

// `code` lets the client show a translated message for errors users commonly meet
export const fail = (res, status, message, code) =>
    res.status(status).json({ success: false, data: null, message, code });

// Runs after express-validator checks and rejects the request if any of them failed
export const validate = (req, res, next) => {
    const errors = validationResult(req);
    if (errors.isEmpty()) return next();
    return fail(res, 400, errors.array()[0].msg);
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
