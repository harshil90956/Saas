const { query } = require("../db");

async function logUserAudit({ tenantId = null, performedBy, targetUser, action, changes }) {
  try {
    await query(
      "INSERT INTO audit_logs (tenant_id, performed_by, target_user, action, changes) VALUES ($1,$2,$3,$4,$5::jsonb)",
      [tenantId, performedBy || null, targetUser || null, action, changes ? JSON.stringify(changes) : null]
    );
  } catch (err) {
    // Audit logging must never break main flow
    // eslint-disable-next-line no-console
    console.error("Failed to write audit log", err);
  }
}

module.exports = {
  logUserAudit,
};
