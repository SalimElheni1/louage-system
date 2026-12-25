import Line from '../models/Line.js';
import Trip from '../models/Trip.js';
import User from '../models/User.js';
import { compare } from 'bcryptjs';
import { fail, setAuthCookie } from '../utils.js';

const removeFromQueue = (driverId) =>
    Trip.updateMany(
        { driver: driverId, status: 'queued' },
        { $set: { status: 'cancelled' }, $unset: { 'bookings.$[].pickup': 1 } }
    );

// @desc    Get all users (admin only)
// @route   GET /api/users/
// @access  Admin/SuperAdmin
const getAllUsers = async (req, res, next) => {
    try {
        const users = await User.find().select('-password');
        res.json({ success: true, data: users, message: 'Users fetched successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Get user by ID
// @route   GET /api/users/:id
// @access  Private
const getUserById = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id).select('-password');
        if (!user) {
            return res.status(404).json({ success: false, data: null, message: 'User not found' });
        }
        res.json({ success: true, data: user, message: 'User fetched successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Update own profile
// @route   PUT /api/users/profile
// @access  Private
const updateProfile = async (req, res, next) => {
    try {
        const allowedFields = ['firstName', 'lastName', 'username', 'email', 'phone'];
        const updates = {};
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }
        const user = await User.findByIdAndUpdate(req.user.id, updates, {
            returnDocument: 'after',
            runValidators: true
        }).select('-password');
        if (!user) {
            return res.status(404).json({ success: false, data: null, message: 'User not found' });
        }
        res.json({ success: true, data: user, message: 'Profile updated successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Change own password
// @route   PUT /api/users/password
// @access  Private
const changePassword = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ success: false, data: null, message: 'User not found' });
        }
        const { currentPassword, newPassword } = req.body;
        const isMatch = await compare(currentPassword, user.password);
        if (!isMatch) {
            return res
                .status(400)
                .json({ success: false, data: null, message: 'Current password is incorrect' });
        }
        user.password = newPassword;
        await user.save();
        setAuthCookie(res, user); // The change ended every session, so this one needs a new token
        res.json({ success: true, data: null, message: 'Password updated successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete user by ID (admin only)
// @route   DELETE /api/users/:id
// @access  Admin/SuperAdmin
const deleteUser = async (req, res, next) => {
    try {
        const user = await User.findById(req.params.id);
        if (!user) {
            return res.status(404).json({ success: false, data: null, message: 'User not found' });
        }
        if (req.user.role !== 'superadmin' && ['admin', 'superadmin'].includes(user.role)) {
            return res.status(403).json({
                success: false,
                data: null,
                message: 'Only a superadmin can delete admin accounts'
            });
        }
        await user.deleteOne();
        if (user.role === 'driver') await removeFromQueue(user._id);
        res.json({ success: true, data: null, message: 'User deleted successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Get all drivers with their vehicle and lines
// @route   GET /api/users/drivers
// @access  Admin/SuperAdmin
const getDrivers = async (req, res, next) => {
    try {
        const drivers = await User.find({ role: 'driver' })
            .select('-password')
            .sort({ createdAt: 1 });
        res.json({ success: true, data: drivers, message: 'Drivers fetched successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Approve a driver for a number of seats and up to 3 lines, or reject them
// @route   PUT /api/users/:id/approval
// @access  Admin/SuperAdmin
const setDriverApproval = async (req, res, next) => {
    try {
        const { status, seats } = req.body;
        const driver = await User.findOne({ _id: req.params.id, role: 'driver' }).populate(
            'driverDetails.lines'
        );
        if (!driver) return fail(res, 404, 'Driver not found');

        // Station admins only decide on drivers and lines that serve their own station
        const isForeign = (line) => req.user.role === 'admin' && !line.serves(req.user.station);
        if (driver.approvalStatus === 'approved' && driver.driverDetails.lines?.some(isForeign)) {
            return fail(
                res,
                403,
                'This driver also serves other stations, only a superadmin can change them'
            );
        }

        let changes = { approvalStatus: 'rejected' };
        if (status === 'approved') {
            const lineIds = [...new Set(req.body.lines)];
            const lines = await Line.find({ _id: { $in: lineIds } });
            if (lines.length !== lineIds.length) return fail(res, 400, 'Unknown line');
            if (lines.some(isForeign)) {
                return fail(res, 403, 'You can only assign lines of your own station');
            }
            changes = {
                approvalStatus: 'approved',
                'driverDetails.seats': seats,
                'driverDetails.lines': lineIds
            };
        }

        const updated = await User.findByIdAndUpdate(driver._id, changes, {
            returnDocument: 'after'
        }).select('-password');
        if (status === 'rejected') await removeFromQueue(driver._id);
        res.json({ success: true, data: updated, message: `Driver ${status}` });
    } catch (error) {
        next(error);
    }
};

export {
    getAllUsers,
    getUserById,
    updateProfile,
    changePassword,
    deleteUser,
    getDrivers,
    setDriverApproval
};
