const { query, getClient } = require("../db");

async function listTenants(req, res, next) {
  try {
    const { rows } = await query(
      "SELECT id, name, domain, subscription_plan, is_active, created_at, updated_at FROM tenants ORDER BY created_at DESC"
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createTenant(req, res, next) {
  try {
    const { name, domain } = req.body;
    if (!name) {
      return res
        .status(400)
        .json({ success: false, error: { code: "BAD_REQUEST", message: "Name is required" } });
    }
    const { rows } = await query(
      "INSERT INTO tenants (name, domain) VALUES ($1,$2) RETURNING id, name, domain, subscription_plan, is_active, created_at, updated_at",
      [name, domain || null]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function onboardTenant(req, res, next) {
  const client = await getClient();
  try {
    const { name, domain, admin } = req.body || {};

    if (!name) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "Tenant name is required" },
      });
    }

    if (!admin || !admin.name || !admin.email) {
      return res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Admin name and email are required",
        },
      });
    }

    await client.query("BEGIN");

    const tenantInsert = await client.query(
      "INSERT INTO tenants (name, domain) VALUES ($1,$2) RETURNING id, name, domain, subscription_plan, is_active, created_at, updated_at",
      [name, domain || null]
    );

    const tenant = tenantInsert.rows[0];

    const adminInsert = await client.query(
      "INSERT INTO users (tenant_id, name, email, phone, role) VALUES ($1,$2,$3,$4,$5) RETURNING id, tenant_id, name, email, phone, role, is_active, created_at, updated_at",
      [tenant.id, admin.name, admin.email, admin.phone || null, "ADMIN"]
    );

    const adminUser = adminInsert.rows[0];

    const payload = {
      type: "TENANT_ONBOARDING",
      tenant: {
        id: tenant.id,
        name: tenant.name,
        domain: tenant.domain,
      },
      admin: {
        id: adminUser.id,
        name: adminUser.name,
        email: adminUser.email,
      },
    };

    await client.query(
      "INSERT INTO notifications (tenant_id, user_id, channel, payload, status) VALUES ($1,$2,$3,$4::jsonb,$5)",
      [tenant.id, adminUser.id, "EMAIL", JSON.stringify(payload), "PENDING"]
    );

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      data: {
        tenant,
        adminUser,
      },
    });
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (_) {}
    next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  listTenants,
  createTenant,
  onboardTenant,
};
