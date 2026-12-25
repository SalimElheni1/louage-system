// Runs against a real MongoDB. Only the database named DB_NAME is used, and it is emptied first.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'test-secret';
process.env.NODE_ENV = 'test';
const DB_NAME = 'louage-test';
const { default: app } = await import('../src/app.js');
const { default: Line } = await import('../src/models/Line.js');
const { default: Station } = await import('../src/models/Station.js');
const { default: Trip } = await import('../src/models/Trip.js');
const { default: User } = await import('../src/models/User.js');

let server;
let baseUrl;
let ctx;

const request = async (method, path, { as, body } = {}) => {
    const res = await fetch(baseUrl + path, {
        method,
        headers: { 'content-type': 'application/json', ...(as && { cookie: as.cookie }) },
        body: body && JSON.stringify(body)
    });
    return {
        status: res.status,
        cookie: res.headers.get('set-cookie')?.split(';')[0],
        ...(await res.json())
    };
};

const userData = (username, extra) => ({
    firstName: username,
    lastName: 'Test',
    username,
    email: `${username}@example.com`,
    password: 'secret1',
    phone: '20000000',
    ...extra
});

// Skips the hashing and login that `save` and /auth/login would do, which are slow by design
const PASSWORD_HASH = bcrypt.hashSync('secret1', 4);
const createUser = async (username, role, extra) => {
    const [user] = await User.insertMany([
        userData(username, { role, ...extra, password: PASSWORD_HASH })
    ]);
    return { id: user.id, cookie: `token=${jwt.sign({ id: user.id }, process.env.JWT_SECRET)}` };
};

const createDriver = (username, lines, seats = 8) =>
    createUser(username, 'driver', {
        approvalStatus: 'approved',
        driverDetails: {
            vehicleType: 'van',
            licensePlate: `PLATE-${username}`,
            licenseNumber: 'LICENCE',
            experience: '1-2',
            seats,
            lines
        }
    });

const join = (as, line, departureStation, driver) =>
    request('POST', '/trips', {
        as,
        body: { line: line.id, departureStation, driver: driver?.id }
    });
const book = (as, seats, from = 'Kebili', to = 'Tunis') =>
    request('POST', '/bookings', {
        as,
        body: { departureStation: from, arrivalStation: to, seats }
    });

before(async () => {
    await mongoose.connect(process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017', {
        dbName: DB_NAME
    });
    await mongoose.connection.dropDatabase();
    await Promise.all([User, Station, Line, Trip].map((model) => model.syncIndexes()));
    await new Promise((resolve) => (server = app.listen(0, '127.0.0.1', resolve)));
    baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
    server?.close();
    await mongoose.disconnect();
});

beforeEach(async () => {
    await Promise.all([User, Station, Line, Trip].map((model) => model.deleteMany({})));
    await Station.create(['Tunis', 'Sousse', 'Sfax', 'Kebili'].map((name) => ({ name })));
    // Tunis has an admin, Kebili does not
    const kebili = await Line.create({ stationA: 'Tunis', stationB: 'Kebili', fare: 32.5 });
    const sousse = await Line.create({ stationA: 'Tunis', stationB: 'Sousse', fare: 12 });
    const sfax = await Line.create({ stationA: 'Sousse', stationB: 'Sfax', fare: 11 });
    const [superadmin, admin, passenger, other, driver, driver2] = await Promise.all([
        createUser('super', 'superadmin'),
        createUser('admin', 'admin', { station: 'Tunis' }),
        createUser('passenger', 'passenger'),
        createUser('other', 'passenger'),
        createDriver('driver', [kebili.id, sousse.id]),
        createDriver('driver2', [kebili.id])
    ]);
    ctx = { kebili, sousse, sfax, superadmin, admin, passenger, other, driver, driver2 };
});

describe('accounts and permissions', () => {
    const driverForm = {
        role: 'driver',
        vehicleType: 'van',
        licensePlate: 'P',
        licenseNumber: 'L',
        experience: '1-2'
    };

    test('a new driver is pending, whatever the request says', async () => {
        const res = await request('POST', '/auth/register', {
            body: userData('new', { ...driverForm, approvalStatus: 'approved', seats: 8 })
        });
        assert.equal(res.status, 201);
        assert.equal(res.data.approvalStatus, 'pending');
        assert.equal((await join(res, ctx.kebili, 'Kebili')).code, 'NOT_APPROVED');
    });

    test('approval needs seats and 1 to 3 lines of the admin’s own station', async () => {
        const { data } = await request('POST', '/auth/register', {
            body: userData('new', driverForm)
        });
        const approve = (as, body) =>
            request('PUT', `/users/${data._id}/approval`, {
                as,
                body: { status: 'approved', ...body }
            });
        const { admin, superadmin, passenger, kebili, sousse, sfax } = ctx;

        assert.equal((await approve(passenger, { seats: 8, lines: [kebili.id] })).status, 403);
        assert.equal((await approve(admin, { lines: [kebili.id] })).status, 400);
        assert.equal((await approve(admin, { seats: 30, lines: [kebili.id] })).status, 400);
        assert.equal((await approve(admin, { seats: 8, lines: [] })).status, 400);
        assert.equal(
            (await approve(admin, { seats: 8, lines: Array(4).fill(kebili.id) })).status,
            400
        );
        assert.equal((await approve(admin, { seats: 8, lines: [sfax.id] })).status, 403);

        const ok = await approve(admin, { seats: 8, lines: [kebili.id, sousse.id] });
        assert.equal(ok.status, 200);
        assert.equal(ok.data.password, undefined);
        assert.equal((await approve(superadmin, { seats: 8, lines: [sfax.id] })).status, 200);
        assert.equal((await approve(admin, { status: 'rejected' })).status, 403);
    });

    test('rejecting a driver takes their louage out of the queue', async () => {
        const { data: trip } = await join(ctx.driver, ctx.kebili, 'Kebili');
        const res = await request('PUT', `/users/${ctx.driver.id}/approval`, {
            as: ctx.admin,
            body: { status: 'rejected' }
        });
        assert.equal(res.status, 200);
        assert.equal((await Trip.findById(trip._id)).status, 'cancelled');
    });

    test('station admins cannot delete admins or change their own station', async () => {
        const { admin, superadmin, passenger } = ctx;
        assert.equal(
            (await request('DELETE', `/users/${superadmin.id}`, { as: admin })).status,
            403
        );
        await request('PUT', '/users/profile', {
            as: admin,
            body: { station: 'Sousse', role: 'superadmin' }
        });
        const stored = await User.findById(admin.id);
        assert.deepEqual([stored.station, stored.role], ['Tunis', 'admin']);

        assert.equal(
            (await request('DELETE', `/users/${passenger.id}`, { as: admin })).status,
            200
        );
        assert.equal((await request('GET', '/auth/profile', { as: passenger })).status, 401);
    });
});

describe('errors', () => {
    test('bad data is refused without a server error', async () => {
        const { passenger, superadmin } = ctx;
        const update = (body) => request('PUT', '/users/profile', { as: passenger, body });
        const taken = await update({ email: 'other@example.com' });
        assert.deepEqual([taken.status, taken.message], [409, 'This email is already in use']);
        assert.equal((await update({ email: 'not-an-email' })).status, 400);
        assert.equal((await request('GET', '/users/not-an-id', { as: superadmin })).status, 400);
    });
});

describe('lines', () => {
    test('only a superadmin manages lines, and each pair of stations has one line', async () => {
        const body = { stationA: 'Tunis', stationB: 'Sfax', fare: 20 };
        assert.equal((await request('POST', '/lines', { as: ctx.admin, body })).status, 403);
        assert.equal((await request('POST', '/lines', { as: ctx.superadmin, body })).status, 201);
        const reversed = { stationA: 'Sfax', stationB: 'Tunis', fare: 20 };
        assert.equal(
            (await request('POST', '/lines', { as: ctx.superadmin, body: reversed })).status,
            409
        );
        assert.equal(
            (
                await request('POST', '/lines', {
                    as: ctx.superadmin,
                    body: { ...body, stationB: 'Nowhere' }
                })
            ).status,
            400
        );
        assert.equal(
            (await request('POST', '/lines', { as: ctx.superadmin, body: { ...body, fare: -1 } }))
                .status,
            400
        );
    });

    test('a line in use cannot be deleted, nor can its stations be renamed', async () => {
        await join(ctx.driver, ctx.kebili, 'Kebili');
        assert.equal(
            (await request('DELETE', `/lines/${ctx.kebili.id}`, { as: ctx.superadmin })).status,
            409
        );
        const station = await Station.findOne({ name: 'Kebili' });
        assert.equal(
            (
                await request('PUT', `/stations/${station.id}`, {
                    as: ctx.superadmin,
                    body: { name: 'X' }
                })
            ).status,
            409
        );
        assert.equal(
            (await request('DELETE', `/stations/${station.id}`, { as: ctx.superadmin })).status,
            409
        );
    });

    test('deleting a line removes it from its drivers', async () => {
        assert.equal(
            (await request('DELETE', `/lines/${ctx.sousse.id}`, { as: ctx.superadmin })).status,
            200
        );
        assert.equal((await User.findById(ctx.driver.id)).driverDetails.lines.length, 1);
    });
});

describe('queue', () => {
    test('a louage takes its fare from the line and its seats from the driver', async () => {
        const res = await request('POST', '/trips', {
            as: ctx.driver,
            body: {
                line: ctx.kebili.id,
                departureStation: 'Kebili',
                price: 999,
                seats: 500,
                availableSeats: 500
            }
        });
        assert.equal(res.status, 201);
        const { price, seats, availableSeats, arrivalStation } = res.data;
        assert.deepEqual([price, seats, availableSeats, arrivalStation], [32.5, 8, 8, 'Tunis']);
    });

    test('drivers join only where there is no admin, on their own lines, once', async () => {
        const { driver, driver2, kebili, sousse } = ctx;
        assert.equal((await join(driver, kebili, 'Tunis')).code, 'STATION_MANAGED');
        assert.equal((await join(driver2, sousse, 'Sousse')).code, 'LINE_NOT_AUTHORISED');
        assert.equal((await join(driver, kebili, 'Sousse')).status, 400);
        const results = await Promise.all([1, 2, 3].map(() => join(driver, kebili, 'Kebili')));
        assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
    });

    test('admins queue approved drivers at their own station only', async () => {
        const { admin, driver, passenger, kebili, sousse } = ctx;
        assert.equal((await join(admin, kebili, 'Kebili', driver)).status, 403);
        assert.equal((await join(admin, sousse, 'Tunis')).status, 400);
        assert.equal((await join(admin, sousse, 'Tunis', passenger)).status, 400);
        assert.equal((await join(admin, sousse, 'Tunis', driver)).status, 201);

        const mine = await request('GET', '/trips/my-trips', { as: driver });
        assert.equal(mine.data.length, 1);
        assert.equal(mine.data[0].canManage, false);
        const depart = `/trips/${mine.data[0]._id}/depart`;
        assert.equal((await request('POST', depart, { as: driver })).status, 403);
        assert.equal((await request('POST', depart, { as: admin })).status, 200);
        assert.equal((await request('POST', depart, { as: admin })).status, 409);
    });

    test('a driver cannot manage another driver’s louage', async () => {
        const { data: trip } = await join(ctx.driver, ctx.kebili, 'Kebili');
        for (const action of ['depart', 'cancel']) {
            assert.equal(
                (await request('POST', `/trips/${trip._id}/${action}`, { as: ctx.driver2 })).status,
                403
            );
        }
    });

    test('public pages show no bookings, contact details or plates', async () => {
        const { data: trip } = await join(ctx.driver, ctx.kebili, 'Kebili');
        await book(ctx.passenger, 2);
        const list = await request('GET', '/trips?departureStation=Kebili&arrivalStation=Tunis');
        const single = await request('GET', `/trips/${trip._id}`);
        for (const shown of [list.data[0], single.data]) {
            assert.equal(shown.availableSeats, 6);
            assert.equal(shown.bookings, undefined);
            assert.deepEqual(Object.keys(shown.driver).sort(), ['_id', 'firstName', 'lastName']);
        }
        assert.equal((await request('GET', '/trips/not-an-id')).status, 400);
        assert.equal((await request('GET', '/trips/station', { as: ctx.passenger })).status, 403);
    });
});

describe('bookings', () => {
    test('passengers fill the first louage that can take the whole group', async () => {
        const first = await join(ctx.driver, ctx.kebili, 'Kebili');
        const second = await join(ctx.driver2, ctx.kebili, 'Kebili');
        const walkIn = (seats) =>
            request('POST', `/trips/${first.data._id}/bookings`, {
                as: ctx.driver,
                body: { seats, passengerName: 'Ali' }
            });
        assert.equal((await walkIn(6)).status, 201);
        assert.equal((await walkIn(3)).code, 'NO_SEATS');

        const group = await book(ctx.passenger, 3);
        assert.equal(group.status, 201);
        assert.equal(group.data.driver.firstName, 'driver2');
        assert.equal(group.data.total, 97.5);
        assert.match(group.data.code, /^[A-Z2-9]{6}$/);
        assert.equal((await book(ctx.other, 2)).data.driver.firstName, 'driver');

        const seats = async (trip) => (await Trip.findById(trip.data._id)).availableSeats;
        assert.deepEqual([await seats(first), await seats(second)], [0, 5]);
    });

    test('a louage is never overbooked when many people book at once', async () => {
        await join(ctx.driver, ctx.kebili, 'Kebili');
        const passengers = await Promise.all(
            Array.from({ length: 20 }, (_, i) => createUser(`p${i}`, 'passenger'))
        );
        const results = await Promise.all(passengers.map((p) => book(p, 1)));
        assert.equal(results.filter((r) => r.status === 201).length, 8);
        assert.equal(results.filter((r) => r.code === 'NO_SEATS').length, 12);
        const trip = await Trip.findOne().select('+bookings');
        assert.deepEqual([trip.availableSeats, trip.bookings.length], [0, 8]);
    });

    test('a passenger holds one active booking, even with simultaneous requests', async () => {
        await join(ctx.driver, ctx.kebili, 'Kebili');
        const results = await Promise.all([1, 2, 3, 4].map(() => book(ctx.passenger, 1)));
        assert.equal(results.filter((r) => r.status === 201).length, 1);
        assert.equal((await book(ctx.passenger, 1)).code, 'ALREADY_BOOKED');
        assert.equal((await Trip.findOne()).availableSeats, 7);
    });

    test('cancelling frees the seats once, and only for the owner or the manager', async () => {
        const { data: trip } = await join(ctx.driver, ctx.kebili, 'Kebili');
        const { data: ticket } = await book(ctx.passenger, 3);
        const cancel = (as, id = ticket._id) => request('POST', `/bookings/${id}/cancel`, { as });
        assert.equal((await cancel(ctx.other)).status, 403);
        assert.equal((await cancel(ctx.driver2)).status, 403);
        assert.equal((await cancel(ctx.admin)).status, 403);
        const results = await Promise.all([cancel(ctx.passenger), cancel(ctx.passenger)]);
        assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
        assert.equal((await Trip.findById(trip._id)).availableSeats, 8);

        const again = await book(ctx.passenger, 2);
        assert.equal((await cancel(ctx.driver, again.data._id)).status, 200);
    });

    test('tickets follow the louage and belong to their passenger', async () => {
        const { data: trip } = await join(ctx.driver, ctx.kebili, 'Kebili');
        const { data: ticket } = await book(ctx.passenger, 1);
        const mine = async (as) => (await request('GET', '/bookings/mine', { as })).data;
        assert.equal((await mine(ctx.passenger))[0].status, 'reserved');
        assert.equal(
            (await mine(ctx.passenger))[0].driver.driverDetails.licensePlate,
            'PLATE-driver'
        );
        assert.equal((await mine(ctx.other)).length, 0);

        await request('POST', `/trips/${trip._id}/depart`, { as: ctx.driver });
        assert.equal((await mine(ctx.passenger))[0].status, 'departed');
        assert.equal(
            (await request('POST', `/bookings/${ticket._id}/cancel`, { as: ctx.passenger })).status,
            409
        );
        assert.equal((await book(ctx.passenger, 1)).code, 'NO_SEATS');
    });

    test('bad booking requests are refused', async () => {
        await join(ctx.driver, ctx.kebili, 'Kebili');
        for (const seats of [0, -2, 1.5, 'x', { $gt: 0 }]) {
            assert.equal((await book(ctx.passenger, seats)).status, 400);
        }
        assert.equal((await book(ctx.passenger, 1, { $ne: '' })).status, 400);
        assert.equal((await book(ctx.driver2, 1)).status, 403);
        assert.equal((await request('POST', '/bookings', { body: {} })).status, 401);
    });
});

describe('stations', () => {
    const create = (as, body) => request('POST', '/stations', { as, body });

    test('only a superadmin creates stations and appoints admins', async () => {
        const { superadmin, admin, passenger, driver, other } = ctx;
        assert.equal((await create(admin, { name: 'Gafsa' })).status, 403);
        const { status, data } = await create(superadmin, { name: 'Gafsa' });
        assert.equal(status, 201);
        assert.equal((await create(superadmin, { name: 'Gafsa' })).status, 409);
        assert.equal(
            (await create(superadmin, { name: 'X', location: { latitude: 99, longitude: 0 } }))
                .status,
            400
        );
        assert.equal((await create(superadmin, { name: 'X', location: {} })).status, 400);

        const appoint = (as, email) =>
            request('POST', `/stations/${data._id}/admins`, { as, body: { email } });
        assert.equal((await appoint(admin, 'passenger@example.com')).status, 403);
        assert.equal((await appoint(superadmin, 'driver@example.com')).code, 'NO_PASSENGER');
        assert.equal((await appoint(superadmin, 'passenger@example.com')).status, 200);
        assert.equal((await request('GET', '/trips/station', { as: passenger })).status, 200);

        const list = await request('GET', '/stations');
        const gafsa = list.data.find(({ name }) => name === 'Gafsa');
        assert.deepEqual(gafsa.admins, [
            { _id: passenger.id, firstName: 'passenger', lastName: 'Test' }
        ]);
        assert.equal(
            (await request('DELETE', `/stations/${data._id}`, { as: superadmin })).status,
            409
        );

        const remove = (id) =>
            request('DELETE', `/stations/${data._id}/admins/${id}`, { as: superadmin });
        assert.equal((await remove(driver.id)).status, 404);
        assert.equal((await remove(other.id)).status, 404);
        assert.equal((await remove(passenger.id)).status, 200);
        assert.equal((await request('GET', '/trips/station', { as: passenger })).status, 403);
        assert.equal(
            (await request('DELETE', `/stations/${data._id}`, { as: superadmin })).status,
            200
        );
    });

    test('an admin updates only the status and location of their own station', async () => {
        const [tunis, sousse] = await Promise.all(
            ['Tunis', 'Sousse'].map((name) => Station.findOne({ name }))
        );
        const update = (station, body) =>
            request('PUT', `/stations/${station.id}`, { as: ctx.admin, body });
        const location = { latitude: 36.8, longitude: 10.18 };
        assert.equal((await update(sousse, { online: false })).status, 403);
        assert.equal((await update(tunis, { name: 'X' })).status, 403);
        assert.equal((await update(tunis, { online: 'no' })).status, 400);
        const res = await update(tunis, { online: false, location });
        assert.deepEqual([res.data.online, res.data.location], [false, location]);
        assert.equal((await update(tunis, { location: null })).data.location, undefined);
    });

    test('online booking is closed while a station is offline', async () => {
        const { data: trip } = await join(ctx.driver, ctx.kebili, 'Kebili');
        await Station.updateOne({ name: 'Kebili' }, { online: false });
        assert.equal((await book(ctx.passenger, 1)).code, 'STATION_OFFLINE');
        const body = { seats: 1 };
        assert.equal(
            (await request('POST', `/trips/${trip._id}/bookings`, { as: ctx.driver, body })).status,
            201
        );
    });
});

describe('home pickup', () => {
    const near = { address: '1 Main Street', latitude: 33.75, longitude: 8.97 };
    const bookWithPickup = (pickup) =>
        request('POST', '/bookings', {
            as: ctx.passenger,
            body: { departureStation: 'Kebili', arrivalStation: 'Tunis', seats: 1, pickup }
        });

    beforeEach(() => join(ctx.driver, ctx.kebili, 'Kebili'));

    test('is limited to 10 km around stations with a location', async () => {
        assert.equal((await bookWithPickup(near)).code, 'NO_PICKUP');
        await Station.updateOne(
            { name: 'Kebili' },
            { location: { latitude: 33.7, longitude: 8.97 } }
        );
        assert.equal((await bookWithPickup({ ...near, latitude: 33.8 })).code, 'PICKUP_TOO_FAR');
        assert.equal((await bookWithPickup({ ...near, address: ' ' })).status, 400);
        assert.equal((await bookWithPickup({ address: 'Home' })).status, 400);
        const ok = await bookWithPickup({ ...near, status: 'accepted' });
        assert.deepEqual(ok.data.pickup, { address: near.address, status: 'requested' });
    });

    test('is answered by the driver, who loses the address after the trip', async () => {
        await Station.updateOne(
            { name: 'Kebili' },
            { location: { latitude: 33.7, longitude: 8.97 } }
        );
        const { data: ticket } = await bookWithPickup(near);
        const answer = (as, accept) =>
            request('POST', `/bookings/${ticket._id}/pickup`, { as, body: { accept } });
        for (const user of [ctx.passenger, ctx.driver2, ctx.admin]) {
            assert.equal((await answer(user, true)).status, 403);
        }
        assert.equal((await answer(ctx.driver, 'yes')).status, 400);
        assert.equal((await answer(ctx.driver, true)).status, 200);
        const mine = await request('GET', '/bookings/mine', { as: ctx.passenger });
        assert.equal(mine.data[0].pickup.status, 'accepted');

        const trips = async () =>
            (await request('GET', '/trips/my-trips', { as: ctx.driver })).data[0];
        const trip = await trips();
        assert.equal(trip.bookings[0].pickup.address, near.address);
        assert.equal(trip.bookings[0].passenger.phone, '20000000');
        await request('POST', `/trips/${trip._id}/depart`, { as: ctx.driver });
        assert.deepEqual((await trips()).bookings, []);
        const stored = await Trip.findById(trip._id).select('+bookings');
        assert.equal(stored.bookings[0].pickup, undefined);
        assert.equal((await answer(ctx.driver, false)).status, 409);
    });
});

test('changing the password ends every other session', async () => {
    const body = { email: 'passenger@example.com', password: 'secret1' };
    const old = {
        cookie: `token=${jwt.sign({ id: ctx.passenger.id, iat: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET)}`
    };
    const change = (passwords) => request('PUT', '/users/password', { as: old, body: passwords });
    assert.equal((await change({ currentPassword: 'wrong', newPassword: 'secret2' })).status, 400);
    assert.equal((await change({ currentPassword: 'secret1', newPassword: 'short' })).status, 400);
    assert.equal((await change({ currentPassword: 'secret1' })).status, 400);
    const changed = await change({ currentPassword: 'secret1', newPassword: 'secret2' });
    assert.equal(changed.status, 200);
    assert.equal((await request('GET', '/auth/profile', { as: old })).status, 401);
    assert.equal((await request('GET', '/auth/profile', { as: changed })).status, 200);
    const again = await request('PUT', '/users/password', {
        as: changed,
        body: { currentPassword: 'secret1', newPassword: 'secret3' }
    });
    assert.equal(again.status, 400);
    assert.equal(
        (await request('POST', '/auth/login', { body: { ...body, password: 'secret2' } })).status,
        200
    );
});

test('login is blocked after 20 failed attempts', async () => {
    const attempt = () =>
        request('POST', '/auth/login', {
            body: { email: 'passenger@example.com', password: 'wrong' }
        });
    for (let i = 0; i < 20; i++) assert.equal((await attempt()).status, 401);
    assert.equal((await attempt()).status, 429);
});
