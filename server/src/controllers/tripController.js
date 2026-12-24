import Line from '../models/Line.js';
import Trip from '../models/Trip.js';
import User from '../models/User.js';
import { canManageQueue, createTicketCode, fail, isDuplicateKeyError } from '../utils.js';

const QUEUE_ORDER = { queuedAt: 1, _id: 1 };

const withBookings = (query) =>
    query
        .select('+bookings')
        .populate('driver', 'firstName lastName driverDetails.licensePlate')
        .populate('bookings.passenger', 'firstName lastName phone');

// @desc    Put a louage in the queue of a line
// @route   POST /api/trips
// @access  Admin of the station, or the driver where the station has no admin
export const joinQueue = async (req, res, next) => {
    try {
        const { line: lineId, departureStation, driver } = req.body;
        if (req.user.role === 'driver' && req.user.approvalStatus !== 'approved') {
            return fail(
                res,
                403,
                'Your driver account must be approved by an admin first',
                'NOT_APPROVED'
            );
        }
        if (!(await canManageQueue(req.user, departureStation))) {
            return req.user.role === 'driver'
                ? fail(res, 403, 'The admin of this station manages the queue', 'STATION_MANAGED')
                : fail(res, 403, 'Not authorized to manage this queue');
        }

        const line = await Line.findById(lineId);
        if (!line) return fail(res, 404, 'Line not found');
        if (!line.serves(departureStation)) {
            return fail(res, 400, 'This line does not serve the departure station');
        }

        const driverId = req.user.role === 'driver' ? req.user.id : driver;
        if (!driverId) return fail(res, 400, 'A driver must be assigned');
        const driverUser = await User.findOne({ _id: driverId, role: 'driver' });
        if (driverUser?.approvalStatus !== 'approved') {
            return fail(res, 400, 'The assigned driver must be an approved driver');
        }
        const { seats, lines } = driverUser.driverDetails;
        if (!seats || !lines.some((id) => id.equals(line._id))) {
            return fail(
                res,
                400,
                'The driver is not authorised for this line',
                'LINE_NOT_AUTHORISED'
            );
        }

        const trip = await Trip.create({
            line: line._id,
            driver: driverUser._id,
            departureStation,
            arrivalStation: line.stationA === departureStation ? line.stationB : line.stationA,
            seats,
            availableSeats: seats,
            price: line.fare,
            createdBy: req.user.id
        });
        const data = trip.toObject();
        delete data.bookings;
        res.status(201).json({ success: true, data, message: 'Louage added to the queue' });
    } catch (error) {
        if (isDuplicateKeyError(error)) {
            return fail(res, 409, 'This driver is already in a queue', 'ALREADY_QUEUED');
        }
        next(error);
    }
};

// @desc    Get the louages waiting in the queue, first to leave first
// @route   GET /api/trips?departureStation=&arrivalStation=
// @access  Public
export const getQueue = async (req, res, next) => {
    try {
        const filter = { status: 'queued' };
        for (const field of ['departureStation', 'arrivalStation']) {
            if (req.query[field] !== undefined) filter[field] = String(req.query[field]);
        }
        const trips = await Trip.find(filter)
            .sort(QUEUE_ORDER)
            .populate('driver', 'firstName lastName');
        res.json({ success: true, data: trips, message: 'Trips fetched successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Get the logged-in driver's own trips
// @route   GET /api/trips/my-trips
// @access  Driver
export const getMyTrips = async (req, res, next) => {
    try {
        const trips = await withBookings(Trip.find({ driver: req.user.id }))
            .sort({ queuedAt: -1 })
            .limit(50);
        const data = await Promise.all(
            trips.map(async (trip) => {
                const isQueued = trip.status === 'queued';
                return {
                    ...trip.toObject(),
                    // Once the trip is over, the driver no longer needs the passengers' details
                    bookings: isQueued ? trip.bookings : [],
                    canManage: isQueued && (await canManageQueue(req.user, trip.departureStation))
                };
            })
        );
        res.json({ success: true, data, message: 'Your trips fetched successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Get the queue with its bookings, for the admin's station (all stations for a superadmin)
// @route   GET /api/trips/station
// @access  Admin/Superadmin
export const getStationQueue = async (req, res, next) => {
    try {
        const filter = { status: 'queued' };
        if (req.user.role === 'admin') filter.departureStation = req.user.station;
        const trips = await withBookings(Trip.find(filter)).sort({
            departureStation: 1,
            ...QUEUE_ORDER
        });
        const data = trips.map((trip) => ({ ...trip.toObject(), canManage: true }));
        res.json({ success: true, data, message: 'Station queue fetched successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Get trip by ID
// @route   GET /api/trips/:id
// @access  Public
export const getTripById = async (req, res, next) => {
    try {
        const trip = await Trip.findById(req.params.id).populate('driver', 'firstName lastName');
        if (!trip) return fail(res, 404, 'Trip not found');
        res.json({ success: true, data: trip, message: 'Trip fetched successfully' });
    } catch (error) {
        next(error);
    }
};

// Loads the trip for routes that change it, once the user is allowed to manage its queue
export const loadManagedTrip = async (req, res, next) => {
    try {
        const trip = await Trip.findById(req.params.id);
        if (!trip) return fail(res, 404, 'Trip not found');
        if (!(await canManageQueue(req.user, trip.departureStation))) {
            return fail(res, 403, 'Not authorized to manage this trip');
        }
        // Where there is no admin, a driver only manages their own louage
        if (req.user.role === 'driver' && !trip.driver.equals(req.user.id)) {
            return fail(res, 403, 'Not authorized to manage this trip');
        }
        next();
    } catch (error) {
        next(error);
    }
};

// Home addresses are only kept while a driver needs them
const FORGET_PICKUPS = { $unset: { 'bookings.$[].pickup': 1 } };

const leaveQueue = (changes, message) => async (req, res, next) => {
    try {
        const trip = await Trip.findOneAndUpdate(
            { _id: req.params.id, status: 'queued' },
            { $set: changes(), ...FORGET_PICKUPS },
            {
                returnDocument: 'after'
            }
        );
        if (!trip) return fail(res, 409, 'This louage is no longer in the queue', 'NOT_QUEUED');
        res.json({ success: true, data: trip, message });
    } catch (error) {
        next(error);
    }
};

// @desc    The louage leaves the station
// @route   POST /api/trips/:id/depart
export const departTrip = leaveQueue(
    () => ({ status: 'departed', departedAt: new Date() }),
    'Louage departed'
);

// @desc    The louage leaves the queue without travelling
// @route   POST /api/trips/:id/cancel
export const cancelTrip = leaveQueue(() => ({ status: 'cancelled' }), 'Trip cancelled');

// @desc    Book seats for a passenger who is at the station
// @route   POST /api/trips/:id/bookings
export const addStationBooking = async (req, res, next) => {
    try {
        const { seats, passengerName } = req.body;
        const booking = { passengerName, seats, code: createTicketCode() };
        const trip = await Trip.findOneAndUpdate(
            { _id: req.params.id, status: 'queued', availableSeats: { $gte: seats } },
            { $inc: { availableSeats: -seats }, $push: { bookings: booking } },
            { returnDocument: 'after' }
        );
        if (!trip) return fail(res, 409, 'Not enough seats left in this louage', 'NO_SEATS');
        res.status(201).json({
            success: true,
            data: booking,
            message: 'Seats booked successfully'
        });
    } catch (error) {
        next(error);
    }
};
