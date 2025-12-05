const { query, getClient } = require("../db");

async function listBookings(req, res, next) {
  try {
    const { rows } = await query(
      "SELECT id, tenant_id, lead_id, unit_id, agreement_value, token_amount, payment_plan, status, created_by FROM bookings WHERE tenant_id = $1 ORDER BY created_at DESC",
      [req.user.tenantId]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function listMyBookings(req, res, next) {
  try {
    const { rows } = await query(
      "SELECT id, tenant_id, lead_id, unit_id, agreement_value, token_amount, payment_plan, status, created_by FROM bookings WHERE tenant_id = $1 AND created_by = $2 ORDER BY created_at DESC",
      [req.user.tenantId, req.user.id]
    );
    return res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createBooking(req, res, next) {
  const client = await getClient();
  try {
    const { lead_id, unit_id, agreement_value, token_amount, payment_plan, status } = req.body;
    if (!lead_id || !unit_id || !agreement_value) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "lead_id, unit_id, agreement_value required" },
      });
    }

    await client.query("BEGIN");

    const unitRes = await client.query(
      "SELECT id, tenant_id, status FROM units WHERE id = $1 AND tenant_id = $2 FOR UPDATE",
      [unit_id, req.user.tenantId]
    );
    if (unitRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        error: { code: "UNIT_NOT_FOUND", message: "Unit not found for tenant" },
      });
    }

    const unit = unitRes.rows[0];
    if (["BOOKED", "SOLD"].includes(unit.status)) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        error: { code: "UNIT_NOT_AVAILABLE", message: "Unit not available for booking" },
      });
    }

    const leadRes = await client.query(
      "SELECT id, tenant_id FROM leads WHERE id = $1 AND tenant_id = $2",
      [lead_id, req.user.tenantId]
    );
    if (leadRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        error: { code: "LEAD_NOT_FOUND", message: "Lead not found for tenant" },
      });
    }

    const normalizedStatus = status ? String(status).toUpperCase() : "PENDING";
    const allowedStatuses = ["PENDING", "HOLD", "CONFIRMED", "CANCELLED"];
    const initialStatus = allowedStatuses.includes(normalizedStatus) ? normalizedStatus : "PENDING";

    const bookingRes = await client.query(
      "INSERT INTO bookings (tenant_id, lead_id, unit_id, agreement_value, token_amount, payment_plan, status, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, tenant_id, lead_id, unit_id, agreement_value, token_amount, payment_plan, status, created_by",
      [
        req.user.tenantId,
        lead_id,
        unit_id,
        agreement_value,
        token_amount || null,
        payment_plan || null,
        initialStatus,
        req.user.id,
      ]
    );

    // On create we do not immediately mark unit as BOOKED; this is handled on status CONFIRMED.

    await client.query("COMMIT");

    res.status(201).json({ success: true, data: bookingRes.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
}

async function updateBookingStatus(req, res, next) {
  const client = await getClient();
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!status) {
      return res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message: "status is required" },
      });
    }

    const nextStatus = String(status).toUpperCase();
    const allowedStatuses = ["PENDING", "HOLD", "CONFIRMED", "CANCELLED"];
    if (!allowedStatuses.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        error: { code: "INVALID_ROLE_TRANSITION", message: "Invalid booking status" },
      });
    }

    await client.query("BEGIN");

    const bookingRes = await client.query(
      "SELECT id, tenant_id, unit_id, status FROM bookings WHERE id = $1 AND tenant_id = $2 FOR UPDATE",
      [id, req.user.tenantId]
    );

    if (bookingRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        error: { code: "BOOKING_NOT_FOUND", message: "Booking not found for tenant" },
      });
    }

    const booking = bookingRes.rows[0];
    const currentStatus = String(booking.status || "PENDING").toUpperCase();

    // Allowed transitions
    if (nextStatus === "CONFIRMED") {
      if (!["PENDING", "HOLD"].includes(currentStatus)) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          error: {
            code: "INVALID_ROLE_TRANSITION",
            message: "Only PENDING or HOLD bookings can be confirmed",
          },
        });
      }
    } else if (nextStatus === "CANCELLED") {
      if (!["PENDING", "CONFIRMED"].includes(currentStatus)) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          error: {
            code: "INVALID_ROLE_TRANSITION",
            message: "Only PENDING or CONFIRMED bookings can be cancelled",
          },
        });
      }
    } else {
      // We don't allow transitions directly to PENDING or HOLD via this endpoint
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        error: {
          code: "INVALID_ROLE_TRANSITION",
          message: "Unsupported booking status transition",
        },
      });
    }

    // Update booking status
    const updatedBookingRes = await client.query(
      "UPDATE bookings SET status = $1, updated_at = NOW() WHERE id = $2 AND tenant_id = $3 RETURNING id, tenant_id, lead_id, unit_id, agreement_value, token_amount, payment_plan, status, created_by",
      [nextStatus, booking.id, req.user.tenantId]
    );

    const updatedBooking = updatedBookingRes.rows[0];

    // Sync unit status
    if (nextStatus === "CONFIRMED") {
      await client.query(
        "UPDATE units SET status = 'BOOKED', updated_at = NOW() WHERE id = $1 AND tenant_id = $2",
        [booking.unit_id, req.user.tenantId]
      );
    } else if (nextStatus === "CANCELLED") {
      await client.query(
        "UPDATE units SET status = 'AVAILABLE', updated_at = NOW() WHERE id = $1 AND tenant_id = $2",
        [booking.unit_id, req.user.tenantId]
      );
    }

    await client.query("COMMIT");

    return res.json({ success: true, data: updatedBooking });
  } catch (err) {
    await client.query("ROLLBACK");
    next(err);
  } finally {
    client.release();
  }
}

module.exports = {
  listBookings,
  listMyBookings,
  createBooking,
  updateBookingStatus,
};
