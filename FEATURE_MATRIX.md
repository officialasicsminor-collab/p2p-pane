# Feature and Control Matrix

| Area | Included in this build | Boundary / status |
|---|---|---|
| Account registration | Username, email, password | No OTP or email verification |
| Authentication | Password sign-in, scrypt hash, server session | No MFA or password reset |
| Roles | User and administrator | Minimal RBAC; independent authorization review required |
| Plan catalogue | Admin create, status, duration, demo-unit bounds | No ROI, yield, interest or earning rate fields |
| Dashboard | Demo balance and recent demo transactions | Units are fictional; no monetary value |
| Deposits | Not present | No fiat, UPI, bank, crypto or wallet deposits |
| Withdrawals | Not present | No payout or transfer workflow |
| Blockchain | Not present | No wallet connect, chain RPC or deposit monitor |
| Yield / returns | Not present | No accrual, compounding or promised returns |
| Referrals / commissions | Not present | No referral rewards or multi-level commissions |
| Admin audit | Basic event log | Not tamper-proof / not a compliance-grade immutable log |
| CMS / announcements | Announcement create endpoint | Page editing and public publishing UI not included |
| Telegram | Not integrated | Future integration requires consent, secure linking and privacy review |
| KYC / AML | Not integrated | Requires a legally approved policy and specialist provider/process |
| Notifications | Not integrated | No email/SMS/WhatsApp provider |
| Backups / DR | PostgreSQL volume template | Backup, restore and DR drills are operator responsibilities |

A feature being absent is not a defect in this restricted review build; it is an explicit safety boundary.
