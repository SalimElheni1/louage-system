# Digital Louage System Backend API Documentation

## Overview

This document describes the REST API endpoints and backend structure for the Digital Louage System. It is intended for frontend developers to integrate with the backend and build the client application.

---

## Base URL

-   **Development:** `http://localhost:5001/api/`

---

## Authentication

-   **JWT-based authentication**
-   Token is set as an HTTP-only cookie after login/register
-   Most endpoints require authentication (see below)

---

## Endpoints

### Auth

| Method | Endpoint       | Description                | Access  |
| ------ | -------------- | -------------------------- | ------- |
| POST   | /auth/register | Register new user          | Public  |
| POST   | /auth/login    | Login user                 | Public  |
| GET    | /auth/profile  | Get logged-in user profile | Private |
| POST   | /auth/logout   | Logout (clear cookie)      | Public  |

#### Register

-   **POST** `/auth/register`
-   Body: `{ firstName, lastName, username, email, password, role }`
    -   **Note:** Only `role` values of `'passenger'` or `'driver'` are accepted from the frontend. Roles `admin` and `superadmin` cannot be set by users during registration; they are assigned by backend administrators only.
-   Returns: user info (no password), sets JWT cookie

#### Login

-   **POST** `/auth/login`
-   Body: `{ email, password }`
-   Returns: user info (no password), sets JWT cookie
-   Returns `429` after 20 failed attempts from the same IP address within 15 minutes

#### Get Profile

-   **GET** `/auth/profile`
-   Returns: user info (no password)

---

### Users

| Method | Endpoint        | Description           | Access           |
| ------ | --------------- | --------------------- | ---------------- |
| GET    | /users/         | Get all users         | Admin/Superadmin |
| GET    | /users/drivers  | Get all drivers       | Admin/Superadmin |
| GET    | /users/:id      | Get user by ID        | Admin/Superadmin |
| PUT    | /users/profile  | Update own profile    | Private          |
| PUT    | /users/password | Change own password   | Private          |
| DELETE | /users/:id      | Delete user by ID     | Admin/Superadmin |
| PUT    | /users/:id/approval | Approve/reject a driver | Admin/Superadmin |

-   Station admins cannot delete `admin` or `superadmin` accounts; only a superadmin can.
-   `/users/profile` accepts `{ firstName, lastName, username, email, phone }`.
-   Changing the password (`{ currentPassword, newPassword }`) logs out every other device.

#### Approve or reject a driver

-   **PUT** `/users/:id/approval`
-   Body: `{ status: 'approved', seats, lines }` or `{ status: 'rejected' }`
    -   `seats`: passenger seats, 1 to 29. `lines`: 1 to 3 line IDs.
-   Station admins can only assign lines of their own station.
-   Rejecting or deleting a driver takes their louage out of the queue.

---

### Lines

| Method | Endpoint   | Description     | Access     |
| ------ | ---------- | --------------- | ---------- |
| GET    | /lines/    | Get all lines   | Public     |
| POST   | /lines/    | Create a line   | Superadmin |
| PUT    | /lines/:id | Change the fare | Superadmin |
| DELETE | /lines/:id | Delete a line   | Superadmin |

-   Create: `{ stationA, stationB, fare }`. Update: `{ fare }`.
-   A line works in both directions, so each pair of stations has one line.
-   A line with louages in its queue cannot be deleted.

---

### Trips (the louage queue)

| Method | Endpoint            | Description                                   | Access           |
| ------ | ------------------- | --------------------------------------------- | ---------------- |
| GET    | /trips/             | Louages in the queue, first to leave first    | Public           |
| GET    | /trips/:id          | Get trip by ID                                | Public           |
| GET    | /trips/my-trips     | The driver's own trips, with bookings         | Driver           |
| GET    | /trips/station      | The queue of the admin's station, with bookings | Admin/Superadmin |
| POST   | /trips/             | Put a louage in the queue                     | Queue manager    |
| POST   | /trips/:id/depart   | The louage leaves                             | Queue manager    |
| POST   | /trips/:id/cancel   | Take the louage out of the queue              | Queue manager    |
| POST   | /trips/:id/bookings | Book seats for a passenger at the station     | Queue manager    |

-   **Queue manager**: the admin of the departure station, a superadmin, or the driver of the louage if the station has no admin.
-   Filter the public queue with `?departureStation=&arrivalStation=`.
-   Join the queue: `{ line, departureStation, driver }`. `driver` is required for admins and ignored for drivers.
-   Seats come from the driver's approval and the price from the line. They cannot be sent.
-   Station booking: `{ seats, passengerName }`, the name is optional.

---

### Bookings

| Method | Endpoint             | Description              | Access                     |
| ------ | -------------------- | ------------------------ | -------------------------- |
| POST   | /bookings/           | Book seats               | Passenger                  |
| GET    | /bookings/mine       | The passenger's tickets  | Passenger                  |
| POST   | /bookings/:id/cancel | Cancel and free the seats | The passenger or queue manager |
| POST   | /bookings/:id/pickup | Accept or decline a home pickup | The driver or queue manager |

-   Book: `{ departureStation, arrivalStation, seats }`. The server picks the first louage with enough seats.
-   A passenger can have one active booking at a time.
-   Home pickup: add `pickup: { address, latitude, longitude }` when booking, at most 10 km from a station that has a location. Answer with `{ accept: true | false }`.
-   Pickup addresses are erased when the louage leaves or the booking is cancelled.

---

### Stations

| Method | Endpoint                     | Description               | Access                       |
| ------ | ---------------------------- | ------------------------- | ---------------------------- |
| GET    | /stations/                   | Get all stations          | Public                       |
| GET    | /stations/:id                | Get station by ID         | Public                       |
| POST   | /stations/                   | Create new station        | Superadmin                   |
| PUT    | /stations/:id                | Update station            | Superadmin, or its own admin |
| DELETE | /stations/:id                | Delete station            | Superadmin                   |
| POST   | /stations/:id/admins         | Appoint an admin          | Superadmin                   |
| DELETE | /stations/:id/admins/:userId | Remove an admin           | Superadmin                   |

-   Create: `{ name, location }`. Update: `{ name, online, location }`. `location` is `{ latitude, longitude }`, or `null` to remove it.
-   A station's admin can change `online` and `location`, but not `name`.
-   Online booking is closed while `online` is `false`. Whoever manages the queue can still add passengers.
-   Appoint an admin: `{ email }` of a registered passenger. Removed admins become passengers again.
-   A station with lines or admins cannot be renamed or deleted.

---

### Health

| Method | Endpoint | Description  | Access |
| ------ | -------- | ------------ | ------ |
| GET    | /health/ | Health check | Public |

---

## Models (Clarified)

### User Model

-   `firstName`: String (required)
-   `lastName`: String (required)
-   `username`: String (required, unique)
-   `email`: String (required, unique)
-   `password`: String (required, min 6 chars)
-   `role`: 'driver' | 'passenger' | 'admin' | 'superadmin' (required)
    -   **Note:** Only `'passenger'` and `'driver'` can be set from the frontend. `admin` and `superadmin` are assigned by backend/admin only.
-   `station`: String (required for admin, station name, not a reference)
-   `approvalStatus`: 'pending' | 'approved' | 'rejected' (drivers only, default: 'pending')
-   `driverDetails`: `{ vehicleType, licensePlate, licenseNumber, experience, seats, lines }` (`seats` and `lines` are set on approval)
-   `createdAt`: Date

### Line Model

-   `stationA`, `stationB`: String (station names, stored in alphabetical order)
-   `fare`: Number (TND per seat)

### Trip Model

-   `line`: Line ID (reference to Line, required)
-   `driver`: User ID (reference to User, required)
-   `departureStation`, `arrivalStation`: String (station names, required)
-   `seats`, `availableSeats`: Number (required)
-   `price`: Number (fare per seat when the louage joined the queue)
-   `status`: 'queued' | 'departed' | 'cancelled' (default: 'queued')
-   `queuedAt`, `departedAt`: Date
-   `bookings`: list of `{ passenger, passengerName, seats, code, pickup, status, createdAt }`, never returned by public endpoints
    -   `status`: 'reserved' | 'cancelled'
-   `createdBy`: User ID (reference to User, required)

### Station Model

-   `name`: String (required, unique)
-   `online`: Boolean (default: true)
-   `location`: `{ latitude, longitude }` (optional, needed for home pickup)
-   `createdAt`: Date
-   `admins`: added to answers, the users with role `admin` whose `station` is this name

---

## Roles & Permissions

-   **passenger**: Can view the queue and reserve seats
-   **driver**: Can join the queue of their lines where the station has no admin
-   **admin**: Can manage drivers, stations, bookings for their station
-   **superadmin**: Full access

---

## Error Handling

-   All responses are JSON: `{ success, data, message }`
-   On error: `{ success: false, data: null, message: 'Error message' }`
-   Common booking and queue errors also have a `code`, such as `NO_SEATS` or `ALREADY_BOOKED`, which the client translates

---

## Notes for Frontend

-   Send credentials (cookies) with requests: `withCredentials: true` in fetch/axios
-   For protected routes, check for 401/403 errors
-   See `TECH_STACK.md` for stack details

---

## Contact

For questions, contact the backend team.
