# ArchitectureNotes.md

# Real Estate SaaS CRM – Technical Architecture Notes

> Version: v1.1
> Purpose: Technical blueprint for developers / AI builders to implement the full SaaS CRM based on SystemSpec.md

---

## 1. Architecture Overview

* **Platform Type:** Multi-tenant SaaS for real estate builders.
* **High-Level Components:**
  * **Frontend:** React (or Next.js) with Tailwind CSS
  * **Backend:** Node.js (Express or Nest) - **JavaScript only, no TypeScript**
  * **Database & Auth & Storage:** Supabase (PostgreSQL + Storage)
  * **Worker Queue:** Redis + BullMQ
  * **Caching:** Redis
  * **Email Provider:** Resend / SendGrid / Supabase SMTP

* **Key Features:**
  * Email OTP authentication
  * CSV-based lead import
  * Role-based access control (RBAC)
  * Multi-tenant isolation
  * File & image storage in Supabase
  * Background processing for notifications, CSV imports, and follow-ups

---

## 2. Modules & Technical Flow

### 2.1 Authentication & Sessions

* **Login:** Email OTP (6 digits, 5 min expiry)
* **JWT Tokens:**
  * Short-lived access token (15 min)
  * Refresh token via HttpOnly cookie
* **Session Tracking:** Store device info, IP, last active
* **Security:** Rate limiting, OTP attempt limits, session revocation

### 2.2 Multi-Tenant Strategy

* Single DB instance with tenant-aware tables (`tenant_id` column required)
* Middleware reads `tenant_id` from JWT; no client-supplied tenant_id
* Row-Level Security (RLS) enforced in Postgres or middleware
* Optional per-tenant schema for future scaling

### 2.3 Roles & Permissions (RBAC)

* Roles: SUPER_ADMIN, ADMIN, MANAGER, AGENT, CHANNEL_PARTNER, FINANCE, CONSTRUCTION, CUSTOMER
* Permission enumeration stored in DB/config
* Middleware: `checkRole()` + `checkPermission()` per route
* Frontend UI gating based on permissions

### 2.4 Lead Management

* CSV upload → validation → store leads → assign to agents
* Outbox notifications (email only) for lead assignment and follow-ups
* Deduplication via email/phone rules
* Worker handles batch processing (200 rows per batch)

### 2.5 Unit & Inventory Management

* Hierarchy: Project → Tower → Floor → Unit
* Status: AVAILABLE, HOLD, BOOKED, SOLD, CANCELLED
* Hold approval workflow: agent requests → manager approves → hold expiration
* Booking workflow: request → approve → token/payment → confirmation
* All state changes transactional

### 2.6 Booking & Finance (Phase-1 basic)

* Manual token/payment record
* Payment idempotency (transaction_id unique)
* Receipt PDF generation → store in Supabase → email to user

### 2.7 Construction Module (Phase-2/3)

* Milestones per project
* Photo upload to Supabase, percent_complete, notes
* Trigger finance demand generation if milestone-linked
* Notify customer via email

### 2.8 Channel Partner Module

* CP portal: add leads, view status, commission statements
* Commission auto-calculation on booking finalize
* Minimal access: cannot edit units/bookings

### 2.9 Notification System

* Email only; SMS architecture optional but disabled
* Outbox table for transactional consistency
* Retry policy with exponential backoff, dead-letter logging
* Centralized template store with placeholders

### 2.10 Files & Media Management

* Supabase Storage used
* Frontend image pre-processing (resize/compress) optional
* Backend validates file size/type
* Private files served via signed URLs
* File metadata table stores: module, module_id, file_url, type, privacy

---

## 3. API Design

* RESTful under `/api/v1/...` (OpenAPI spec recommended)
* Authentication: Bearer token header
* Tenant scoping enforced via middleware
* Pagination: page/limit or cursor-based
* Standard response wrapper:

```json
{ "success": true, "data": ..., "meta": {...} }
```

* Error response:

```json
{ "success": false, "error": { "code": "ERROR_CODE", "message": "Human readable" } }
```

---

## 4. Database & Indexing

* PostgreSQL (Supabase)
* UUID primary keys
* Indexes:
  * `(tenant_id, created_at)`
  * `(tenant_id, status)`
  * `(tenant_id, assigned_agent_id)`
* Unique constraints:
  * `(tenant_id, email)` in users
  * `transaction_id` in payments
* Partition large tables by tenant or time (optional for scale)

---

## 5. Background Workers

* Tasks: CSV imports, notifications, scheduled follow-ups, nightly jobs
* Redis + BullMQ for queue management
* Workers idempotent, distributed locks for single-run tasks

---

## 6. Caching & Performance

* Redis for dashboard aggregates, reference lists
* Read replicas for reporting queries
* Materialized views for expensive calculations (daily revenue, agent performance)

---

## 7. Observability & Monitoring

* Structured logs (JSON) with context
* Sentry for exceptions & performance traces
* Prometheus/Grafana for metrics
* Alerts: CPU, disk, queue length, missed backups

---

## 8. Backups & Recovery

* Daily full backups + WAL archiving
* Off-site encrypted backups
* Test restore regularly
* Soft delete + retention policies per tenant

---

## 9. Security & Compliance

* HTTPS enforced
* Secrets in vault
* Role-based access control in API & UI
* Audit logs for all critical financial & booking actions
* Data export/deletion endpoints (GDPR/PDPR ready)
* Least privilege approach

---

## 10. Deployment & Scaling

* Docker containers + CI/CD
* Frontend: Vercel/Netlify
* Backend: Render / DigitalOcean Apps / ECS / Cloud Run
* Supabase: DB + Storage
* Redis: managed provider
* PgBouncer for DB connection pooling
* Monitor storage, worker queue, email delivery
* Rate-limit spikes, chunk CSV imports, batch notifications

---

## 11. Development Roadmap (Phase-1 focus)

* Sprint 0: Repo, health endpoints, Supabase skeleton, OpenAPI spec
* Sprint 1: Auth (OTP), tenant creation, users & roles, login UI
* Sprint 2: Project/unit CRUD, admin dashboard, role shell UI
* Sprint 3: CSV ingestion worker + import UI + lead assignment
* Sprint 4: Booking request → approve → email notifications
* Sprint 5: Payments manual + receipt PDF generation
* Post-MVP: construction module, metrics, SaaS billing, optimizations

---

## 12. Deliverables to AI/Dev team

* `SystemSpec.md` — full functional spec
* `DatabaseSchema.sql` — canonical schema
* `openapi.yaml` — API contracts
* CSV templates — lead/unit
* Example seed data (tenants/users/projects)
* Supabase dev credentials
* Deployment pipeline instructions
* Feature flags list
* Acceptance criteria per sprint

---

This **ArchitectureNotes.md** is production-ready, focused on **JavaScript-only** backend, and provides the technical reference for developers or AI builders (Cursor / Lovable) to execute Phase-1 successfully.