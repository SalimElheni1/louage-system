import Line from '../models/Line.js';
import Station from '../models/Station.js';
import User from '../models/User.js';
import { fail, isDuplicateKeyError } from '../utils.js';

const hasLines = (station) =>
    Line.exists({ $or: [{ stationA: station.name }, { stationB: station.name }] });

const withAdmins = async (stations) => {
    const admins = await User.find({
        role: 'admin',
        station: { $in: stations.map(({ name }) => name) }
    }).select('firstName lastName station');
    return stations.map((station) => ({
        ...station.toObject(),
        admins: admins
            .filter((admin) => admin.station === station.name)
            .map(({ _id, firstName, lastName }) => ({ _id, firstName, lastName }))
    }));
};

// @desc    Create a new station
// @route   POST /api/stations
// @access  Superadmin
export const createStation = async (req, res, next) => {
    try {
        const { name, location } = req.body;
        const station = await Station.create({ name, location: location ?? undefined });
        res.status(201).json({
            success: true,
            data: station,
            message: 'Station created successfully'
        });
    } catch (error) {
        if (isDuplicateKeyError(error)) return fail(res, 409, 'Station already exists');
        next(error);
    }
};

// @desc    Get all stations
// @route   GET /api/stations
// @access  Public
export const getAllStations = async (req, res, next) => {
    try {
        const data = await withAdmins(await Station.find().sort({ name: 1 }));
        res.json({ success: true, data, message: 'Stations fetched successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Get station by ID
// @route   GET /api/stations/:id
// @access  Public
export const getStationById = async (req, res, next) => {
    try {
        const station = await Station.findById(req.params.id);
        if (!station) return fail(res, 404, 'Station not found');
        const [data] = await withAdmins([station]);
        res.json({ success: true, data, message: 'Station fetched successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Update station
// @route   PUT /api/stations/:id
// @access  Superadmin, or the station's admin (online and location only)
export const updateStation = async (req, res, next) => {
    try {
        const { name, online, location } = req.body;
        const station = await Station.findById(req.params.id);
        if (!station) return fail(res, 404, 'Station not found');
        if (req.user.role !== 'superadmin') {
            if (req.user.station !== station.name) {
                return fail(res, 403, 'Admins can only update their own station');
            }
            if (name !== undefined && name !== station.name) {
                return fail(res, 403, 'Only a superadmin can rename a station');
            }
        }

        if (name !== undefined && name !== station.name) {
            // Lines, trips and admins refer to stations by name
            const inUse =
                (await hasLines(station)) || (await User.exists({ station: station.name }));
            if (inUse) return fail(res, 409, 'A station with lines or admins cannot be renamed');
            station.name = name;
        }
        if (online !== undefined) station.online = online;
        if (location !== undefined) station.location = location ?? undefined;
        await station.save();
        res.json({ success: true, data: station, message: 'Station updated successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete station
// @route   DELETE /api/stations/:id
// @access  Superadmin
export const deleteStation = async (req, res, next) => {
    try {
        const station = await Station.findById(req.params.id);
        if (!station) return fail(res, 404, 'Station not found');
        if ((await hasLines(station)) || (await User.exists({ station: station.name }))) {
            return fail(res, 409, 'Remove the lines and admins of this station first');
        }
        await station.deleteOne();
        res.json({ success: true, data: null, message: 'Station deleted successfully' });
    } catch (error) {
        next(error);
    }
};

// @desc    Make a registered passenger an admin of the station
// @route   POST /api/stations/:id/admins
// @access  Superadmin
export const addStationAdmin = async (req, res, next) => {
    try {
        const station = await Station.findById(req.params.id);
        if (!station) return fail(res, 404, 'Station not found');
        const user = await User.findOneAndUpdate(
            { email: req.body.email, role: 'passenger' },
            { role: 'admin', station: station.name }
        );
        if (!user) return fail(res, 404, 'No passenger account uses this email', 'NO_PASSENGER');
        res.json({ success: true, data: null, message: 'Station admin added' });
    } catch (error) {
        next(error);
    }
};

// @desc    Turn a station admin back into a passenger
// @route   DELETE /api/stations/:id/admins/:userId
// @access  Superadmin
export const removeStationAdmin = async (req, res, next) => {
    try {
        const station = await Station.findById(req.params.id);
        if (!station) return fail(res, 404, 'Station not found');
        const user = await User.findOneAndUpdate(
            { _id: req.params.userId, role: 'admin', station: station.name },
            { $set: { role: 'passenger' }, $unset: { station: 1 } }
        );
        if (!user) return fail(res, 404, 'Station admin not found');
        res.json({ success: true, data: null, message: 'Station admin removed' });
    } catch (error) {
        next(error);
    }
};
