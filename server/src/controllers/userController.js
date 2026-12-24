import User from '../models/User.js';
import { compare } from 'bcryptjs';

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
    const allowedFields = ['firstName', 'lastName', 'username', 'email'];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }
    const user = await User.findByIdAndUpdate(req.user.id, updates, { returnDocument: 'after', runValidators: true }).select('-password');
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
      return res.status(400).json({ success: false, data: null, message: 'Current password is incorrect' });
    }
    user.password = newPassword;
    await user.save();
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
      return res.status(403).json({ success: false, data: null, message: 'Only a superadmin can delete admin accounts' });
    }
    await user.deleteOne();
    res.json({ success: true, data: null, message: 'User deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve or reject a driver
// @route   PUT /api/users/:id/approval
// @access  Admin/SuperAdmin
const setDriverApproval = async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ success: false, data: null, message: 'Status must be approved or rejected' });
    }
    const driver = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'driver' },
      { approvalStatus: status },
      { returnDocument: 'after' }
    ).select('-password');
    if (!driver) {
      return res.status(404).json({ success: false, data: null, message: 'Driver not found' });
    }
    res.json({ success: true, data: driver, message: `Driver ${status}` });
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
  setDriverApproval
};
