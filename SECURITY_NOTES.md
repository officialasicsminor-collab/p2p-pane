# Security Notes and Known Limitations

## Controls in this candidate
- Passwords are stored as salted scrypt hashes; plaintext passwords are not stored.
- Sessions are random opaque identifiers stored server-side, with an eight-hour expiry and HttpOnly/SameSite cookies.
- CSRF token is required for authenticated state-changing requests.
- Browser origin is checked when an Origin header is supplied.
- Static responses set a restrictive Content Security Policy and common browser security headers.
- Database queries use PostgreSQL parameter placeholders.
- User/admin authorization is checked server-side.
- Admin bootstrap credentials are environment supplied; no fixed password is committed.
- Production startup fails if the session secret is shorter than 32 bytes.

## Known limitations — do not waive
- IP rate limits are in-memory and reset on restart; deploy a reverse proxy/WAF and shared rate limiter before public exposure.
- There is no MFA, OTP, verified email, password reset, account recovery or session management screen.
- There is no formal privacy consent manager, data-subject request workflow, retention scheduler or breach-notification workflow.
- Audit logs are database rows, not cryptographically immutable or externally archived.
- No independent penetration test, SAST/DAST, dependency vulnerability review, load test or external audit has been completed for this package.
- TLS must be terminated by a correctly configured reverse proxy/load balancer. Do not expose the Node port directly to the public internet.
- Configure PostgreSQL TLS, least-privilege database credentials, encrypted backups, secrets management, monitoring and restore drills.
- Add a trusted proxy configuration before relying on client IP rate limiting; the app currently uses the direct socket address.
- The initial admin is seeded only when no admin exists. This app does not provide a self-service admin password reset or admin MFA.
- No production-grade user suspension, data export/deletion or admin access-review workflow is included.

## Security release gates
1. Threat model and data-flow review signed by the operator.
2. Independent source-code review and penetration test.
3. Dependency and container image vulnerability scan; pin and review transitive dependencies.
4. MFA for all administrator accounts and secure recovery procedure.
5. Centralized rate limiting, alerting, log retention and incident response.
6. Verified backup encryption and restore test.
7. TLS, HSTS, reverse-proxy and production CSP review.
8. Privacy/data-retention and access-control review.
