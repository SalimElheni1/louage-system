import express from 'express';
import { body, param } from 'express-validator';
import {
    addStationBooking,
    cancelTrip,
    departTrip,
    getMyTrips,
    getQueue,
    getStationQueue,
    getTripById,
    joinQueue,
    loadManagedTrip
} from '../controllers/tripController.js';
import auth from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validate } from '../utils.js';

const router = express.Router();

const validId = param('id', 'Invalid trip ID').isMongoId();
const managedTrip = [auth, validId, validate, loadManagedTrip];

router.get('/', getQueue);

// These must come before /:id, which would otherwise treat their names as an ID
router.get('/my-trips', auth, authorizeRoles('driver'), getMyTrips);
router.get('/station', auth, authorizeRoles('admin', 'superadmin'), getStationQueue);

router.get('/:id', validId, validate, getTripById);

router.post(
    '/',
    auth,
    body('line', 'A valid line is required').isMongoId(),
    body('departureStation', 'Departure station is required').isString().notEmpty(),
    body('driver', 'Invalid driver ID').optional().isMongoId(),
    validate,
    joinQueue
);
router.post('/:id/depart', managedTrip, departTrip);
router.post('/:id/cancel', managedTrip, cancelTrip);
router.post(
    '/:id/bookings',
    managedTrip,
    body('seats', 'Seats must be a number of 1 or more').isInt({ min: 1 }).toInt(),
    body('passengerName', 'Passenger name is too long')
        .optional()
        .isString()
        .trim()
        .isLength({ max: 80 }),
    validate,
    addStationBooking
);

export default router;
