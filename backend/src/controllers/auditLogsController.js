const { query } = require("../db");

async function listAuditLogs(req, res, next) {
  try {
    const { tenantId, tenant_id, action, search } = req.query || {};
    const effectiveTenantId = tenantId || tenant_id || null;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit, 10) || 20, 1);
    const offset = (page - 1) * limit;

    const values = [];
    let where = "1=1";

    if (effectiveTenantId) {
      const idx = values.length + 1;
      values.push(effectiveTenantId);
      where += ` AND l.tenant_id = $${idx}`;
    }

    if (action) {
      const idx = values.length + 1;
      values.push(String(action).toUpperCase());
      where += ` AND l.action = $${idx}`;
    }

    if (search) {
      const idx = values.length + 1;
      values.push(`%${search}%`);
      where +=
        ` AND (` +
        `COALESCE(actor.name, '') ILIKE $${idx} OR ` +
        `COALESCE(actor.email, '') ILIKE $${idx} OR ` +
        `COALESCE(target.name, '') ILIKE $${idx} OR ` +
        `COALESCE(target.email, '') ILIKE $${idx}` +
        `)`;
    }

    const countSql = `SELECT COUNT(*) AS count FROM audit_logs l LEFT JOIN users actor ON actor.id = l.performed_by LEFT JOIN users target ON target.id = l.target_user WHERE ${where}`;
    const countResult = await query(countSql, values);
    const total = parseInt(countResult.rows[0].count, 10) || 0;

    const dataValues = [...values, limit, offset];
    const selectSql =
      "SELECT " +
      "l.id, l.tenant_id, l.performed_by, l.target_user, l.action, l.changes, l.created_at, " +
      "actor.name AS actor_name, actor.email AS actor_email, " +
      "target.name AS target_name, target.email AS target_email, " +
      "t.name AS tenant_name " +
      "FROM audit_logs l " +
      "LEFT JOIN users actor ON actor.id = l.performed_by " +
      "LEFT JOIN users target ON target.id = l.target_user " +
      "LEFT JOIN tenants t ON t.id = l.tenant_id " +
      "WHERE " +
      where +
      " ORDER BY l.created_at DESC LIMIT $" +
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

module.exports = {
  listAuditLogs,
};
