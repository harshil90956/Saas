-- ===========================================
-- DatabaseSchema.sql
-- Real Estate SaaS CRM (Supabase / PostgreSQL)
-- Multi-tenant structure, UUID PKs, indexes
-- Phase-1 Priority
-- ===========================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ===========================================
-- 1. Tenants (Builder Companies)
-- ===========================================
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    domain TEXT UNIQUE,
    subscription_plan TEXT DEFAULT 'Starter',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- 2. Users
-- ===========================================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    role TEXT NOT NULL CHECK(role IN ('SUPER_ADMIN','ADMIN','MANAGER','AGENT','CHANNEL_PARTNER','CUSTOMER')),
    manager_id UUID REFERENCES users(id),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(tenant_id, email)
);

-- Index for fast lookups
CREATE INDEX idx_users_tenant_role ON users(tenant_id, role);

-- ===========================================
-- 3. Projects
-- ===========================================
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('Residential','Commercial','Industrial','Mixed')),
    location TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- 4. Towers & Floors
-- ===========================================
CREATE TABLE towers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE floors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tower_id UUID NOT NULL REFERENCES towers(id) ON DELETE CASCADE,
    floor_number INT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- 5. Units
-- ===========================================
CREATE TABLE units (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    floor_id UUID NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    unit_no TEXT NOT NULL,
    type TEXT CHECK(type IN ('1BHK','2BHK','3BHK','Shop','Plot')),
    carpet_area NUMERIC,
    builtup_area NUMERIC,
    facing TEXT,
    price NUMERIC NOT NULL,
    status TEXT DEFAULT 'AVAILABLE' CHECK(status IN ('AVAILABLE','HOLD','BOOKED','SOLD','CANCELLED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_units_tenant_status ON units(tenant_id, status);

-- ===========================================
-- 6. Leads
-- ===========================================
CREATE TABLE leads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    source TEXT,
    budget NUMERIC,
    city TEXT,
    interested_project_id UUID REFERENCES projects(id),
    assigned_agent_id UUID REFERENCES users(id),
    status TEXT DEFAULT 'NEW' CHECK(status IN ('NEW','CONTACTED','FOLLOW_UP','SITE_VISIT','NEGOTIATION','BOOKED','LOST')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_leads_tenant_status_agent ON leads(tenant_id, status, assigned_agent_id);

-- ===========================================
-- 7. Lead Activities
-- ===========================================
CREATE TABLE lead_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    action TEXT NOT NULL, -- e.g., "CALL_NOTE", "FOLLOW_UP", "EMAIL_SENT"
    note TEXT,
    followup_time TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- 8. Import Jobs (CSV Processing)
-- ===========================================
CREATE TABLE import_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    file_name TEXT,
    module TEXT NOT NULL, -- 'LEADS' or 'UNITS'
    status TEXT DEFAULT 'PENDING' CHECK(status IN ('PENDING','PROCESSING','COMPLETED','FAILED')),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE import_job_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    import_job_id UUID NOT NULL REFERENCES import_jobs(id) ON DELETE CASCADE,
    row_number INT NOT NULL,
    status TEXT DEFAULT 'PENDING' CHECK(status IN ('PENDING','SUCCESS','FAILED')),
    error TEXT
);

-- ===========================================
-- 9. Bookings
-- ===========================================
CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    lead_id UUID NOT NULL REFERENCES leads(id),
    unit_id UUID NOT NULL REFERENCES units(id),
    agreement_value NUMERIC NOT NULL,
    token_amount NUMERIC,
    payment_plan JSONB,
    status TEXT DEFAULT 'PENDING' CHECK(status IN ('PENDING','CONFIRMED','CANCELLED')),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- 10. Payments (Phase-2)
-- ===========================================
CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    booking_id UUID NOT NULL REFERENCES bookings(id),
    amount NUMERIC NOT NULL,
    transaction_id TEXT UNIQUE,
    mode TEXT CHECK(mode IN ('ONLINE','OFFLINE','CASH','BANK_TRANSFER')),
    status TEXT DEFAULT 'PENDING' CHECK(status IN ('PENDING','COMPLETED','FAILED')),
    paid_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_payments_booking ON payments(booking_id);

-- ===========================================
-- 11. Construction Milestones
-- ===========================================
CREATE TABLE construction_milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id),
    name TEXT NOT NULL,
    order_no INT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE construction_updates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    milestone_id UUID NOT NULL REFERENCES construction_milestones(id),
    unit_id UUID REFERENCES units(id),
    percent_complete NUMERIC,
    notes TEXT,
    photo_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- 12. Channel Partners & Commissions
-- ===========================================
CREATE TABLE channel_partners (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE commissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    cp_id UUID REFERENCES channel_partners(id),
    booking_id UUID REFERENCES bookings(id),
    amount NUMERIC,
    status TEXT DEFAULT 'PENDING' CHECK(status IN ('PENDING','PAID')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- 13. Files / Media
-- ===========================================
CREATE TABLE files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    module TEXT, -- e.g., 'PROJECT', 'UNIT', 'CONSTRUCTION', 'DOCUMENT'
    module_id UUID,
    file_url TEXT NOT NULL,
    file_type TEXT CHECK(file_type IN ('PDF','JPG','PNG','DOCX','OTHER')),
    private BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- 14. Notifications
-- ===========================================
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    user_id UUID REFERENCES users(id),
    channel TEXT CHECK(channel IN ('EMAIL','SMS')) DEFAULT 'EMAIL',
    payload JSONB,
    status TEXT DEFAULT 'PENDING' CHECK(status IN ('PENDING','SENT','FAILED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    sent_at TIMESTAMP WITH TIME ZONE
);

-- ===========================================
-- 15. Audit Logs
-- ===========================================
-- Phase-3: user management audit logs
-- Note: tenant_id is nullable to allow global/super-admin operations
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id),
    performed_by UUID REFERENCES users(id),
    target_user UUID REFERENCES users(id),
    action TEXT NOT NULL, -- e.g. USER_CREATED, USER_UPDATED, USER_DELETED
    changes JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- 16. Sessions (Auth tracking)
-- ===========================================
CREATE TABLE sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    tenant_id UUID REFERENCES tenants(id),
    device_info TEXT,
    ip_address TEXT,
    refresh_token TEXT,
    last_active TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- Done: Phase-1 Database Schema
-- ===========================================

