# 🚕 Quick Cab — Backend API Server

A production-quality **Node.js** backend API server for an Indian cab booking platform, powering Flutter mobile apps and a Next.js SuperAdmin panel.

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Framework | Express.js |
| ORM | Prisma |
| Database | PostgreSQL |
| Real-time | Socket.IO |
| Cron Jobs | node-cron |

## Project Structure

```
├── prisma/
│   ├── schema.prisma          # Database schema (all 7 tables)
│   ├── seed.js                # Seed script with test data
│   └── migrations/            # Auto-generated migrations
├── src/
│   ├── index.js               # Entry point (Express + Socket.IO)
│   ├── config/db.js           # Prisma client singleton
│   ├── controllers/           # Request handlers
│   ├── services/              # Business logic
│   ├── routes/                # Route definitions
│   ├── socket/                # Socket.IO event handlers
│   ├── cron/                  # Scheduled tasks
│   ├── middleware/            # Error handling
│   └── utils/                 # Helpers (Haversine distance)
├── postman/                   # Postman collection
├── .env.example               # Environment variables template
└── README.md
```

## Setup & Run

### Prerequisites

- **Node.js** >= 18
- **PostgreSQL** >= 14 (running locally or remote)

### 1. Clone & Install

```bash
git clone <repo-url>
cd quick-cab-backend
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
# Edit .env and set your PostgreSQL connection string:
# DATABASE_URL="postgresql://username:password@localhost:5432/quickcab?schema=public"
```

### 3. Run Database Migrations

```bash
npx prisma generate
npx prisma migrate dev --name init
```

### 4. Seed the Database

```bash
npm run seed
```

This creates test data:
- 2 passengers, 2 drivers, 1 admin
- 2 driver subscriptions
- 5 nearby service providers (Delhi area)

### 5. Start the Server

```bash
# Development (with hot-reload)
npm run dev

# Production
npm start
```

Server runs at: `http://localhost:3000`

---

## API Reference

### 📍 Base URL: `http://localhost:3000`

---

### Booking Flow (7 Steps)

#### 1. Request a Cab
```
POST /bookings/request
```
**Body:**
```json
{
  "passenger_id": "<user_id>",
  "pickup": "Connaught Place, Delhi",
  "dropoff": "India Gate, Delhi"
}
```
**Response:** Booking with `status: "searching"`. Auto-cancels after 10 minutes if no driver accepts.

---

#### 2. Get Available Bookings (for Drivers)
```
GET /bookings/available
```
**Response:** List of bookings with `status: "searching"`.

---

#### 3. Accept a Booking
```
POST /bookings/:id/accept
```
**Body:**
```json
{
  "driver_id": "<driver_id>"
}
```
**Response:** Booking with `status: "accepted"`. Driver marked as unavailable.

---

#### 4. Start the Ride
```
POST /bookings/:id/start
```
**Response:** Booking with `status: "in_progress"`.

---

#### 5. Complete the Ride
```
POST /bookings/:id/complete
```
**Body:**
```json
{
  "fare": 250
}
```
**Response:** Booking with `status: "completed"`. Commission (15%) deducted, driver wallet credited with earnings. All operations are atomic.

---

#### 6. Cancel a Booking
```
POST /bookings/:id/cancel
```
**Body:**
```json
{
  "reason": "Changed plans",
  "cancelled_by": "passenger"
}
```

---

#### 7. Get Booking Details
```
GET /bookings/:id
```
**Response:** Full booking with passenger, driver, and commission details.

---

### Wallet & Transactions

#### Add Money (Admin)
```
POST /wallet/add
```
**Body:**
```json
{
  "user_id": "<user_id>",
  "amount": 500
}
```

#### Get Wallet Balance
```
GET /wallet/balance?user_id=<user_id>
```

#### Get Transaction History
```
GET /wallet/transactions?user_id=<user_id>&page=1&limit=20
```

---

### Nearby Services

#### Find Nearby Service Providers
```
GET /nearby-services?lat=28.6139&lng=77.2090&type=puncture
```
**Query Params:**
- `lat` (required): Latitude
- `lng` (required): Longitude
- `type` (optional): Filter by service type (`puncture`, `mechanic`, `towing`, `fuel`, `car_wash`)
- `radius_km` (optional): Search radius in km (default: 50)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "name": "Quick Fix Puncture Shop",
      "phone": "9811001001",
      "service_type": "puncture",
      "distance_km": 0.12
    }
  ],
  "count": 1
}
```

---

## Socket.IO — Real-Time Driver Location

Connect to `ws://localhost:3000`

### Events

| Event | Direction | Payload | Description |
|---|---|---|---|
| `driver:update-location` | Driver → Server | `{ driver_id, lat, lng }` | Driver sends location every 5s |
| `driver:location-updated` | Server → Client | `{ driver_id, lat, lng, timestamp }` | Broadcast to booking room |
| `booking:join` | Client → Server | `{ booking_id }` | Join a booking room for live updates |
| `booking:leave` | Client → Server | `{ booking_id }` | Leave booking room |
| `booking:joined` | Server → Client | `{ booking_id, room }` | Confirmation of room join |
| `booking:left` | Server → Client | `{ booking_id }` | Confirmation of room leave |
| `error` | Server → Client | `{ message }` | Error notification |

### Flutter Integration Example

```dart
import 'package:socket_io_client/socket_io_client.dart' as IO;

final socket = IO.io('http://localhost:3000', <String, dynamic>{
  'transports': ['websocket'],
});

// Passenger: Join booking room
socket.emit('booking:join', {'booking_id': 'abc123'});

// Passenger: Listen for driver location
socket.on('driver:location-updated', (data) {
  print('Driver at: ${data['lat']}, ${data['lng']}');
});

// Driver: Send location
socket.emit('driver:update-location', {
  'driver_id': 'driver123',
  'lat': 28.6139,
  'lng': 77.2090,
});
```

---

## Commission Logic

- **Platform commission** = 15% of fare
- On ride **complete**: commission record created with `status: "pending"`
- **Cron job** runs every hour: releases commissions that have been pending for 24+ hours
- All fare/commission/wallet operations use **atomic database transactions**

---

## Auto-Cancel Logic

- When a booking is created with `status: "searching"`, a 10-minute timer starts
- If no driver accepts within 10 minutes, the booking is automatically cancelled
- Cancel reason: `"auto_cancelled_no_driver"`
- Timer is cleared when a driver accepts the booking

---

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | — |
| `PORT` | Server port | `3000` |
| `COMMISSION_RATE` | Platform commission rate | `0.15` |
| `AUTO_CANCEL_MINUTES` | Minutes before auto-cancel | `10` |

---

## Available Scripts

| Script | Command | Description |
|---|---|---|
| `npm run dev` | `nodemon src/index.js` | Start with hot-reload |
| `npm start` | `node src/index.js` | Production start |
| `npm run migrate` | `npx prisma migrate dev` | Run migrations |
| `npm run seed` | `node prisma/seed.js` | Seed test data |
| `npm run generate` | `npx prisma generate` | Generate Prisma client |
| `npm run studio` | `npx prisma studio` | Open Prisma Studio GUI |
