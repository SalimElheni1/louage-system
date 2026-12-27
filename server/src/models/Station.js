import mongoose from 'mongoose';

// The admins of a station are the users with the role 'admin' and this station's name
const StationSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    // Online booking is closed while a station is offline
    online: { type: Boolean, default: true },
    // Needed for home pickup, which is limited to an area around the station
    location: {
        type: new mongoose.Schema(
            {
                latitude: { type: Number, required: true, min: -90, max: 90 },
                longitude: { type: Number, required: true, min: -180, max: 180 }
            },
            { _id: false }
        )
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

const Station = mongoose.model('Station', StationSchema);
export default Station;
