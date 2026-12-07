Pulse – Mobile Calling & Wallet Application

Overview

Pulse is a simulated mobile calling application built using React Native (Expo), Node.js, TypeScript, Express, and SQLite.

Users can log in using mock OTP authentication, view and top up their wallet, connect with a listener, and make simulated calls. The backend handles call duration, billing, wallet balance, and automatic call termination.

Note: This is a simulated calling application. Real audio and WebRTC integration are not included.

Features

- Mock OTP authentication
- Wallet balance and top-up
- Simulated listener calling
- Server-side call duration tracking
- ₹1 charge per started minute
- 61-second call costs ₹2
- Automatic call termination when wallet reaches zero
- Heartbeat requests every 15 seconds
- Duplicate heartbeat protection
- Double-tap protection when starting calls
- SQLite database storage

Technology Stack

Mobile

- React Native
- Expo
- TypeScript

Backend

- Node.js
- Express.js
- TypeScript
- SQLite
- better-sqlite3

Testing

- Node.js Test Runner
- Supertest

Project Structure

Pulse/
│
├── backend/
│   ├── src/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── database.ts
│   │   └── server.ts
│   ├── tests/
│   │   ├── billing.test.ts
│   │   └── calls.test.ts
│   └── package.json
│
├── mobile/
│   ├── src/
│   │   ├── app/
│   │   └── api.ts
│   └── package.json
│
├── README.md
└── NOTES.md

Requirements

- Node.js and npm
- VS Code
- Expo Go on an Android device
- Computer and phone connected to the same Wi-Fi network

Backend Setup

Open a terminal:

cd backend
npm install
npm run dev

Backend runs on:

http://localhost:5000

Mobile Setup

Open another terminal:

cd mobile
npm install
npx expo start --tunnel

Scan the QR code using Expo Go.

Important: Update "mobile/src/api.ts" with your computer's current local network IP address:

const API_BASE_URL = "http://YOUR_COMPUTER_IP:5000";
export default API_BASE_URL;

Keep the backend server running while testing the mobile app.

Test Account

Detail| Value
Phone number| +910000000001
Authentication| Mock OTP
Listener| Asha
Initial wallet balance| ₹0

The mock OTP is returned by the backend for development testing.

Top up the wallet through the application before starting a call.

Billing Logic

- Calls are charged ₹1 per started minute.
- The first minute is charged when a call starts.
- Additional minutes are charged through heartbeat requests.
- Duplicate heartbeats within the same minute do not create duplicate charges.
- Calls automatically end when the wallet balance reaches zero.

Example:

Call duration| Total charge
30 seconds| ₹1
60 seconds| ₹1
61 seconds| ₹2
120 seconds| ₹2
121 seconds| ₹3

Automated Tests

Run:

cd backend
npm test

The test suite covers:

1. Duplicate heartbeat billing prevention.
2. Automatic call termination at zero wallet balance.
3. Correct billing for a 61-second call.
4. Double-tap protection when starting a call.

API Endpoints

Method| Endpoint| Purpose
POST| "/auth/otp/request"| Request OTP
POST| "/auth/otp/verify"| Verify OTP
GET| "/wallet"| Get wallet balance
POST| "/wallet/topups"| Add wallet balance
POST| "/calls"| Start a call
POST| "/calls/:id/heartbeat"| Update call billing
POST| "/calls/:id/end"| End a call

Future Improvements

- Real-time audio calling with WebRTC.
- Push notifications.
- Secure production authentication.
- Payment gateway integration.
- Call history and transaction records.

Author

Developed as part of the Pulse Mobile + Backend Engineering Assessment.
