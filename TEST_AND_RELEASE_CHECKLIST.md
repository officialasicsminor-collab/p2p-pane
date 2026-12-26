# Test and Release Checklist

## Local smoke test
- [ ] PostgreSQL 16+ starts and reports healthy.
- [ ] App starts with valid `.env` and refuses weak production `SESSION_SECRET`.
- [ ] Admin is created from environment credentials only when no admin exists.
- [ ] Registration rejects invalid username, invalid email and password shorter than 12 characters.
- [ ] Duplicate username/email returns conflict.
- [ ] User can sign in and see sandbox dashboard.
- [ ] User cannot access admin endpoints.
- [ ] Admin can create a draft/published demo plan.
- [ ] Only published plans are shown in the user catalogue.
- [ ] Admin can view users and audit events.
- [ ] Missing/invalid CSRF token blocks state-changing authenticated API calls.
- [ ] Logout invalidates the server-side session.
- [ ] No deposit, withdrawal, yield, payout or blockchain endpoint exists.

## Required before any public deployment
- [ ] Legal/compliance sign-off for exact live business model.
- [ ] Privacy and data protection review.
- [ ] Security threat model and independent penetration test.
- [ ] MFA and secure admin recovery.
- [ ] Shared rate limiting/WAF and bot protection.
- [ ] TLS/HSTS and reverse-proxy review.
- [ ] Dependency/container vulnerability scans.
- [ ] Backup, restore and disaster recovery tests.
- [ ] Monitoring, incident response, retention and access review.
- [ ] Accessibility and cross-browser QA.

## Build verification status
This archive is a source package, not a signed release binary. The package includes `npm run check` for syntax validation and `npm test` for the Node test runner. A clean deployment test against a real PostgreSQL instance, container scan, security test and legal sign-off remain outstanding. Do not mark these as passed without evidence.
