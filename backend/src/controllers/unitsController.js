const { query } = require("../db");
const config = require("../config");

async function listUnits(req, res, next) {
  try {
    const { rows } = await query(
      "SELECT u.id, u.floor_id, u.tenant_id, u.unit_no, u.type, u.carpet_area, u.builtup_area, u.facing, u.price, u.status FROM units u WHERE u.tenant_id = $1 ORDER BY u.created_at DESC",
      [req.user.tenantId]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createUnit(req, res, next) {
  try {
    if (req.user.role === "MANAGER" && !config.featureFlags.managerCanCreateUnits) {
      return res
        .status(403)
        .json({ success: false, error: { code: "FORBIDDEN", message: "Managers cannot create units" } });
    }

    const {
      floor_id,
      project_id,
      unit_no,
      type,
      carpet_area,
      builtup_area,
      facing,
      price,
      status,
    } = req.body;
    if (!project_id || !unit_no || !price) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "project_id, unit_no, price are required" },
      });
    }

    const { rows: projectRows } = await query(
      "SELECT id FROM projects WHERE id = $1 AND tenant_id = $2",
      [project_id, req.user.tenantId]
    );
    if (projectRows.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "project_id must reference a project belonging to the same tenant",
        },
      });
    }

    const allowedStatuses = ["AVAILABLE", "HOLD", "BOOKED", "SOLD", "CANCELLED"];
    let normalizedStatus = status || null;
    if (normalizedStatus) {
      normalizedStatus = String(normalizedStatus).toUpperCase();
      if (!allowedStatuses.includes(normalizedStatus)) {
        return res
          .status(400)
          .json({ success: false, error: { code: "BAD_REQUEST", message: "Invalid unit status" } });
      }
    }

    const { rows } = await query(
      "INSERT INTO units (floor_id, tenant_id, unit_no, type, carpet_area, builtup_area, facing, price, status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9,'AVAILABLE')) RETURNING id, floor_id, tenant_id, unit_no, type, carpet_area, builtup_area, facing, price, status",
      [
        floor_id || null,
        req.user.tenantId,
        unit_no,
        type || null,
        carpet_area || null,
        builtup_area || null,
        facing || null,
        price,
        normalizedStatus,
      ]
    );

    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listUnits,
  createUnit,
};
