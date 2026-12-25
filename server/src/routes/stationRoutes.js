import express from 'express';
import { body, param } from 'express-validator';
import {
    addStationAdmin,
    createStation,
    deleteStation,
    getAllStations,
    getStationById,
    removeStationAdmin,
    updateStation
} from '../controllers/stationController.js';
import auth from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validate, validLocation } from '../utils.js';

const router = express.Router();

const superadminOnly = [auth, authorizeRoles('superadmin')];
const validId = param('id', 'Invalid station ID').isMongoId();
const validName = () => body('name', 'Station name is required').isString().trim().notEmpty();
// null removes the location
const validStationLocation = validLocation('location', { nullable: true });

// Public routes
router.get('/', getAllStations);
router.get('/:id', validId, validate, getStationById);

// Protected routes
router.post('/', superadminOnly, validName(), validStationLocation, validate, createStation);
router.put(
    '/:id',
    auth,
    authorizeRoles('admin', 'superadmin'),
    validId,
    validName().optional(),
    body('online', 'Online must be true or false').optional().isBoolean({ strict: true }),
    validStationLocation,
    validate,
    updateStation
);
router.delete('/:id', superadminOnly, validId, validate, deleteStation);
router.post(
    '/:id/admins',
    superadminOnly,
    validId,
    body('email', 'Please include a valid email').isEmail(),
    validate,
    addStationAdmin
);
router.delete(
    '/:id/admins/:userId',
    superadminOnly,
    validId,
    param('userId', 'Invalid user ID').isMongoId(),
    validate,
    removeStationAdmin
);

export default router;
