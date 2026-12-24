import mongoose from 'mongoose';

// A louage line links two stations and is served in both directions at one official fare.
const LineSchema = new mongoose.Schema({
    stationA: { type: String, required: true, trim: true },
    stationB: { type: String, required: true, trim: true },
    fare: { type: Number, required: true, min: 0.001 }, // TND per seat
    createdAt: { type: Date, default: Date.now }
});

// Store the stations in a fixed order so that A-B and B-A count as the same line
LineSchema.pre('validate', function () {
    if (this.stationA > this.stationB) {
        [this.stationA, this.stationB] = [this.stationB, this.stationA];
    }
});

LineSchema.index({ stationA: 1, stationB: 1 }, { unique: true });

LineSchema.methods.serves = function (station) {
    return this.stationA === station || this.stationB === station;
};

const Line = mongoose.model('Line', LineSchema);
export default Line;
