# SystemSpec.md

**Real Estate SaaS CRM — Full System Specification (Production Ready)**

> Version: v1.1
> Target markets: India & Dubai
> Purpose: Multi-tenant SaaS CRM for real estate builders — leads → units → booking → payments → construction → reporting.
> Tech summary (recommended): Frontend: React / Next.js + Tailwind; Backend: Node.js + TypeScript (Express/Nest); DB & Auth & Storage: Supabase (Postgres + Storage); Worker Queue: Redis + BullMQ; Cache: Redis.

---

## 1. High-level overview

* Multi-tenant SaaS platform. Each tenant = one builder company (e.g., Laxmi Group).
* Provide complete lifecycle: lead ingestion → assign → site visits → booking → finance (receipts, invoices) → construction milestones → customer portal → reporting.
* Roles & permissions, strong tenant isolation, audit logs, email-only notifications (OTP + transactional emails). SMS architecture present but disabled by config (future toggle).
* Modular architecture (API service, worker service, frontend) enabling phased delivery.

---

## 2. Goals & non-goals

**Goals (Phase-1 → Phase-4 roadmap included):**

* Phase-1 (MVP): Auth (email OTP), tenants, users (Admin/Manager/Agent), CSV lead import, lead assignment, basic project/unit management, booking request workflow (hold → approve → book), email notifications, Supabase storage for files, dashboards for Admin/Manager/Agent.
* Phase-2: Payments (manual + gateway), invoices, receipts, ledger, CP commissions, advanced reporting.
* Phase-3: Construction module full, customer portal, document workflows.
* Phase-4: SaaS billing & subscription, multi-region scaling, advanced monitoring.

**Non-goals (initially):**

* Full payroll / HR payroll engine.
* Complex accounting (beyond ledger & receipts).
* SMS sending (disabled by default).
* Machine learning automation (future).

---

## 3. Multi-tenant model

* Single database instance with tenant-aware tables (recommended).
* Every business data table MUST include `tenant_id UUID NOT NULL`.
* Tenant resolver middleware reads `tenant_id` from JWT claims (issuer uses Supabase or backend auth). No client-supplied tenant_id allowed.
* Row-level security (RLS) on Postgres or middleware enforcement. Optionally per-tenant schemas if needed later.

---

## 4. Roles & permission model (RBAC)

**Roles** (Phase-1 minimal set, extendable):

* `SUPER_ADMIN` — SaaS owner: tenant lifecycle, billing, metrics.
* `ADMIN` (Builder Admin) — full builder-level access.
* `MANAGER` — assign leads, approve holds/bookings, manage agents.
* `AGENT` — handle leads, schedule visits, request hold/bookings.
* `CHANNEL_PARTNER` — external broker; add leads (optional).
* `FINANCE` — payments, receipts (Phase-2).
* `CONSTRUCTION` — milestone updates (Phase-3).
* `CUSTOMER` — portal access for own bookings.

**Permission system**:

* Permission enumerations (e.g., `PROJECT_CREATE`, `UNIT_EDIT`, `LEAD_ASSIGN`, `BOOKING_APPROVE`, `PAYMENT_CREATE`, `NOTIF_SEND`) and role → permission mapping stored in DB or config.
* Middleware: `checkRole()` and `checkPermission()` applied per-route.
* Frontend reflects permissions (menu + UI gating).

---

## 5. Authentication & session security

* Primary flow: **Email OTP** login and verification. OTP is 6-digit, expires in 5 minutes, limit 5 verification attempts. Rate limit OTP requests.
* JWT access token (short-lived, e.g., 15m) + refresh token (HttpOnly cookie). Access token must include `user_id`, `tenant_id`, `role`, `permissions`.
* Device/session tracking: store session id, device info, IP, last active. Provide session list & remote logout.
* OTP used for login; for sensitive actions (e.g., admin actions) optionally require re-OTP/2FA.
* Passwords optional: if added later support hashed passwords (bcrypt) and password reset flows.
* All auth endpoints must be rate-limited and monitored.

---

## 6. Data model (top-level entities)

(Full SQL schema provided separately; below are conceptual entities)

* `tenants` — builder metadata, billing status, config flags (allow_manager_unit_create, storage_limit, etc.).
* `users` — name, email, phone, role, manager_id, tenant_id, is_active.
* `projects` — tenant_id, name, type, location, config.
* `towers`, `floors` — structural grouping.
* `units` — unit_no, floor_no, tower, carpet_area, builtup_area, facing, price, status (AVAILABLE/HOLD/BOOKED/SOLD/CANCELLED), extra JSONB for custom fields.
* `leads` — name, phone, email, source, budget, city, interested_project_id, assigned_agent_id, status, tenant_id.
* `lead_activities` — timeline of calls/notes/followups.
* `import_jobs` & `import_job_items` — CSV job control & per-row errors.
* `bookings` — lead_id, unit_id, agreement_value, token_amount, status (PENDING/CONFIRMED/CANCELLED), created_by.
* `payment_plans` — template plans.
* `payments` — booking_id, amount, transaction_id (unique), mode, status, paid_at.
* `invoices` — auto-generated or manual.
* `construction_milestones`, `construction_updates` — per project.
* `channel_partners` & `commissions`.
* `files` — metadata for storage (module, module_id, file_url, file_type, private/public).
* `notifications` (outbox) — channel, payload, status.
* `audit_logs` — user_id, action, module, data, timestamp.
* `sessions` — device/session tracking.

---

## 7. Detailed modules & flows

### 7.1 Lead Management (Phase-1 priority)

* **Ingestion**: CSV-only or CP/portal leads. CSV template enforced with headers. File uploaded to storage; worker picks up file and processes in batches (e.g., 200 rows/batch).
* **Validation**: header & row validation; invalid rows produce error CSV downloadable by uploader; duplicate detection via phone/email rules (configurable dedupe thresholds).
* **Status pipeline**: New → Contacted → Follow-Up → Site Visit → Negotiation → Booked → Lost.
* **Activities**: Agents add call notes, set next_followup timestamps; worker generates reminders (email) prior to followup time.
* **Assignment**: Manager assigns leads to agents. Auto assignment rules (round-robin, load-balanced) configurable.

### 7.2 Unit & Inventory Management

* Project → Tower → Floor → Unit hierarchical model.
* Unit statuses: AVAILABLE, HOLD, BOOKED, SOLD, CANCELLED.
* Hold request: agent requests hold on a unit for a lead → manager approves hold and sets hold expiry (e.g., 24–48h). Hold changes unit status to HOLD and stores hold_metadata.
* Booking flow: request → approve → token payment → booking confirmation → unit status to BOOKED. All booking state transitions occur inside DB transactions.

### 7.3 Booking & Finance (Phase-1 basic)

* Booking creation link: lead + unit + agreement_value + token_amount.
* Payments initially manual (Finance records token payment). Payment webhook/integration added in Phase-2.
* Idempotency: `payments.transaction_id` unique; webhook flow must be idempotent.
* Receipts: generate PDF receipt and store in Supabase storage; email via outbox.

### 7.4 Construction (Phase-2/3)

* Milestones defined per project. Construction updates include photos (Supabase storage), percent_complete, notes.
* Milestone completion triggers finance demand generation (if plan milestone-linked) and notifies customers.

### 7.5 Channel Partners (CP)

* CP account minimal portal: add leads, view status of leads they created, view commission statements.
* Commission calculation: project-level rules; on booking finalize, commission entry created and marked PENDING until paid.

### 7.6 Notifications (Email-only)

* Outbox pattern: application writes notification row (channel=EMAIL) to `notifications` table within the same transaction as business action (e.g., booking create). Worker process reads the outbox, sends email via provider (SendGrid/Resend/Supabase SMTP), updates row status (SENT/FAILED). Retry policy (exponential backoff, 3 attempts) with dead-letter logging for failed messages.
* Templates: centralized templates store (subject + HTML + placeholders). Template rendering server-side.

### 7.7 Files & Media

* Files uploaded directly to Supabase storage using signed URLs. Frontend pre-process images (resize & compress) but backend validates file size/type and triggers optional virus-scan (implement later or use provider).
* File records stored in `files` table with `private` flag; private files served via signed, time-limited URLs.

---

## 8. API design & contracts

* RESTful endpoints under `/api/v1/...`. Use OpenAPI v3 spec for canonical contract.
* Authentication: Bearer token header. Tenant id obtained from token; server enforces tenant scoping.
* Pagination: `page`, `limit` or cursor-based. Use `meta` in responses.
* Standard response wrapper:

```json
{ "success": true, "data": ..., "meta": {...} }
```

* Error model:

```json
{ "success": false, "error": { "code": "ERROR_CODE", "message": "Human readable" } }
```

* Use combined endpoints for frequently used UI pages (e.g., booking details endpoint returns booking, unit, lead, payment summary in one call).

---

## 9. Database & indexing strategy

* Use Postgres (Supabase). Primary keys UUIDs (`gen_random_uuid()`/`uuid_generate_v4()`).
* Required indexes:

  * `(tenant_id, created_at)` across many tables.
  * `(tenant_id, status)` on units/leads/bookings.
  * `(tenant_id, assigned_agent_id)` on leads.
  * Unique constraints for dedupe: `(tenant_id, email)` in users; `transaction_id` in payments.
* Partitioning plan:

  * For scale, partition large tables (`payments`, `leads`, `lead_activities`) by tenant or by time (monthly/yearly) as usage grows.

---

## 10. Background processing & queue

* Worker(s) run for: CSV parsing, notification sending, follow-up reminders, scheduled reports, nightly maintenance, import retries.
* Use Redis + BullMQ (or Supabase edge functions for small loads). Workers must be idempotent and use distributed locking for single-run cron tasks.

---

## 11. Caching & performance

* Redis caching for:

  * Dashboard aggregates
  * Frequently queried reference lists (projects, unit types)
* Read replicas recommended for heavy reporting queries.
* Materialized views for expensive aggregates (daily revenue, agent performance) updated via scheduled jobs.

---

## 12. Observability & monitoring

* Logging: structured logs (JSON) via central logger (e.g., Logtail / Datadog). Log request context (tenant_id, user_id, request_id).
* Error tracking: Sentry integration for uncaught exceptions and performance traces.
* Metrics: Prometheus/Grafana or cloud provider metrics for latency, DB connections, queue length, failed jobs, email bounce rates.
* Alerts: CPU/disk/queue length/missed backups.

---

## 13. Backups & recovery

* Daily physical + WAL archiving for point-in-time recovery.
* Off-site encrypted backups.
* Test restores regularly.
* Data retention & purge policies (per-tenant retention window), soft-delete + permanent delete policies.

---

## 14. Security & compliance

* All traffic HTTPS; TLS enforced.
* Secrets in vault (not in source).
* DB credentials rotated periodically.
* Role-based access control enforced in all APIs & UI.
* Audit logs for all critical financial & booking actions.
* Data export & deletion endpoints for tenant (GDPR/PDPR etc.).
* Least privilege approach for worker & admin tooling.
* Static code scanning & dependency vulnerability scanning in CI.

---

## 15. Deployment & infra suggestions

* Containerized services (Docker), CI/CD pipeline (GitHub Actions).
* Frontend hosting: Vercel / Netlify (recommended).
* Backend: Managed node app host (Render / DigitalOcean Apps / AWS ECS / GCP Cloud Run).
* DB & Storage: Supabase (DB + Storage). For heavy scale consider managed Postgres (RDS) with read replicas.
* Redis: managed provider (Upstash, Redis Cloud).
* Email provider: Resend / SendGrid / AWS SES (choose by deliverability/price).
* Use PgBouncer for connection pooling.

---

## 16. Scalability concerns & mitigation

* **DB connection exhaustion** → PgBouncer and connection limits.
* **Slow reporting queries** → read replicas + materialized views.
* **Large file growth** → store files in object storage (Supabase) and purge old unused files per retention policies.
* **CSV large imports** → chunking in worker & throttled DB writes.
* **Notification spikes** → rate limit per tenant & batch worker sends.

---

## 17. QA, tests, and release policy

* Unit tests for services & critical business logic.
* Integration tests for booking flow & payment webhook handling.
* E2E tests for major flows (login → lead import → assign → booking).
* Migration tests on staging environment prior to production migrations.
* Canary deploys for significant changes.

---

## 18. Access management & tools

* Admin web UI for SuperAdmin to create/approve tenants, monitor usage, and view logs.
* Tenant Admin panel to manage users, projects, and settings (including feature toggles like allow_manager_create_unit).
* CP portal (minimal) for channel partners to add leads & check commission status.

---

## 19. Observed risks & mitigations (explicit)

* **Payment mismatches** → Use idempotency keys & webhook verification.
* **CSV ingestion errors** → error reports, partial processing & re-upload mechanism.
* **Email deliverability** → domain auth (SPF/DKIM), resend provider fallback.
* **Data leakage between tenants** → strict tenant_id enforcement and RLS.
* **Scaling costs** → monitor storage and usage; tiered billing and storage caps per plan.

---

## 20. SaaS billing & plans (brief)

* Tiered plans (Starter / Growth / Enterprise), each with limits: users, storage, monthly leads imports, API rate.
* Free trial period configurable.
* SuperAdmin can manually adjust tenant plan; billing provider integration (Stripe/Razorpay) to be added in Phase-4.

---

## 21. Development roadmap & priorities (practical)

* **Sprint 0** — repo, CI, trivial health endpoints, Supabase skeleton, OpenAPI spec.
* **Sprint 1** — Auth (OTP), tenant creation, users & roles, basic frontend login screens.
* **Sprint 2** — Project & unit CRUD, admin dashboard, frontend role shell.
* **Sprint 3** — CSV ingestion worker + import UI + lead list/assign flows.
* **Sprint 4** — Booking request/hold/approve flow + outbox notifications for lead assignment.
* **Sprint 5** — Payments (manual entry), receipts, invoice PDF generation.
* **Sprint 6** — Construction milestones, customer portal read access.
* Post-MVP: metrics, backups, subscription billing, optimisations.

---

## 22. Deliverables to pass to an AI builder (Cursor / Lovable) or dev team

Provide these exact artifacts (as inputs) to AI or developers:

1. `SystemSpec.md` (this file) — master product specification.
2. `ArchitectureNotes.md` — technical constraints & patterns (outbox, tenant middleware, worker).
3. `DatabaseSchema.sql` — canonical schema script (use indexing and constraints).
4. `openapi.yaml` — API contract for phase-1 endpoints.
5. CSV templates (lead_template.csv, unit_template.csv).
6. Example seed data for tenants / users / sample project.
7. Supabase project credentials (for dev) in vault.
8. Feature flags list (manager_can_create_units, sms_enabled, etc.).
9. Deployment pipeline instructions (Dockerfile, CI workflow stub).
10. Acceptance criteria per sprint (pass/fail tests and manual checks).

---

## 23. Quick operational checklists (for launch)

**Pre-launch:**

* Domain & DNS configured.
* DKIM/SPF/DMARC set for email.
* Supabase project production credentials set, backups scheduled.
* PgBouncer + Redis configured.
* Monitoring & Sentry ready.
* Test restore pass for backups.
* Legal: privacy policy + T&C + data processing addendum.

**Post-launch:**

* Monitor initial import jobs & queue depth.
* Validate booking & payment sample flows.
* Watch email delivery rates & bounce.
* Validate tenant isolation on sample tenants.

---

## 24. Appendices (useful references)

* CSV templates (lead_template.csv, unit_template.csv) — headers and sample rows.
* API examples (Auth / Leads / Units / Bookings).
* Role ↔ Permission mapping example table.
* DB ER diagram (generate from schema).

---

## Final notes

This specification is production-minded: it includes functional flows, security, scaling, backup, and operational practices. Give this file to devs or AI builders as the single source of truth for the product. For immediate Phase-1 execution, also hand over: `DatabaseSchema.sql`, `openapi.yaml`, Supabase dev project, and the CSV templates.


