const { query } = require("../db");
const { logUserAudit } = require("../lib/audit");

async function listUsers(req, res, next) {
  try {
    const { search, role, is_active } = req.query || {};
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 20, 1);
    const offset = (page - 1) * limit;

    const values = [req.user.tenantId];
    let where = "tenant_id = $1";

    if (search) {
      const idx = values.length + 1;
      values.push(`%${search}%`);
      where += ` AND (name ILIKE $${idx} OR email ILIKE $${idx} OR phone ILIKE $${idx})`;
    }

    if (role) {
      const idx = values.length + 1;
      values.push(String(role).toUpperCase());
      where += ` AND role = $${idx}`;
    }

    if (typeof is_active === "string") {
      if (is_active === "true" || is_active === "false") {
        const idx = values.length + 1;
        values.push(is_active === "true");
        where += ` AND is_active = $${idx}`;
      }
    }

    const countResult = await query(`SELECT COUNT(*) AS count FROM users WHERE ${where}`, values);
    const total = parseInt(countResult.rows[0].count, 10) || 0;

    const dataValues = [...values, limit, offset];
    const selectSql =
      "SELECT id, tenant_id, name, email, phone, role, manager_id, is_active, created_at, updated_at FROM users WHERE " +
      where +
      " ORDER BY created_at DESC LIMIT $" +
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

async function createUser(req, res, next) {
  try {
    const { name, email, phone, role, manager_id } = req.body;
    if (!name || !email || !role) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "name, email, role required" },
      });
    }

    const normalizedRole = String(role).toUpperCase();
    const allowedRoles = ["ADMIN", "MANAGER", "AGENT"];
    if (!allowedRoles.includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Invalid role. Allowed roles are ADMIN, MANAGER, AGENT",
        },
      });
    }

    if (normalizedRole === "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "SUPER_ADMIN user creation is not allowed here",
        },
      });
    }

    const currentRole = String(req.user.role || "").toUpperCase();
    if (currentRole === "ADMIN") {
      // ADMIN can create ADMIN, MANAGER, AGENT (already enforced by allowedRoles)
    } else if (currentRole === "MANAGER") {
      // MANAGER can create only AGENT
      if (normalizedRole !== "AGENT") {
        return res.status(403).json({
          success: false,
          error: {
            code: "ROLE_CANNOT_MANAGE_TARGET",
            message: "MANAGER can only create AGENT users",
          },
        });
      }
    } else {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "You are not allowed to create users" },
      });
    }

    let validatedManagerId = manager_id || null;
    if (normalizedRole === "AGENT" && manager_id) {
      const { rows: mgrRows } = await query(
        "SELECT id FROM users WHERE id = $1 AND tenant_id = $2 AND role = 'MANAGER' AND is_active = TRUE",
        [manager_id, req.user.tenantId]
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
      req.user.tenantId,
      name,
      email,
      phone || null,
      normalizedRole,
      validatedManagerId,
    ]);

    const createdUser = rows[0];

    await logUserAudit({
      tenantId: req.user.tenantId,
      performedBy: req.user.id,
      targetUser: createdUser.id,
      action: "USER_CREATED",
      changes: { after: createdUser },
    });

    return res.status(201).json({ success: true, data: createdUser });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(400).json({
        success: false,
        error: {
          code: "DUPLICATE_EMAIL",
          message: "Email already exists in tenant",
        },
      });
    }
    next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const { id } = req.params;
    const { name, phone, role, manager_id, is_active, email } = req.body || {};

    const currentRole = String(req.user.role || "").toUpperCase();
    if (!["ADMIN", "MANAGER"].includes(currentRole)) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "You are not allowed to update users" },
      });
    }

    const { rows: existingRows } = await query(
      "SELECT id, tenant_id, name, email, phone, role, manager_id, is_active, created_at, updated_at FROM users WHERE id = $1 AND tenant_id = $2",
      [id, req.user.tenantId]
    );

    if (existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "USER_NOT_FOUND", message: "User not found for tenant" },
      });
    }

    const existing = existingRows[0];
    const targetRole = String(existing.role || "").toUpperCase();

    // Email cannot be changed once created
    if (email && email !== existing.email) {
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_ROLE_TRANSITION",
          message: "Email cannot be changed once created",
        },
      });
    }

    // RBAC rules
    if (currentRole === "ADMIN") {
      if (targetRole === "ADMIN") {
        // Cannot remove own ADMIN role or downgrade another ADMIN
        if (role && String(role).toUpperCase() !== "ADMIN") {
          const isSelf = String(existing.id) === String(req.user.id);
          return res.status(403).json({
            success: false,
            error: {
              code: isSelf ? "CANNOT_DELETE_ADMIN" : "ROLE_CANNOT_MANAGE_TARGET",
              message: isSelf
                ? "You cannot remove your own ADMIN role"
                : "You cannot change role of another ADMIN user",
            },
          });
        }
      }
    } else if (currentRole === "MANAGER") {
      // MANAGER can update only AGENT
      if (targetRole !== "AGENT") {
        return res.status(403).json({
          success: false,
          error: {
            code: "ROLE_CANNOT_MANAGE_TARGET",
            message: "MANAGER can update only AGENT users",
          },
        });
      }
    }

    const updates = {};
    if (typeof name === "string") updates.name = name;
    if (typeof phone === "string") updates.phone = phone;
    if (typeof is_active === "boolean") updates.is_active = is_active;

    if (role) {
      const normalizedRole = String(role).toUpperCase();
      const allowedRoles = ["ADMIN", "MANAGER", "AGENT"];
      if (!allowedRoles.includes(normalizedRole)) {
        return res.status(400).json({
          success: false,
          error: { code: "INVALID_ROLE", message: "Invalid role for user" },
        });
      }
      if (currentRole === "MANAGER" && normalizedRole !== "AGENT") {
        return res.status(403).json({
          success: false,
          error: {
            code: "INVALID_ROLE_TRANSITION",
            message: "MANAGER can only assign AGENT role",
          },
        });
      }
      updates.role = normalizedRole;
    }

    let validatedManagerId = manager_id;
    if (typeof manager_id !== "undefined") {
      if (manager_id === null || manager_id === "") {
        validatedManagerId = null;
      } else {
        const { rows: mgrRows } = await query(
          "SELECT id FROM users WHERE id = $1 AND tenant_id = $2 AND role = 'MANAGER' AND is_active = TRUE",
          [manager_id, req.user.tenantId]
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

    values.push(id, req.user.tenantId);

    const updateSql =
      "UPDATE users SET " +
      fields.join(", ") +
      ", updated_at = NOW() WHERE id = $" +
      idx +
      " AND tenant_id = $" +
      (idx + 1) +
      " RETURNING id, tenant_id, name, email, phone, role, manager_id, is_active, created_at, updated_at";

    const { rows: updatedRows } = await query(updateSql, values);
    const updated = updatedRows[0];

    const changes = {};
    ["name", "phone", "role", "manager_id", "is_active"].forEach((key) => {
      if (existing[key] !== updated[key]) {
        changes[key] = { before: existing[key], after: updated[key] };
      }
    });

    await logUserAudit({
      tenantId: req.user.tenantId,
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

async function deleteUser(req, res, next) {
  try {
    const { id } = req.params;
    const currentRole = String(req.user.role || "").toUpperCase();

    if (!["ADMIN", "MANAGER"].includes(currentRole)) {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "You are not allowed to delete users" },
      });
    }

    const { rows: existingRows } = await query(
      "SELECT id, tenant_id, name, email, phone, role, manager_id, is_active, created_at, updated_at FROM users WHERE id = $1 AND tenant_id = $2",
      [id, req.user.tenantId]
    );

    if (existingRows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "USER_NOT_FOUND", message: "User not found for tenant" },
      });
    }

    const existing = existingRows[0];
    const targetRole = String(existing.role || "").toUpperCase();

    if (targetRole === "ADMIN") {
      return res.status(403).json({
        success: false,
        error: {
          code: "CANNOT_DELETE_ADMIN",
          message: "ADMIN users cannot be deleted from tenant module",
        },
      });
    }

    if (String(existing.id) === String(req.user.id)) {
      return res.status(403).json({
        success: false,
        error: {
          code: "CANNOT_DELETE_ADMIN",
          message: "You cannot delete your own user from this module",
        },
      });
    }

    if (currentRole === "MANAGER" && targetRole !== "AGENT") {
      return res.status(403).json({
        success: false,
        error: {
          code: "ROLE_CANNOT_MANAGE_TARGET",
          message: "MANAGER can delete only AGENT users",
        },
      });
    }

    const { rows: updatedRows } = await query(
      "UPDATE users SET is_active = FALSE, updated_at = NOW() WHERE id = $1 AND tenant_id = $2 RETURNING id, tenant_id, name, email, phone, role, manager_id, is_active, created_at, updated_at",
      [id, req.user.tenantId]
    );

    const updated = updatedRows[0];

    await logUserAudit({
      tenantId: req.user.tenantId,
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
  listUsers,
  createUser,
  updateUser,
  deleteUser,
};
