# Original ZIP — Technical Audit Summary

**Source examined:** user-provided `BEP20-main.zip` (uploaded in this conversation).  
**Audit scope:** static review of source/configuration and a build/lint attempt; not a penetration test, legal opinion, full dependency audit or runtime certification.

## High-risk findings observed
1. A default administrator username/password was documented in the source README. Any credential disclosed in a source archive must be treated as compromised and must not be reused.
2. Authentication contained a hard-coded fallback JWT signing secret if the environment secret was absent.
3. Database initialization included administrator seeding behavior that reset/overwrote the administrator password hash on initialization.
4. The application contained automatic yield/accrual logic that credited balances and referral credits, matured principal and moved balances.
5. The client dashboard calculated earnings in the browser on a ticking timer, which is unsuitable as an authoritative financial ledger.
6. The server exposed deposit configuration and blockchain/deposit checking paths. Those functions need legal, custody, payment and security review before any live use.
7. The original app included deposit, withdrawal, claim, referral, KYC and admin balance-management routes. Their presence does not establish regulatory permission or legal compliance.
8. Plan validation used inconsistent field names (`min_deposit`/`max_deposit` in plan data versus `min_amount`/`max_amount` in a route).
9. Build/lint checks reported TypeScript errors in the original source, including event-log typing, AdminPage state typing, DashboardPage state/position typing and missing `CheckSquare` imports.
10. The archive contained `.env`, SQLite database/WAL/SHM files, `node_modules`, built `dist` files and a nested source archive. These are not suitable to blindly redistribute as a clean source release.

## Rebuild decisions
- Replaced the yield/deposit/withdrawal design with a sandbox-only account and administration workflow.
- Removed wallet addresses, blockchain integration, real-money ledger actions, yield accrual and payouts.
- Added PostgreSQL schema, environment-only bootstrap administrator, password hashing, server sessions, CSRF checks, origin validation, basic rate limiting and audit logs.
- Excluded original `.env`, database files, node_modules, dist output and nested archive from this deliverable.

## Verification limitation
This audit is based on the files available in the uploaded archive and static inspection. It is not proof that the original application was exploited, nor a complete security assessment. The original application was not certified production-ready by this review.
