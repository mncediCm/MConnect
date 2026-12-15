# MConnect — Real-Time Chat Application

MConnect is a full-stack real-time messaging application built with React, Node.js, Express, Socket.IO and MongoDB.

## Features
- User registration and login with JWT authentication and bcrypt password hashing
- User profiles and online/offline presence
- Search users and start direct conversations
- Group channels with member lists
- Real-time messages, typing indicators and message history
- Unread message counts, message search and responsive light interface
- Socket.IO authentication and room-based message delivery

## Requirements
- Node.js 20+
- npm
- MongoDB local instance or MongoDB Atlas connection string

## 1. Configure the backend
```bash
cd server
npm install
```
Copy `.env.example` to `.env` and set `MONGO_URI` and `JWT_SECRET`.

## 2. Configure the frontend
```bash
cd ../client
npm install
```
Copy `.env.example` to `.env`. The default API URL is `http://localhost:5000`.

## 3. Run the application
Open two terminals:

Terminal 1:
```bash
cd server
npm run dev
```

Terminal 2:
```bash
cd client
npm run dev
```

Open the Vite URL (normally http://localhost:5173) in two browser windows and register two different users to test live messaging.

## Project structure
- `client/` — React interface
- `server/` — Express API, MongoDB models and Socket.IO server

## Notes
This is a development-ready learning project. Before public production deployment, configure HTTPS, secure cookie/token handling appropriate to your deployment, rate limiting, email verification, password reset, upload storage, logging, backups and moderation/reporting controls. Never commit `.env` files.
