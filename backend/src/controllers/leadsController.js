const fs = require("fs");
const path = require("path");
const csv = require("fast-csv");
const { query } = require("../db");

async function listLeads(req, res, next) {
  try {
    const { search, status, agentId, projectId } = req.query || {};
    const tenantId = req.user.tenantId;

    const values = [tenantId];
    let where = "tenant_id = $1";

    if (search && String(search).trim()) {
      const term = `%${String(search).trim()}%`;
      const idx = values.length + 1;
      values.push(term);
      where += ` AND (name ILIKE $${idx} OR email ILIKE $${idx} OR phone ILIKE $${idx} OR city ILIKE $${idx}
        OR EXISTS (
          SELECT 1 FROM lead_tag_map m
          JOIN lead_tags t ON t.id = m.tag_id
          WHERE m.lead_id = leads.id AND m.tenant_id = leads.tenant_id AND t.name ILIKE $${idx}
        ))`;
    }

    if (status && String(status).toUpperCase() !== "ALL") {
      const idx = values.length + 1;
      values.push(String(status).toUpperCase());
      where += ` AND status = $${idx}`;
    }

    if (agentId) {
      const idx = values.length + 1;
      values.push(agentId);
      where += ` AND assigned_agent_id = $${idx}`;
    }

    if (projectId) {
      const idx = values.length + 1;
      values.push(projectId);
      where += ` AND interested_project_id = $${idx}`;
    }

    const sql =
      "SELECT id, tenant_id, name, phone, email, source, budget, city, interested_project_id, assigned_agent_id, status " +
      "FROM leads WHERE " +
      where +
      " ORDER BY created_at DESC";

    const { rows } = await query(sql, values);
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function bulkUnassignAgent(req, res, next) {
  try {
    const { role, tenantId } = req.user;
    const { leadIds } = req.body || {};

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "leadIds array is required" },
      });
    }

    if (role !== "ADMIN" && role !== "MANAGER") {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bulk unassign not allowed" },
      });
    }

    const { rowCount } = await query(
      `UPDATE leads
       SET assigned_agent_id = NULL, updated_at = NOW()
       WHERE tenant_id = $1 AND id = ANY($2::uuid[])`,
      [tenantId, leadIds],
    );

    return res.json({ success: true, updated: rowCount });
  } catch (err) {
    next(err);
  }
}

async function bulkDeleteLeads(req, res, next) {
  try {
    const { role, tenantId } = req.user;
    const { leadIds } = req.body || {};

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "leadIds array is required" },
      });
    }

    if (role !== "ADMIN" && role !== "MANAGER") {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bulk delete not allowed" },
      });
    }

    const { rowCount } = await query(
      `DELETE FROM leads
       WHERE tenant_id = $1 AND id = ANY($2::uuid[])`,
      [tenantId, leadIds],
    );

    return res.json({ success: true, deleted: rowCount });
  } catch (err) {
    next(err);
  }
}

async function bulkAssignAgent(req, res, next) {
  try {
    const { role, tenantId } = req.user;
    const { leadIds, agentId } = req.body || {};

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "leadIds array is required" },
      });
    }

    if (!agentId) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "agentId is required" },
      });
    }

    if (role !== "ADMIN" && role !== "MANAGER") {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bulk assign not allowed" },
      });
    }

    const { rows: agentRows } = await query(
      "SELECT id FROM users WHERE id = $1 AND tenant_id = $2 AND role = 'AGENT' AND is_active = TRUE",
      [agentId, tenantId],
    );

    if (agentRows.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "agentId must reference an active AGENT within the same tenant",
        },
      });
    }

    const { rowCount } = await query(
      `UPDATE leads
       SET assigned_agent_id = $1, updated_at = NOW()
       WHERE tenant_id = $2 AND id = ANY($3::uuid[])`,
      [agentId, tenantId, leadIds],
    );

    return res.json({ success: true, updated: rowCount });
  } catch (err) {
    next(err);
  }
}

async function bulkUpdateLeadStatus(req, res, next) {
  try {
    const { role, tenantId } = req.user;
    const { leadIds, status } = req.body || {};

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "leadIds array is required" },
      });
    }

    if (!status) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "status is required" },
      });
    }

    // Only ADMIN and MANAGER should be able to hit this (route also guards)
    if (role !== "ADMIN" && role !== "MANAGER") {
      return res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN", message: "Bulk status update not allowed" },
      });
    }

    const allowedStatuses = [
      "NEW",
      "CONTACTED",
      "FOLLOW_UP",
      "SITE_VISIT",
      "NEGOTIATION",
      "BOOKED",
      "LOST",
    ];

    const normalizedStatus = String(status).toUpperCase();
    if (!allowedStatuses.includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "Invalid lead status" },
      });
    }

    const { rowCount } = await query(
      `UPDATE leads
       SET status = $1, updated_at = NOW()
       WHERE tenant_id = $2 AND id = ANY($3::uuid[])`,
      [normalizedStatus, tenantId, leadIds],
    );

    return res.json({
      success: true,
      updated: rowCount,
    });
  } catch (err) {
    next(err);
  }
}

async function getLeadNotes(req, res, next) {
  try {
    const { id } = req.params; // lead id
    const { tenantId, id: userId, role } = req.user;

    const hasAccess = await ensureLeadAccess(req, id);
    if (!hasAccess) {
      return res.status(404).json({
        success: false,
        error: { code: "LEAD_NOT_FOUND", message: "Lead not found for tenant" },
      });
    }

    // Notes visibility rules:
    // - PUBLIC notes: visible to ADMIN, MANAGER, AGENT
    // - PRIVATE notes: visible only to creator (user_id)

    const { rows } = await query(
      `SELECT id, lead_id, user_id, visibility, note, created_at
       FROM lead_notes
       WHERE lead_id = $1
         AND tenant_id = $2
         AND (
           visibility = 'PUBLIC'
           OR (visibility = 'PRIVATE' AND user_id = $3)
         )
       ORDER BY created_at DESC`,
      [id, tenantId, userId],
    );

    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function addLeadNote(req, res, next) {
  try {
    const { id } = req.params; // lead id
    const { tenantId, id: userId, role } = req.user;
    const { note, visibility } = req.body || {};

    if (!note || !String(note).trim()) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "note is required" },
      });
    }

    const hasAccess = await ensureLeadAccess(req, id);
    if (!hasAccess) {
      return res.status(404).json({
        success: false,
        error: { code: "LEAD_NOT_FOUND", message: "Lead not found for tenant" },
      });
    }

    const normalizedVisibility = String(visibility || "PRIVATE").toUpperCase();
    const allowedVisibilities = ["PUBLIC", "PRIVATE"];
    if (!allowedVisibilities.includes(normalizedVisibility)) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "visibility must be PUBLIC or PRIVATE" },
      });
    }

    // RBAC: AGENT can only create PRIVATE notes
    if (role === "AGENT" && normalizedVisibility !== "PRIVATE") {
      return res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "Agents can only create PRIVATE notes",
        },
      });
    }

    const trimmedNote = String(note).trim();

    const { rows } = await query(
      `INSERT INTO lead_notes (tenant_id, lead_id, user_id, visibility, note)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING id, tenant_id, lead_id, user_id, visibility, note, created_at`,
      [tenantId, id, userId, normalizedVisibility, trimmedNote],
    );

    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

// Helper: ensure current user is allowed to manage a specific lead (for tags/notes/etc.)
async function ensureLeadAccess(req, leadId) {
  const { role, tenantId, id: userId } = req.user;

  if (role === "AGENT") {
    // Agent: only leads assigned to them
    const { rows } = await query(
      "SELECT id FROM leads WHERE id = $1 AND tenant_id = $2 AND assigned_agent_id = $3",
      [leadId, tenantId, userId],
    );
    return rows.length > 0;
  }

  // Admin/Manager: any tenant lead
  const { rows } = await query(
    "SELECT id FROM leads WHERE id = $1 AND tenant_id = $2",
    [leadId, tenantId],
  );
  return rows.length > 0;
}

async function getLeadTags(req, res, next) {
  try {
    const { id } = req.params;
    const tenantId = req.user.tenantId;

    const hasAccess = await ensureLeadAccess(req, id);
    if (!hasAccess) {
      return res.status(404).json({
        success: false,
        error: { code: "LEAD_NOT_FOUND", message: "Lead not found for tenant" },
      });
    }

    const { rows } = await query(
      `SELECT t.id, t.name, t.created_at
       FROM lead_tag_map m
       JOIN lead_tags t ON t.id = m.tag_id
       WHERE m.lead_id = $1 AND m.tenant_id = $2
       ORDER BY t.name ASC`,
      [id, tenantId],
    );

    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function addLeadTag(req, res, next) {
  try {
    const { id } = req.params; // lead id
    const tenantId = req.user.tenantId;
    const { name } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "tag name is required" },
      });
    }

    const hasAccess = await ensureLeadAccess(req, id);
    if (!hasAccess) {
      return res.status(404).json({
        success: false,
        error: { code: "LEAD_NOT_FOUND", message: "Lead not found for tenant" },
      });
    }

    const trimmedName = String(name).trim();

    // Find or create tag for this tenant
    const { rows: existingTags } = await query(
      "SELECT id FROM lead_tags WHERE tenant_id = $1 AND name = $2",
      [tenantId, trimmedName],
    );

    let tagId;
    if (existingTags.length > 0) {
      tagId = existingTags[0].id;
    } else {
      const { rows: created } = await query(
        "INSERT INTO lead_tags (tenant_id, name) VALUES ($1,$2) RETURNING id",
        [tenantId, trimmedName],
      );
      tagId = created[0].id;
    }

    // Map tag to lead (ignore duplicate via UNIQUE constraint)
    try {
      await query(
        "INSERT INTO lead_tag_map (tenant_id, lead_id, tag_id) VALUES ($1,$2,$3)",
        [tenantId, id, tagId],
      );
    } catch (e) {
      // If unique violation, we simply ignore – tag already attached
      if (e.code !== "23505") {
        throw e;
      }
    }

    const { rows } = await query(
      "SELECT id, name, created_at FROM lead_tags WHERE id = $1",
      [tagId],
    );

    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function removeLeadTag(req, res, next) {
  try {
    const { id, tagId } = req.params; // lead id, tag id
    const tenantId = req.user.tenantId;

    const hasAccess = await ensureLeadAccess(req, id);
    if (!hasAccess) {
      return res.status(404).json({
        success: false,
        error: { code: "LEAD_NOT_FOUND", message: "Lead not found for tenant" },
      });
    }

    await query(
      "DELETE FROM lead_tag_map WHERE tenant_id = $1 AND lead_id = $2 AND tag_id = $3",
      [tenantId, id, tagId],
    );

    return res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

async function importLeadsCsv(req, res, next) {
  try {
    const file = req.file;
    const mode = (req.body.mode || req.query.mode || "CONTINUE").toUpperCase();
    const autoAssignFlag = String(req.body.autoAssign || req.query.autoAssign || "false").toLowerCase() === "true";

    if (!file) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "CSV file is required" },
      });
    }

    const allowedStatuses = [
      "NEW",
      "CONTACTED",
      "FOLLOW_UP",
      "SITE_VISIT",
      "NEGOTIATION",
      "BOOKED",
      "LOST",
    ];

    const tenantId = req.user.tenantId;

    const rows = [];
    let rowNumber = 1; // header considered row 1 for error reporting

    await new Promise((resolve, reject) => {
      fs.createReadStream(file.path)
        .pipe(
          csv.parse({
            headers: true,
            ignoreEmpty: true,
            trim: true,
          }),
        )
        .on("error", reject)
        .on("data", (row) => {
          rowNumber += 1;
          rows.push({ __row: rowNumber, ...row });
        })
        .on("end", () => resolve());
    });

    let inserted = 0;
    const errors = [];
    const insertedLeads = [];

    let availableAgents = [];
    let nextAgentIndex = 0;

    if (autoAssignFlag) {
      const { rows: agentRows } = await query(
        "SELECT id FROM users WHERE tenant_id = $1 AND role = 'AGENT' AND is_active = TRUE ORDER BY created_at ASC",
        [tenantId],
      );
      availableAgents = agentRows || [];
      nextAgentIndex = 0;
    }

    // Helper to resolve project_id by name
    async function resolveProjectIdByName(name) {
      if (!name) return null;
      const { rows: projectRows } = await query(
        "SELECT id FROM projects WHERE tenant_id = $1 AND name = $2",
        [tenantId, name.trim()],
      );
      return projectRows[0]?.id || null;
    }

    // Helper to resolve agent id by email (optional CSV column)
    async function resolveAgentIdByEmail(email) {
      if (!email) return null;
      const { rows: agentRows } = await query(
        "SELECT id FROM users WHERE tenant_id = $1 AND email = $2 AND role = 'AGENT' AND is_active = TRUE",
        [tenantId, email.trim()],
      );
      return agentRows[0]?.id || null;
    }

    for (const row of rows) {
      const {
        __row,
        name,
        phone,
        email,
        source,
        budget,
        city,
        interested_project,
        assigned_agent_email,
        status,
      } = row;

      const errorMessages = [];

      const trimmedName = (name || "").trim();
      const trimmedPhone = (phone || "").trim();
      const trimmedEmail = (email || "").trim();
      const trimmedStatus = (status || "NEW").trim().toUpperCase();

      if (!trimmedName) {
        errorMessages.push("name is required");
      }

      if (!trimmedPhone) {
        errorMessages.push("phone is required");
      } else if (!/^\d{10}$/.test(trimmedPhone)) {
        errorMessages.push("phone must be 10 digits");
      }

      if (trimmedEmail) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(trimmedEmail)) {
          errorMessages.push("email is invalid");
        }
      }

      if (trimmedStatus && !allowedStatuses.includes(trimmedStatus)) {
        errorMessages.push("invalid status");
      }

      let projectId = null;
      if (interested_project) {
        // eslint-disable-next-line no-await-in-loop
        projectId = await resolveProjectIdByName(interested_project);
        if (!projectId) {
          errorMessages.push("interested project not found in tenant");
        }
      }

      let agentId = null;
      // Optional assigned_agent_email column: if invalid, silently ignore and keep unassigned
      if (assigned_agent_email) {
        // eslint-disable-next-line no-await-in-loop
        const resolved = await resolveAgentIdByEmail(assigned_agent_email);
        if (resolved) {
          agentId = resolved;
        }
      } else if (autoAssignFlag && availableAgents.length > 0) {
        const chosen = availableAgents[nextAgentIndex % availableAgents.length];
        nextAgentIndex += 1;
        agentId = chosen.id;
      }

      const numericBudget = budget ? Number(budget) : null;
      if (budget && Number.isNaN(numericBudget)) {
        errorMessages.push("budget must be a number");
      }

      if (errorMessages.length > 0) {
        const errorMsg = errorMessages.join("; ");
        errors.push({
          row: __row,
          name: trimmedName,
          phone: trimmedPhone,
          error: errorMsg,
          raw: row,
        });

        if (mode === "STOP_ON_ERROR") {
          break;
        }
        // CONTINUE mode: skip insert for this row
        // eslint-disable-next-line no-continue
        continue;
      }

      // Insert lead and capture basic info for response
      // eslint-disable-next-line no-await-in-loop
      const { rows: insertedRows } = await query(
        "INSERT INTO leads (tenant_id, name, phone, email, source, budget, city, interested_project_id, assigned_agent_id, status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, name, phone, email, assigned_agent_id, status",
        [
          tenantId,
          trimmedName,
          trimmedPhone,
          trimmedEmail || null,
          source || null,
          numericBudget,
          city || null,
          projectId,
          agentId,
          trimmedStatus || "NEW",
        ],
      );

      if (insertedRows[0]) {
        insertedLeads.push(insertedRows[0]);
      }

      inserted += 1;
    }

    let errorCsvUrl = null;

    if (errors.length > 0) {
      // For CSV file + persistent logging, ignore pure duplicate-lead errors
      const nonDuplicateErrors = errors.filter(
        (e) => !String(e.error || "").toLowerCase().includes("duplicate lead"),
      );

      if (nonDuplicateErrors.length > 0) {
      const errorDir = path.join(__dirname, "..", "..", "uploads", "csv-errors");
      if (!fs.existsSync(errorDir)) {
        fs.mkdirSync(errorDir, { recursive: true });
      }

      const errorFileName = `lead-import-errors-${Date.now()}.csv`;
      const errorFilePath = path.join(errorDir, errorFileName);

      await new Promise((resolve, reject) => {
        const ws = fs.createWriteStream(errorFilePath);
        const csvStream = csv.format({ headers: ["row", "name", "phone", "error"] });
        csvStream.pipe(ws).on("finish", resolve).on("error", reject);
        nonDuplicateErrors.forEach((e) => {
          csvStream.write({ row: e.row, name: e.name, phone: e.phone, error: e.error });
        });
        csvStream.end();
      });

      // Log to csv_import_errors table only for non-duplicate errors
      // eslint-disable-next-line no-restricted-syntax
      for (const e of nonDuplicateErrors) {
        // eslint-disable-next-line no-await-in-loop
        await query(
          "INSERT INTO csv_import_errors (tenant_id, file_name, row_num, row_data, error_message) VALUES ($1,$2,$3,$4::jsonb,$5)",
          [
            tenantId,
            file.originalname,
            e.row,
            JSON.stringify(e.raw || {}),
            e.error,
          ],
        );
      }

      errorCsvUrl = `/uploads/csv-errors/${errorFileName}`;
      }
    }

    const errorSamples = errors.slice(0, 5).map((e) => ({
      row: e.row,
      name: e.name,
      phone: e.phone,
      error: e.error,
    }));

    return res.json({
      success: true,
      inserted,
      failed: errors.length,
      errorCsvUrl,
      errorSamples,
      insertedLeads,
    });
  } catch (err) {
    next(err);
  }
}

async function getLeadById(req, res, next) {
  try {
    const { id } = req.params;
    const { role, tenantId, id: userId } = req.user;

    let rowsResult;

    if (role === "AGENT") {
      // Agents can only see leads assigned to them within the same tenant
      rowsResult = await query(
        "SELECT id, tenant_id, name, phone, email, source, budget, city, interested_project_id, assigned_agent_id, status FROM leads WHERE id = $1 AND tenant_id = $2 AND assigned_agent_id = $3",
        [id, tenantId, userId]
      );
    } else {
      // Admin/Manager can see any lead in their tenant
      rowsResult = await query(
        "SELECT id, tenant_id, name, phone, email, source, budget, city, interested_project_id, assigned_agent_id, status FROM leads WHERE id = $1 AND tenant_id = $2",
        [id, tenantId]
      );
    }

    const { rows } = rowsResult;

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "LEAD_NOT_FOUND", message: "Lead not found for tenant" },
      });
    }

    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function listMyLeads(req, res, next) {
  try {
    const { rows } = await query(
      "SELECT id, tenant_id, name, phone, email, source, budget, city, interested_project_id, assigned_agent_id, status FROM leads WHERE tenant_id = $1 AND assigned_agent_id = $2 ORDER BY created_at DESC",
      [req.user.tenantId, req.user.id]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createLead(req, res, next) {
  try {
    const {
      name,
      phone,
      email,
      source,
      budget,
      city,
      interested_project_id,
      assigned_agent_id,
      status,
    } = req.body;
    if (!name) {
      return res
        .status(400)
        .json({ success: false, error: { code: "BAD_REQUEST", message: "name is required" } });
    }

    let validatedAssignedAgentId = assigned_agent_id || null;
    if (assigned_agent_id) {
      const { rows: agentRows } = await query(
        "SELECT id FROM users WHERE id = $1 AND tenant_id = $2 AND role = $3 AND is_active = TRUE",
        [assigned_agent_id, req.user.tenantId, "AGENT"]
      );
      if (agentRows.length === 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: "BAD_REQUEST",
            message: "assigned_agent_id must reference an active AGENT within the same tenant",
          },
        });
      }
      validatedAssignedAgentId = assigned_agent_id;
    }

    const { rows } = await query(
      "INSERT INTO leads (tenant_id, name, phone, email, source, budget, city, interested_project_id, assigned_agent_id, status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,COALESCE($10,'NEW')) RETURNING id, tenant_id, name, phone, email, source, budget, city, interested_project_id, assigned_agent_id, status",
      [
        req.user.tenantId,
        name,
        phone || null,
        email || null,
        source || null,
        budget || null,
        city || null,
        interested_project_id || null,
        validatedAssignedAgentId,
        status || null,
      ]
    );

    res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function updateLeadStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!status) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "status is required" },
      });
    }

    const allowedStatuses = [
      "NEW",
      "CONTACTED",
      "FOLLOW_UP",
      "SITE_VISIT",
      "NEGOTIATION",
      "BOOKED",
      "LOST",
    ];

    const normalizedStatus = String(status).toUpperCase();
    if (!allowedStatuses.includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Invalid lead status",
        },
      });
    }

    const { rows: leadRows } = await query(
      "SELECT id, tenant_id, status FROM leads WHERE id = $1 AND tenant_id = $2",
      [id, req.user.tenantId]
    );

    if (leadRows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "LEAD_NOT_FOUND", message: "Lead not found for tenant" },
      });
    }

    const previousStatus = String(leadRows[0].status || "NEW").toUpperCase();

    const { rows } = await query(
      "UPDATE leads SET status = $1, updated_at = NOW() WHERE id = $2 AND tenant_id = $3 RETURNING id, tenant_id, name, phone, email, source, budget, city, interested_project_id, assigned_agent_id, status",
      [normalizedStatus, id, req.user.tenantId]
    );

    if (previousStatus !== normalizedStatus) {
      await query(
        `INSERT INTO lead_activities (lead_id, user_id, action, meta)
         VALUES ($1,$2,$3,$4::jsonb)`,
        [
          id,
          req.user.id,
          "LEAD_STATUS_CHANGED",
          JSON.stringify({ from: previousStatus, to: normalizedStatus }),
        ],
      );
    }

    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function assignLeadAgent(req, res, next) {
  try {
    const { id } = req.params;
    const { assigned_agent_id } = req.body || {};

    if (!assigned_agent_id) {
      return res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "assigned_agent_id is required",
        },
      });
    }

    const { rows: leadRows } = await query(
      "SELECT id, tenant_id FROM leads WHERE id = $1 AND tenant_id = $2",
      [id, req.user.tenantId]
    );

    if (leadRows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "LEAD_NOT_FOUND", message: "Lead not found for tenant" },
      });
    }

    const { rows: agentRows } = await query(
      "SELECT id FROM users WHERE id = $1 AND tenant_id = $2 AND role = $3 AND is_active = TRUE",
      [assigned_agent_id, req.user.tenantId, "AGENT"]
    );

    if (agentRows.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "assigned_agent_id must reference an active AGENT within the same tenant",
        },
      });
    }

    const previousAgentId = leadRows[0].assigned_agent_id || null;

    const { rows } = await query(
      "UPDATE leads SET assigned_agent_id = $1, updated_at = NOW() WHERE id = $2 AND tenant_id = $3 RETURNING id, tenant_id, name, phone, email, source, budget, city, interested_project_id, assigned_agent_id, status",
      [assigned_agent_id, id, req.user.tenantId]
    );

    if (String(previousAgentId || "") !== String(assigned_agent_id || "")) {
      await query(
        `INSERT INTO lead_activities (lead_id, user_id, action, meta)
         VALUES ($1,$2,$3,$4::jsonb)`,
        [
          id,
          req.user.id,
          "LEAD_ASSIGNED_AGENT_CHANGED",
          JSON.stringify({ from_agent_id: previousAgentId, to_agent_id: assigned_agent_id }),
        ],
      );
    }

    return res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function createLeadActivity(req, res, next) {
  try {
    const { id } = req.params;
    const { type, note, follow_up_at } = req.body || {};

    const { rows: leadRows } = await query(
      "SELECT id, tenant_id FROM leads WHERE id = $1 AND tenant_id = $2",
      [id, req.user.tenantId]
    );

    if (leadRows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "LEAD_NOT_FOUND", message: "Lead not found for tenant" },
      });
    }

    if (!type) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "type is required" },
      });
    }

    const action = String(type).toUpperCase();

    const { rows } = await query(
      "INSERT INTO lead_activities (lead_id, user_id, action, note, followup_time) VALUES ($1,$2,$3,$4,$5) RETURNING id, lead_id, user_id, action, note, followup_time, created_at",
      [id, req.user.id, action, note || null, follow_up_at || null]
    );

    return res.status(201).json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function listLeadActivities(req, res, next) {
  try {
    const { id } = req.params;

    const { rows: leadRows } = await query(
      "SELECT id, tenant_id FROM leads WHERE id = $1 AND tenant_id = $2",
      [id, req.user.tenantId]
    );

    if (leadRows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "LEAD_NOT_FOUND", message: "Lead not found for tenant" },
      });
    }

    const { rows } = await query(
      "SELECT id, lead_id, user_id, action, note, followup_time, created_at, meta FROM lead_activities WHERE lead_id = $1 ORDER BY created_at DESC",
      [id]
    );

    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listLeads,
  listMyLeads,
  getLeadById,
  createLead,
  updateLeadStatus,
  assignLeadAgent,
  bulkAssignAgent,
  createLeadActivity,
  listLeadActivities,
  importLeadsCsv,
  getLeadTags,
  addLeadTag,
  removeLeadTag,
  getLeadNotes,
  addLeadNote,
  bulkUpdateLeadStatus,
  bulkDeleteLeads,
  bulkUnassignAgent,
};
