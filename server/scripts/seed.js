// Fills an empty database with example data for local development: npm run seed
// The fares are examples, not the official ones, and the locations are city centres.
import 'dotenv/config';
import mongoose from 'mongoose';
import Line from '../src/models/Line.js';
import Station from '../src/models/Station.js';
import User from '../src/models/User.js';

const PASSWORD = 'louage123';

if (process.env.NODE_ENV === 'production') {
    throw new Error(
        'The seed script creates accounts with a public password, do not run it in production'
    );
}

await mongoose.connect(process.env.MONGODB_URI);
try {
    if ((await User.exists({})) || (await Station.exists({})) || (await Line.exists({}))) {
        throw new Error('The database already contains data, nothing was changed');
    }

    await Station.create([
        { name: 'Tunis', location: { latitude: 36.8065, longitude: 10.1815 } },
        { name: 'Bizerte', location: { latitude: 37.2744, longitude: 9.8739 } },
        { name: 'Sousse', location: { latitude: 35.8256, longitude: 10.636 } },
        { name: 'Sfax', location: { latitude: 34.7406, longitude: 10.7603 } },
        { name: 'Kebili' } // No location, so no home pickup
    ]);
    const lines = await Line.create([
        { stationA: 'Tunis', stationB: 'Bizerte', fare: 6 },
        { stationA: 'Tunis', stationB: 'Sousse', fare: 12 },
        { stationA: 'Sousse', stationB: 'Sfax', fare: 11 },
        { stationA: 'Tunis', stationB: 'Kebili', fare: 32 }
    ]);

    const user = (username, role, extra) => ({
        firstName: username,
        lastName: 'Demo',
        username,
        email: `${username}@example.com`,
        password: PASSWORD,
        phone: '+216 20 000 000',
        role,
        ...extra
    });
    const driverDetails = { vehicleType: 'van', licenseNumber: 'DEMO', experience: '5-10' };
    await User.create([
        user('superadmin', 'superadmin'),
        user('admin', 'admin', { station: 'Tunis' }), // The other stations have no admin
        user('passenger', 'passenger'),
        user('driver', 'driver', {
            approvalStatus: 'approved',
            driverDetails: {
                ...driverDetails,
                licensePlate: '123 TUN 4567',
                seats: 8,
                lines: [lines[1]._id, lines[3]._id]
            }
        }),
        user('newdriver', 'driver', {
            driverDetails: { ...driverDetails, licensePlate: '201 TUN 9876' }
        })
    ]);

    console.log(
        `Example data created. Log in as superadmin, admin, passenger, driver or newdriver`
    );
    console.log(`with the email <name>@example.com and the password ${PASSWORD}`);
} finally {
    await mongoose.disconnect();
}
