import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const UserSchema = new mongoose.Schema({
    firstName: {
        type: String,
        required: true,
        trim: true
    },
    lastName: {
        type: String,
        required: true,
        trim: true
    },
    username: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        match: [/.+@.+\..+/, 'Please enter a valid email']
    },
    password: {
        type: String,
        required: true,
        minlength: 6
    },
    // Sessions started before this moment are no longer valid
    passwordChangedAt: { type: Date },
    phone: {
        type: String,
        required: true,
        trim: true
    },
    role: {
        type: String,
        enum: ['driver', 'passenger', 'admin', 'superadmin'],
        default: 'passenger'
    },
    station: {
        type: String,
        required: function () {
            return this.role === 'admin';
        },
        trim: true
    },
    // Drivers must be approved by an admin before they can manage trips
    approvalStatus: {
        type: String,
        enum: ['pending', 'approved', 'rejected'],
        default: function () {
            return this.role === 'driver' ? 'pending' : undefined;
        }
    },
    driverDetails: {
        vehicleType: {
            type: String,
            required: function () {
                return this.role === 'driver';
            }
        },
        licensePlate: {
            type: String,
            required: function () {
                return this.role === 'driver';
            }
        },
        licenseNumber: {
            type: String,
            required: function () {
                return this.role === 'driver';
            }
        },
        experience: {
            type: String,
            required: function () {
                return this.role === 'driver';
            }
        },
        // Set by the admin who approves the driver, from the vehicle and the operating card
        seats: { type: Number, min: 1, max: 29 },
        lines: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Line' }], default: undefined }
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Password hashing middleware
UserSchema.pre('save', async function () {
    if (!this.isModified('password')) return;

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    if (!this.isNew) this.passwordChangedAt = new Date();
});

// Password verification method
UserSchema.methods.comparePassword = async function (candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model('User', UserSchema);
export default User;
