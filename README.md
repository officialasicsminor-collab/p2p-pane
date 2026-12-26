# P2P Panel Desk — Compliance Review Build

**Version:** 1.0.0  
**Build type:** controlled sandbox / technical review candidate  
**Runtime:** Node.js 22+ and PostgreSQL 16+  
**Status:** not approved for production financial activity.

## Purpose
This package is a clean, portable rebuild intended to let a legal, compliance, security and product team review account management, plan catalogue administration, demo-ledger records, basic roles and audit events.

It is deliberately **not a live P2P exchange, investment product, wallet, payment gateway or deposit/payout platform**. It does not accept or custody funds, connect to a blockchain, calculate or accrue yield, promise returns, execute trades, or process withdrawals. The term “P2P” in the product name does not imply that peer-to-peer money movement is implemented.

## What is included
- Unique username and email registration with password sign-in.
- Password hashing using Node.js `scrypt` and per-password random salts.
- Server-side sessions in PostgreSQL, HttpOnly/SameSite cookies, CSRF token checks and origin validation.
- Basic role separation: user and administrator.
- Admin plan catalogue with draft/published/archived states and **demo units only**.
- Fictional demo transaction ledger and dashboard.
- Audit records for registration, login and administrator changes.
- Login/registration IP rate limits (in-memory; use edge/WAF rate limits in a production deployment).
- Docker Compose deployment template, schema, environment template and review documentation.

## Explicitly not implemented
- Email/mobile OTP, verified email delivery, MFA or password reset.
- KYC/AML screening, sanctions/PEP checks, transaction monitoring or regulatory reporting.
- Real deposits, withdrawals, custody, escrow, crypto transfer, blockchain verification, exchange, yield, interest, staking, referral commissions or payouts.
- Live Telegram bot, payment-provider integration, bank/UPI integration or external wallet integration.
- Production-grade operational monitoring, backup automation, disaster recovery, penetration testing or independent security certification.

Do not represent absent features as available. These omissions are intentional; they must be separately designed and legally approved before any proposed live activity.

## Run locally
1. Install Node.js 22+ and Docker Desktop / Docker Engine with Compose.
2. Copy `.env.example` to `.env`.
3. Set unique random values for `POSTGRES_PASSWORD`, `SESSION_SECRET` (32+ random bytes) and `ADMIN_PASSWORD`. Change the admin username/email too. Never commit `.env`.
4. Start with `docker compose up --build`.
5. Open `http://localhost:3000`.

The first administrator is created only if no admin exists and all three `ADMIN_*` variables are set. The admin password is never embedded in source. If an admin already exists, changing the environment variable does not reset its password; use a separately reviewed password-management process.

For local development without Docker, create a PostgreSQL database, set `DATABASE_URL`, then run `npm install` and `npm start`.

## Before submission
- Replace all sample organization/contact details in the legal pack with verified entity details.
- Provide the original source ZIP and this rebuilt package to counsel if they need to compare implementation changes.
- Have an independent reviewer run the deployment and inspect the database, API and security controls.
- Do not switch on live money movement by adding a wallet address or payment credentials to this sandbox.

See `docs/` for the source audit, feature matrix, security notes, India legal-review questions, test plan and release checklist.
