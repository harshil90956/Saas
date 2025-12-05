const { query } = require("../db");

async function listProjects(req, res, next) {
  try {
    const { rows } = await query(
      "SELECT id, tenant_id, name, type, location FROM projects WHERE tenant_id = $1 ORDER BY created_at DESC",
      [req.user.tenantId]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createProject(req, res, next) {
  try {
    const { name, type, location } = req.body;
    if (!name || !type) {
      return res
        .status(400)
        .json({ success: false, error: { code: "BAD_REQUEST", message: "name and type are required" } });
    }
    const normalizedType = String(type).toUpperCase();
    const allowedTypes = ["RESIDENTIAL", "COMMERCIAL", "INDUSTRIAL", "MIXED"];
    if (!allowedTypes.includes(normalizedType)) {
      return res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Invalid project type. Allowed values: RESIDENTIAL, COMMERCIAL, INDUSTRIAL, MIXED",
        },
      });
    }
    const { rows } = await query(
      "INSERT INTO projects (tenant_id, name, type, location) VALUES ($1,$2,$3,$4) RETURNING id, tenant_id, name, type, location",
      [req.user.tenantId, name, normalizedType, location || null]
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listProjects,
  createProject,
};
