

TypeScript + Express + MongoDB backend for authentication flows.

## Features
- Signup with password hashing
- Email verification with 6-digit OTP
- Login with JWT access + refresh tokens
- Forgot password and reset password by OTP
- Logout and refresh token support
- Protected `me` endpoint

## Project structure
Matches this shape under `src/`:
`config, constants, controllers, docs, helpers, interfaces, middlewares, models, routes, scripts, services, utils, validations, views`

## Setup
1. Copy `.env.example` to `.env`
2. Install dependencies
3. Run development server

```bash
npm install
npm run dev
```

Base URL: `http://localhost:8080/api/v1`

## Auth APIs
- `POST /auth/signup`
- `POST /auth/verify-email`
- `POST /auth/resend-verification`
- `POST /auth/login`
- `POST /auth/forgot-password`
- `POST /auth/reset-password`
- `POST /auth/refresh-token`
- `POST /auth/logout`
- `GET /auth/me`
