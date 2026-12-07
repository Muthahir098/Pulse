Pulse – Engineering Notes

1. Key Technical Decisions

Backend

- Used Node.js, Express, and TypeScript to build REST APIs.
- Used SQLite with better-sqlite3 for persistent local storage.
- Implemented Bearer token authentication with mock OTP verification.
- Used database transactions to make call creation and wallet deduction atomic.

Billing

- The first minute is charged when a call starts.
- Used "Math.ceil()" to calculate started minutes.
- Heartbeat requests are sent every 15 seconds.
- Only additional uncharged minutes are deducted.
- Calls automatically end when the wallet reaches zero.

Mobile

- Used React Native with Expo for Android compatibility.
- Used server responses as the source of truth for call duration and wallet balance.
- Added loading-state protection to prevent repeated Start Call requests.

Testing

- Used Node.js built-in test runner.
- Used Supertest for API testing.
- Added automated tests for billing, automatic call termination, and duplicate call prevention.

2. AI Assistance

AI tools were used to help with code structure, debugging, implementation guidance, and documentation.

All implemented features were tested locally.

3. One Thing AI Got Wrong

During mobile development, an incorrect API import path caused an Expo Metro bundling error.

The import path was corrected to match the actual project folder structure, and the application worked successfully afterward.

4. Limitations

- Calling is simulated; real audio and WebRTC are not implemented.
- OTP authentication is intended for development and testing.
- Wallet top-ups are simulated and do not use a real payment gateway.

5. Future Improvements

- Integrate real-time audio using WebRTC.
- Add production-grade authentication.
- Integrate a payment gateway.
- Add call history and transaction tracking.