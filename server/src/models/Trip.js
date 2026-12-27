import mongoose from 'mongoose';

// Asks the driver to collect the passenger near the departure station
const PickupSchema = new mongoose.Schema(
    {
        address: { type: String, required: true, trim: true, maxlength: 200 },
        latitude: { type: Number, required: true },
        longitude: { type: Number, required: true },
        status: { type: String, enum: ['requested', 'accepted', 'declined'], default: 'requested' }
    },
    { _id: false }
);

const BookingSchema = new mongoose.Schema({
    // Online bookings have a passenger account, bookings made at the station may only have a name
    passenger: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    passengerName: { type: String, trim: true, maxlength: 80 },
    seats: { type: Number, required: true, min: 1 },
    code: { type: String, required: true },
    pickup: { type: PickupSchema },
    status: { type: String, enum: ['reserved', 'cancelled'], default: 'reserved' },
    createdAt: { type: Date, default: Date.now }
});

// A trip is one louage's turn in the queue of a line. It has no fixed departure time:
// it leaves when it is full, or earlier if whoever manages the queue decides so.
const TripSchema = new mongoose.Schema({
    line: { type: mongoose.Schema.Types.ObjectId, ref: 'Line', required: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    departureStation: { type: String, required: true },
    arrivalStation: { type: String, required: true },
    seats: { type: Number, required: true, min: 1 },
    availableSeats: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true }, // Line fare when the louage joined the queue
    status: {
        type: String,
        enum: ['queued', 'departed', 'cancelled'],
        default: 'queued'
    },
    queuedAt: { type: Date, default: Date.now },
    departedAt: { type: Date },
    // Kept inside the trip so that taking a seat is a single atomic update.
    // Hidden by default because it contains passenger names.
    bookings: { type: [BookingSchema], select: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
});

TripSchema.index({ departureStation: 1, arrivalStation: 1, status: 1, queuedAt: 1 });
TripSchema.index({ 'bookings.passenger': 1 });
TripSchema.index({ 'bookings._id': 1 });
// A driver can only be in one queue at a time
TripSchema.index({ driver: 1 }, { unique: true, partialFilterExpression: { status: 'queued' } });

const Trip = mongoose.model('Trip', TripSchema);
export default Trip;
