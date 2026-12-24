# Louage System

A booking app for Tunisian **louage** shared taxis. Passengers find a line and reserve seats, drivers join the queue of their line, and station admins approve drivers and run the queue. As in real life, a louage has no timetable: it leaves when it is full.

> **Status: work in progress.** Lines, louage queues, seat booking, tickets, driver approval, home pickup and station management work. The app can be installed and shows tickets without internet. SMS and offline reservations are not built yet. See [docs/SCOPE.md](docs/SCOPE.md) for the MVP scope.

## Planned MVP features

**Passengers:** search available trips, reserve seats online or offline, request home pickup within 10 km, receive a digital ticket.

**Drivers:** register a vehicle (admin approval required), join the queue of a line, manage seat availability, accept pickup requests.

**Station admins:** approve or reject drivers, override bookings, mark a station offline, resolve booking conflicts.

## Tech stack

| Layer | Technology |
| --- | --- |
| Client | React 19, Vite, Redux Toolkit, React Router, React Bootstrap, React Hook Form, i18next, vite-plugin-pwa (Workbox) |
| Server | Node.js, Express 5, MongoDB with Mongoose, JWT in HTTP-only cookies, express-validator |
| Tooling | ESLint, Prettier, Vitest and Testing Library |

More detail in [docs/TECH_STACK.md](docs/TECH_STACK.md).

## API

REST API with role-based access (passenger, driver, admin, superadmin):

- `/auth`: register, login, logout, profile
- `/users`: profile and password updates, admin user management, driver approval
- `/stations`: CRUD, station admins, online booking on or off
- `/lines`: routes between two stations, with their official fare
- `/trips`: the louage queue
- `/bookings`: seat reservations and tickets
- `/health`: health check

Full reference: [docs/BACKEND_API_REFERENCE.md](docs/BACKEND_API_REFERENCE.md).

## Getting started

Requirements: Node.js and a MongoDB database (local or Atlas).

```bash
git clone https://github.com/SalimElheni1/louage-system.git
cd louage-system
npm install
npm install --prefix server
npm install --prefix client

# configure the server
cp server/.example.env server/.env   # then set MONGODB_URI, JWT_SECRET, CORS_ORIGIN

# optional: fill an empty database with example stations, lines and accounts
npm run seed --prefix server

# run client and server together
npm run dev
```

### First superadmin

A superadmin manages stations, lines, fares and station admins. Register an account in the app, then run:

```bash
npm run make-superadmin --prefix server -- someone@example.com
```

### Tests

The API tests need a running MongoDB. They only use a database named `louage-test`, **which they empty first**. The default server is `mongodb://127.0.0.1:27017`; set `TEST_MONGODB_URI` to use another one.

```bash
npm test --prefix server
```

## Project structure

```
louage-system/
├── client/   React app (Vite)
├── server/   Express API
└── docs/     Scope, tech stack and API reference
```

## Author

**Salim Elhani**, full-stack JavaScript developer · [LinkedIn](https://www.linkedin.com/in/salimelheni1/) · [GitHub](https://github.com/SalimElheni1)
