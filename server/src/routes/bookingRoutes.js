import express from 'express';
import { body, param } from 'express-validator';
import {
    answerPickup,
    cancelBooking,
    createBooking,
    getMyBookings
} from '../controllers/bookingController.js';
import auth from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validate, validLocation } from '../utils.js';

const router = express.Router();

router.post(
    '/',
    auth,
    authorizeRoles('passenger'),
    body(['departureStation', 'arrivalStation'], 'Departure and arrival stations are required')
        .isString()
        .notEmpty(),
    body('seats', 'Seats must be a number of 1 or more').isInt({ min: 1 }).toInt(),
    validLocation('pickup'),
    body('pickup.address', 'A pickup address is required')
        .if(body('pickup').isObject())
        .isString()
        .trim()
        .isLength({ min: 1, max: 200 }),
    validate,
    createBooking
);
router.get('/mine', auth, authorizeRoles('passenger'), getMyBookings);
router.post(
    '/:id/cancel',
    auth,
    param('id', 'Invalid booking ID').isMongoId(),
    validate,
    cancelBooking
);

router.post(
    '/:id/pickup',
    auth,
    param('id', 'Invalid booking ID').isMongoId(),
    body('accept', 'Accept must be true or false').isBoolean({ strict: true }),
    validate,
    answerPickup
);

export default router;
