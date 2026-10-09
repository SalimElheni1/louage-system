# Louage System

A booking app for Tunisian **louage** shared taxis. Passengers search trips and reserve seats, drivers publish their schedules, and station admins approve drivers and resolve booking conflicts.

> **Status: work in progress.** Authentication, users, stations and trips are in place on the backend; the passenger booking flow is being built. See [docs/SCOPE.md](docs/SCOPE.md) for the MVP scope.

## Planned MVP features

**Passengers:** search available trips, reserve seats online or offline, request home pickup within 10 km, receive a digital ticket.

**Drivers:** register a vehicle (admin approval required), declare trip schedules, manage seat availability, accept pickup requests.

**Station admins:** approve or reject drivers, override bookings, mark a station offline, resolve booking conflicts.

## Tech stack

| Layer | Technology |
| --- | --- |
| Client | React 19, Vite, Redux Toolkit, React Router, React Bootstrap, React Hook Form, i18next, Dexie (IndexedDB), Workbox (PWA) |
| Server | Node.js, Express 5, MongoDB with Mongoose, JWT in HTTP-only cookies, express-validator |
| Tooling | ESLint, Prettier, Vitest and Testing Library |

More detail in [docs/TECH_STACK.md](docs/TECH_STACK.md).

## API

REST API with role-based access (passenger, driver, admin, superadmin):

- `/auth`: register, login, profile
- `/users`: profile and password updates, admin user management, logout
- `/stations` and `/trips`: CRUD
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

# run client and server together
npm run dev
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
