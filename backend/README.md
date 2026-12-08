# Backend

The API is an Express server with the shop data kept in memory.

From the repository root, with Node.js 22.12 or newer:

1. Run `npm install` once.
2. Start the API with `npm start`. It listens on http://localhost:4000.
3. `npm run dev` restarts the API when `backend/server.js` changes.

Send `X-App-Key: demo-app-key` on every route except `GET /health`.
