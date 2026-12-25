import express from 'express';
import { body, param } from 'express-validator';
import { createLine, deleteLine, getAllLines, updateLine } from '../controllers/lineController.js';
import auth from '../middleware/auth.js';
import { authorizeRoles } from '../middleware/authorize.js';
import { validate } from '../utils.js';

const router = express.Router();

const superadminOnly = [auth, authorizeRoles('superadmin')];
const validId = param('id', 'Invalid line ID').isMongoId();
const validFare = body('fare', 'Fare must be a positive number').isFloat({ gt: 0 }).toFloat();

router.get('/', getAllLines);
router.post(
    '/',
    superadminOnly,
    body(['stationA', 'stationB'], 'Two stations are required').isString().trim().notEmpty(),
    validFare,
    validate,
    createLine
);
router.put('/:id', superadminOnly, validId, validFare, validate, updateLine);
router.delete('/:id', superadminOnly, validId, validate, deleteLine);

export default router;
