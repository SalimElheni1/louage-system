import Line from '../models/Line.js';
import Station from '../models/Station.js';
import Trip from '../models/Trip.js';
import User from '../models/User.js';
import { fail, isDuplicateKeyError } from '../utils.js';

// @desc    Get all lines
// @route   GET /api/lines
// @access  Public
export const getAllLines = async (req, res, next) => {
    try {
        const lines = await Line.find().sort({ stationA: 1, stationB: 1 });
        res.json({ success: true, data: lines, message: 'Lines fetched successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Create a line between two existing stations
// @route   POST /api/lines
// @access  Superadmin
export const createLine = async (req, res, next) => {
    try {
        const { stationA, stationB, fare } = req.body;
        if (stationA === stationB) return fail(res, 400, 'A line needs two different stations');
        if ((await Station.countDocuments({ name: { $in: [stationA, stationB] } })) !== 2) {
            return fail(res, 400, 'Both stations must exist');
        }
        const line = await Line.create({ stationA, stationB, fare });
        res.status(201).json({ success: true, data: line, message: 'Line created successfully' });
    } catch (error) {
        if (isDuplicateKeyError(error)) return fail(res, 409, 'This line already exists');
        next(error);
    }
};

// @desc    Change the fare of a line (louages already in the queue keep their price)
// @route   PUT /api/lines/:id
// @access  Superadmin
export const updateLine = async (req, res, next) => {
    try {
        const line = await Line.findByIdAndUpdate(
            req.params.id,
            { fare: req.body.fare },
            { returnDocument: 'after' }
        );
        if (!line) return fail(res, 404, 'Line not found');
        res.json({ success: true, data: line, message: 'Line updated successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete a line
// @route   DELETE /api/lines/:id
// @access  Superadmin
export const deleteLine = async (req, res, next) => {
    try {
        if (await Trip.exists({ line: req.params.id, status: 'queued' })) {
            return fail(res, 409, 'This line still has louages in its queue');
        }
        const line = await Line.findByIdAndDelete(req.params.id);
        if (!line) return fail(res, 404, 'Line not found');
        await User.updateMany(
            { 'driverDetails.lines': line._id },
            { $pull: { 'driverDetails.lines': line._id } }
        );
        res.json({ success: true, data: null, message: 'Line deleted successfully' });
    } catch (error) {
        next(error);
    }
};
