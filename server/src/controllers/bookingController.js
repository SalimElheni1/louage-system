import Trip from '../models/Trip.js';
import { canManageQueue, createTicketCode, fail } from '../utils.js';

const TICKET_DRIVER = 'firstName lastName driverDetails.licensePlate';

const toTicket = (trip, booking) => ({
    _id: booking._id,
    code: booking.code,
    seats: booking.seats,
    total: Number((trip.price * booking.seats).toFixed(3)),
    // A booking follows its louage: once the louage has left or been cancelled, so has the booking
    status:
        booking.status === 'reserved' && trip.status !== 'queued' ? trip.status : booking.status,
    createdAt: booking.createdAt,
    departureStation: trip.departureStation,
    arrivalStation: trip.arrivalStation,
    availableSeats: trip.availableSeats,
    departedAt: trip.departedAt,
    driver: trip.driver
});

// @desc    Book seats in the first louage of the queue that has enough room.
//          A group is never split between two louages.
// @route   POST /api/bookings
// @access  Passenger
export const createBooking = async (req, res, next) => {
    try {
        const { departureStation, arrivalStation, seats } = req.body;
        const ownBooking = { $elemMatch: { passenger: req.user.id, status: 'reserved' } };
        if (await Trip.exists({ status: 'queued', bookings: ownBooking })) {
            return fail(res, 409, 'You already have an active booking', 'ALREADY_BOOKED');
        }

        // One atomic update checks and takes the seats, so a louage can never be overbooked
        const code = createTicketCode();
        const trip = await Trip.findOneAndUpdate(
            {
                departureStation,
                arrivalStation,
                status: 'queued',
                availableSeats: { $gte: seats },
                bookings: { $not: ownBooking }
            },
            {
                $inc: { availableSeats: -seats },
                $push: { bookings: { passenger: req.user.id, seats, code } }
            },
            { sort: { queuedAt: 1, _id: 1 }, returnDocument: 'after' }
        )
            .select('+bookings')
            .populate('driver', TICKET_DRIVER);
        if (!trip) {
            return fail(res, 409, 'No louage in the queue has enough seats right now', 'NO_SEATS');
        }

        const booking = trip.bookings.findLast((b) => b.code === code);
        res.status(201).json({
            success: true,
            data: toTicket(trip, booking),
            message: 'Seats booked successfully'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get the logged-in passenger's tickets, newest first
// @route   GET /api/bookings/mine
// @access  Passenger
export const getMyBookings = async (req, res, next) => {
    try {
        const trips = await Trip.find({ 'bookings.passenger': req.user.id })
            .sort({ queuedAt: -1 })
            .limit(50)
            .select('+bookings')
            .populate('driver', TICKET_DRIVER);
        const tickets = trips
            .flatMap((trip) =>
                trip.bookings
                    .filter((b) => b.passenger?.equals(req.user.id))
                    .map((b) => toTicket(trip, b))
            )
            .sort((a, b) => b.createdAt - a.createdAt);
        res.json({ success: true, data: tickets, message: 'Your bookings fetched successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Cancel a booking and free its seats
// @route   POST /api/bookings/:id/cancel
// @access  The passenger, or whoever manages the louage
export const cancelBooking = async (req, res, next) => {
    try {
        const trip = await Trip.findOne({ 'bookings._id': req.params.id }).select('+bookings');
        if (!trip) return fail(res, 404, 'Booking not found');
        const booking = trip.bookings.id(req.params.id);

        const isOwner = booking.passenger?.equals(req.user.id);
        const isManager =
            (req.user.role !== 'driver' || trip.driver.equals(req.user.id)) &&
            (await canManageQueue(req.user, trip.departureStation));
        if (!isOwner && !isManager) return fail(res, 403, 'Not authorized to cancel this booking');

        const updated = await Trip.findOneAndUpdate(
            {
                _id: trip._id,
                status: 'queued',
                bookings: { $elemMatch: { _id: booking._id, status: 'reserved' } }
            },
            { $set: { 'bookings.$.status': 'cancelled' }, $inc: { availableSeats: booking.seats } }
        );
        if (!updated) {
            return fail(res, 409, 'This booking can no longer be cancelled', 'NOT_CANCELLABLE');
        }
        res.json({ success: true, data: null, message: 'Booking cancelled successfully' });
    } catch (error) {
        next(error);
    }
};
