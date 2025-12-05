const { query } = require("../db");
const { logUserAudit } = require("../lib/audit");

async function listSuperAdminUsers(req, res, next) {
  try {
    const { search, role, tenant_id, is_active } = req.query || {};
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 20, 1);
    const offset = (page - 1) * limit;

    const values = [];
    let where = "1=1";

    if (search) {
      const idx = values.length + 1;
      values.push(`%${search}%`);
      where += ` AND (u.name ILIKE $${idx} OR u.email ILIKE $${idx})`;
    }

    if (role) {
      const idx = values.length + 1;
      values.push(String(role).toUpperCase());
      where += ` AND u.role = $${idx}`;
    }

    if (tenant_id) {
      const idx = values.length + 1;
      values.push(tenant_id);
      where += ` AND u.tenant_id = $${idx}`;
    }

    if (typeof is_active === "string") {
      if (is_active === "true" || is_active === "false") {
        const idx = values.length + 1;
        values.push(is_active === "true");
        where += ` AND u.is_active = $${idx}`;
      }
    }

    const countSql = `SELECT COUNT(*) AS count FROM users u WHERE ${where}`;
    const countResult = await query(countSql, values);
    const total = parseInt(countResult.rows[0].count, 10) || 0;

    const dataValues = [...values, limit, offset];
    const selectSql =
      "SELECT u.id, u.tenant_id, u.name, u.email, u.phone, u.role, u.manager_id, u.is_active, u.created_at, u.updated_at, " +
      "t.name AS tenant_name " +
      "FROM users u LEFT JOIN tenants t ON u.tenant_id = t.id " +
      "WHERE " +
      where +
      " ORDER BY u.created_at DESC LIMIT $" +
      (values.length + 1) +
      " OFFSET $" +
      (values.length + 2);

    const { rows } = await query(selectSql, dataValues);

    return res.json({
      success: true,
      data: {
        rows,
        pagination: { page, limit, total },
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createSuperAdminUser(req, res, next) {
  try {
    const { name, email, phone, role, tenant_id, manager_id } = req.body || {};

    if (!name || !email || !role || !tenant_id) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "name, email, role, tenant_id required" },
      });
    }

    const normalizedRole = String(role).toUpperCase();
    const allowedRoles = ["ADMIN", "MANAGER", "AGENT"];
    if (!allowedRoles.includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_ROLE",
          message: "Invalid role. Allowed roles are ADMIN, MANAGER, AGENT",
        },
      });
    }

    // Tenant must exist
    const { rows: tenantRows } = await query("SELECT id FROM tenants WHERE id = $1", [tenant_id]);
    if (tenantRows.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "Invalid tenant_id" },
      });
    }

    // Global email uniqueness
    const { rows: existingEmail } = await query("SELECT id FROM users WHERE email = $1", [email]);
    if (existingEmail.length > 0) {
      return res.status(400).json({
        success: false,
        error: { code: "GLOBAL_DUPLICATE_EMAIL", message: "Email already exists" },
      });
    }

    let validatedManagerId = manager_id || null;
    if (normalizedRole === "AGENT" && manager_id) {
      const { rows: mgrRows } = await query(
        "SELECT id FROM users WHERE id = $1 AND tenant_id = $2 AND role = 'MANAGER' AND is_active = TRUE",
        [manager_id, tenant_id]
      );
      if (mgrRows.length === 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: "BAD_REQUEST",
            message: "manager_id must reference an active MANAGER within the same tenant",
          },
        });
      }
      validatedManagerId = manager_id;
    }

    const insertSql =
      "INSERT INTO users (tenant_id, name, email, phone, role, manager_id) VALUES ($1,$2,$3,$4,$5,$6) " +
      "RETURNING id, tenant_id, name, email, phone, role, manager_id, is_active, created_at, updated_at";
    const { rows } = await query(insertSql, [
      tenant_id,
      name,
      email,
      phone || null,
      normalizedRole,
      validatedManagerId,
    ]);

    const createdUser = rows[0];

    await logUserAudit({
      tenantId: tenant_id,
      performedBy: req.user.id,
      targetUser: createdUser.id,
      action: "USER_CREATED",
      changes: { after: createdUser },
    });

    return res.status(201).json({ success: true, data: createdUser });
  } catch (err) {
    next(err);
  }
}

async function updateSuperAdminUser(req, res, next) {
  try {
    const { id } = req.params;
    const { name, phone, role, manager_id, is_active, email, tenant_id } = req.body || {};

    const { rows: existingRows } = await query(
      "SELECT id, tenant_id, name, email, phone, role, manager_id, is_active, created_at, updated_at FROM users WHERE id = $1",
      [id]
    );

    if (existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "USER_NOT_FOUND", message: "User not found" },
      });
    }

    const existing = existingRows[0];
    const targetRole = String(existing.role || "").toUpperCase();
    const currentSuperAdminId = String(req.user.id);

    // Cannot move user across tenants
    if (tenant_id && String(tenant_id) !== String(existing.tenant_id)) {
      return res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "tenant_id cannot be changed",
        },
      });
    }

    // SUPER_ADMIN guard
    if (targetRole === "SUPER_ADMIN") {
      if (String(existing.id) !== currentSuperAdminId) {
        // Cannot downgrade another SUPER_ADMIN
        if (role && String(role).toUpperCase() !== "SUPER_ADMIN") {
          return res.status(403).json({
            success: false,
            error: {
              code: "INVALID_ROLE_TRANSITION",
              message: "You cannot change role of another SUPER_ADMIN",
            },
          });
        }
      } else {
        // Cannot remove own SUPER_ADMIN role
        if (role && String(role).toUpperCase() !== "SUPER_ADMIN") {
          return res.status(403).json({
            success: false,
            error: {
              code: "INVALID_ROLE_TRANSITION",
              message: "You cannot remove your own SUPER_ADMIN role",
            },
          });
        }
      }
    }

    const updates = {};
    if (typeof name === "string") updates.name = name;
    if (typeof phone === "string") updates.phone = phone;
    if (typeof is_active === "boolean") updates.is_active = is_active;

    if (role) {
      const normalizedRole = String(role).toUpperCase();
      const allowedRoles = ["SUPER_ADMIN", "ADMIN", "MANAGER", "AGENT"];
      if (!allowedRoles.includes(normalizedRole)) {
        return res.status(400).json({
          success: false,
          error: { code: "INVALID_ROLE", message: "Invalid role for user" },
        });
      }
      updates.role = normalizedRole;
    }

    if (email && email !== existing.email) {
      // Global uniqueness on email change
      const { rows: existingEmail } = await query("SELECT id FROM users WHERE email = $1 AND id <> $2", [
        email,
        id,
      ]);
      if (existingEmail.length > 0) {
        return res.status(400).json({
          success: false,
          error: { code: "GLOBAL_DUPLICATE_EMAIL", message: "Email already exists" },
        });
      }
      updates.email = email;
    }

    let validatedManagerId = manager_id;
    if (typeof manager_id !== "undefined") {
      if (manager_id === null || manager_id === "") {
        validatedManagerId = null;
      } else {
        const { rows: mgrRows } = await query(
          "SELECT id FROM users WHERE id = $1 AND tenant_id = $2 AND role = 'MANAGER' AND is_active = TRUE",
          [manager_id, existing.tenant_id]
        );
        if (mgrRows.length === 0) {
          return res.status(400).json({
            success: false,
            error: {
              code: "BAD_REQUEST",
              message: "manager_id must reference an active MANAGER within the same tenant",
            },
          });
        }
      }
      updates.manager_id = validatedManagerId;
    }

    const fields = [];
    const values = [];
    let idx = 1;
    Object.keys(updates).forEach((key) => {
      fields.push(`${key} = $${idx}`);
      values.push(updates[key]);
      idx += 1;
    });

    if (fields.length === 0) {
      return res.json({ success: true, data: existing });
    }

    values.push(id);

    const updateSql =
      "UPDATE users SET " +
      fields.join(", ") +
      ", updated_at = NOW() WHERE id = $" +
      idx +
      " RETURNING id, tenant_id, name, email, phone, role, manager_id, is_active, created_at, updated_at";

    const { rows: updatedRows } = await query(updateSql, values);
    const updated = updatedRows[0];

    const changes = {};
    ["name", "email", "phone", "role", "manager_id", "is_active"].forEach((key) => {
      if (existing[key] !== updated[key]) {
        changes[key] = { before: existing[key], after: updated[key] };
      }
    });

    await logUserAudit({
      tenantId: updated.tenant_id,
      performedBy: req.user.id,
      targetUser: updated.id,
      action: "USER_UPDATED",
      changes,
    });

    return res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

async function deleteSuperAdminUser(req, res, next) {
  try {
    const { id } = req.params;

    const { rows: existingRows } = await query(
      "SELECT id, tenant_id, name, email, phone, role, manager_id, is_active, created_at, updated_at FROM users WHERE id = $1",
      [id]
    );

    if (existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "USER_NOT_FOUND", message: "User not found" },
      });
    }

    const existing = existingRows[0];
    const targetRole = String(existing.role || "").toUpperCase();

    if (targetRole === "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        error: {
          code: "CANNOT_DELETE_ADMIN",
          message: "SUPER_ADMIN users cannot be deleted",
        },
      });
    }

    const { rows: updatedRows } = await query(
      "UPDATE users SET is_active = FALSE, updated_at = NOW() WHERE id = $1 RETURNING id, tenant_id, name, email, phone, role, manager_id, is_active, created_at, updated_at",
      [id]
    );

    const updated = updatedRows[0];

    await logUserAudit({
      tenantId: updated.tenant_id,
      performedBy: req.user.id,
      targetUser: updated.id,
      action: "USER_DELETED",
      changes: {
        is_active: { before: existing.is_active, after: updated.is_active },
      },
    });

    return res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listSuperAdminUsers,
  createSuperAdminUser,
  updateSuperAdminUser,
  deleteSuperAdminUser,
};
