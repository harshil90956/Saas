const { query } = require("../db");
const redis = require("../lib/redis");
const { signAccessToken, signRefreshToken } = require("../lib/jwt");
const config = require("../config");
const { sendEmail } = require("../lib/email");

async function requestOtp(req, res, next) {
  try {
    const { email } = req.body;
    if (!email) {
      return res
        .status(400)
        .json({ success: false, error: { code: "BAD_REQUEST", message: "Email is required" } });
    }

    const attemptsKey = `otp_attempts:${email}`;
    const currentAttempts = parseInt((await redis.get(attemptsKey)) || "0", 10);
    if (currentAttempts >= 5) {
      return res.status(400).json({
        success: false,
        error: {
          code: "BAD_REQUEST",
          message: "Too many OTP requests. Please try again later.",
        },
      });
    }
    await redis.multi().incr(attemptsKey).expire(attemptsKey, 5 * 60).exec();

    const { rows } = await query(
      "SELECT id, tenant_id, role FROM users WHERE email = $1 AND is_active = TRUE LIMIT 1",
      [email]
    );

    const user = rows[0];
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const key = `otp:${email}`;

    await redis.set(key, otp, "EX", 10 * 60);

    if (user && config.featureFlags.emailEnabled) {
      const payload = { type: "LOGIN_OTP", to: email, otp };
      await query(
        "INSERT INTO notifications (tenant_id, user_id, channel, payload, status) VALUES ($1,$2,$3,$4::jsonb,$5)",
        [user.tenant_id, user.id, "EMAIL", JSON.stringify(payload), "PENDING"]
      );

      if (config.email.provider === "nodemailer") {
        await sendEmail({
          to: email,
          subject: "Your login OTP",
          text: `Your login OTP is ${otp}`,
          html: `<p>Your login OTP is <strong>${otp}</strong></p>`,
        });
      }
    }

    return res.json({ success: true, data: { message: "OTP sent if user exists" } });
  } catch (err) {
    next(err);
  }
}

async function getMe(req, res, next) {
  try {
    const isSuperAdmin = String(req.user.role || "").toUpperCase() === "SUPER_ADMIN";
    const params = isSuperAdmin ? [req.user.id] : [req.user.id, req.user.tenantId];
    const whereClause = isSuperAdmin ? "id = $1" : "id = $1 AND tenant_id = $2";

    const { rows } = await query(
      `SELECT id, tenant_id, name, email, role FROM users WHERE ${whereClause} LIMIT 1`,
      params
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: "USER_NOT_FOUND", message: "User not found" },
      });
    }

    const user = rows[0];
    const role = String(user.role || "").toUpperCase();

    return res.json({
      success: true,
      data: {
        id: user.id,
        name: user.name,
        email: user.email,
        role,
        tenantId: role === "SUPER_ADMIN" ? null : user.tenant_id,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function verifyOtp(req, res, next) {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) {
      return res
        .status(400)
        .json({ success: false, error: { code: "BAD_REQUEST", message: "Email and OTP are required" } });
    }

    const key = `otp:${email}`;
    const storedOtp = await redis.get(key);
    if (!storedOtp || storedOtp !== otp) {
      return res
        .status(401)
        .json({ success: false, error: { code: "INVALID_OTP", message: "Invalid or expired OTP" } });
    }

    await redis.del(key);

    const { rows } = await query(
      "SELECT id, tenant_id, role FROM users WHERE email = $1 AND is_active = TRUE LIMIT 1",
      [email]
    );
    if (rows.length === 0) {
      return res
        .status(400)
        .json({ success: false, error: { code: "USER_NOT_FOUND", message: "No active user for this email" } });
    }

    const user = rows[0];
    const normalizedRole = String(user.role || "").toUpperCase();
    const tenantIdForToken = normalizedRole === "SUPER_ADMIN" ? null : user.tenant_id;

    const basePayload = {
      user_id: user.id,
      tenant_id: tenantIdForToken,
      role: normalizedRole,
      permissions: [],
    };

    const accessToken = signAccessToken(basePayload);
    const refreshToken = signRefreshToken({
      user_id: user.id,
      tenant_id: tenantIdForToken,
      role: normalizedRole,
    });

    await query(
      "INSERT INTO sessions (user_id, tenant_id, refresh_token, device_info, ip_address) VALUES ($1,$2,$3,$4,$5)",
      [user.id, tenantIdForToken, refreshToken, req.headers["user-agent"] || "", req.ip]
    );

    res.cookie("refresh_token", refreshToken, {
      httpOnly: true,
      secure: config.env === "production",
      sameSite: "lax",
      maxAge: config.jwtRefreshTtlSeconds * 1000,
    });

    return res.json({ success: true, data: { access_token: accessToken } });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  requestOtp,
  getMe,
  verifyOtp,
};
