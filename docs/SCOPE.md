# MVP SCOPE

## Core Features (MVP)

### Passenger

-   [x] Search available trips
-   [ ] Reserve seats (online: done, offline: to do)
-   [x] Request home pickup (10km radius)
-   [x] Receive digital ticket

### Driver

-   [x] Register vehicle (admin approval required)
-   [x] Join the queue of a line (replaces fixed trip schedules, see below)
-   [x] Manage seat availability
-   [x] Accept home pickup requests

### Station Admin

-   [x] Approve/reject drivers
-   [x] Override bookings (add or cancel any booking at their station)
-   [x] Mark station offline
-   [ ] Resolve booking conflicts

---

## How the queue works

-   A **line** links two stations in both directions, with one official fare per seat.
-   An admin approves each driver for a number of passenger seats and up to 3 lines.
-   A louage joins the queue of a line and has **no fixed departure time**: it leaves when it is full, or earlier if whoever manages the queue decides so.
-   The station admin manages the queue. Where a station has no admin, drivers manage their own louage.
-   Passengers get the first louage in the queue with enough seats for their whole group. Groups are never split.
-   Seats go to whoever books first, online or at the station. The priority order listed under Technical Scope is not implemented.

---

## User Stories (Examples)

-   **Passenger**: "As a passenger, I want to search for available trips and reserve a seat so I can travel easily."
-   **Driver**: "As a driver, I want to join the queue of my line and manage seat availability."
-   **Station Admin**: "As an admin, I want to approve drivers and resolve booking conflicts."

---

## Acceptance Criteria (Sample)

-   Passengers can only see trips with available seats in real time.
-   A driver can only be in one queue at a time.
-   Admins can override any booking.

---

## Technical Scope

-   Offline-first PWA (Progressive Web App)
-   Real-time seat map (Socket.IO)
-   SMS fallback system (Twilio)
-   Priority queuing:
    1. Physical tickets
    2. Admin bookings
    3. Online reservations

---

## Glossary

-   **Louage**: Shared taxi system common in North Africa.
-   **Station Admin**: User with permissions to manage drivers, bookings, and station status.
-   **Offline-first**: App works without internet and syncs when online. Today the app opens offline and shows saved tickets; booking needs internet.

---

## Out of Scope (V2+)

-   Digital payments
-   Return tickets
-   Loyalty programs

---

## Notes

-   MVP = Minimum Viable Product. Only features above are required for first release.
-   See `TECH_STACK.md` for technology choices and rationale.
