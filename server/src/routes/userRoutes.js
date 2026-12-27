import { Router } from 'express';
import {
    getAllUsers,
    getUserById,
    updateProfile,
    changePassword,
    deleteUser,
    getDrivers,
    setDriverApproval
} from '../controllers/userController.js';
import { body, param } from 'express-validator';
import auth from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validate } from '../utils.js';

const router = Router();

// Admin: Get all users
router.get('/', auth, authorizeRoles('admin', 'superadmin'), getAllUsers);

// Admin: Get all drivers (must come before /:id)
router.get('/drivers', auth, authorizeRoles('admin', 'superadmin'), getDrivers);

// Admin: Get user by ID
router.get('/:id', auth, authorizeRoles('admin', 'superadmin'), getUserById);

// Private: Update own profile
router.put(
    '/profile',
    auth,
    body(['firstName', 'lastName', 'username', 'phone'], 'Please fill in every field')
        .optional()
        .isString()
        .trim()
        .notEmpty(),
    body('email', 'Please include a valid email').optional().isEmail(),
    validate,
    updateProfile
);

// Private: Change own password
router.put(
    '/password',
    auth,
    body('currentPassword', 'Current password is required').isString().notEmpty(),
    body('newPassword', 'Password must be 6+ characters').isString().isLength({ min: 6 }),
    validate,
    changePassword
);

// Admin: Approve or reject a driver
const isApproval = body('status').equals('approved');
router.put(
    '/:id/approval',
    auth,
    authorizeRoles('admin', 'superadmin'),
    param('id', 'Invalid user ID').isMongoId(),
    body('status', 'Status must be approved or rejected').isIn(['approved', 'rejected']),
    body('seats', 'Passenger seats must be between 1 and 29')
        .if(isApproval)
        .isInt({ min: 1, max: 29 })
        .toInt(),
    body('lines', 'Choose between 1 and 3 lines').if(isApproval).isArray({ min: 1, max: 3 }),
    body('lines.*', 'Invalid line ID').if(isApproval).isMongoId(),
    validate,
    setDriverApproval
);

// Admin: Delete user by ID
router.delete('/:id', auth, authorizeRoles('admin', 'superadmin'), deleteUser);

export default router;
