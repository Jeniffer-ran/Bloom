const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");
const pool = require("./db");

const COOKIE = "sr_token";
const TOKEN_HOURS = 2;
const SECRET = process.env.JWT_SECRET;
// Shared cookie settings for login and logout.
// Authentication cookie settings.
// The cookie expires after the same period as the JWT.
const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  maxAge: TOKEN_HOURS * 60 * 60 * 1000,
};
const DUMMY_HASH = bcrypt.hashSync("timing-placeholder", 12);

if (!SECRET) {
  throw new Error(
    "JWT_SECRET is missing. Copy .env.example to .env and set it.",
  );
}

const router = express.Router();

// Slows down password guessing: 10 tries per 15 minutes per IP address.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many login attempts. Try again in 15 minutes." },
});

router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      return res
        .status(400)
        .json({ error: "Username and password are required" });
    }

    const [rows] = await pool.execute(
      `SELECT u.user_id, u.username, u.full_name, u.password_hash, r.role_name
         FROM users u JOIN roles r ON r.role_id = u.role_id
        WHERE u.username = ? AND u.is_active = TRUE`,
      [username.trim()],
    );
    const user = rows[0];
    // Compare against a dummy hash when the user does not exist, so both cases take
    // about the same time and response timing does not reveal valid usernames.
    const matches = await bcrypt.compare(
      password,
      user ? user.password_hash : DUMMY_HASH,
    );
    if (!user || !matches) {
      // Same message for unknown user and wrong password, so usernames cannot be discovered.
      return res.status(401).json({ error: "Wrong username or password" });
    }

    const profile = {
      id: user.user_id,
      username: user.username,
      name: user.full_name,
      role: user.role_name,
    };
    const token = jwt.sign(profile, SECRET, { expiresIn: `${TOKEN_HOURS}h` });
    res.cookie(COOKIE, token, cookieOptions);
    res.json({ user: profile });
  } catch (err) {
    next(err);
  }
});

router.post("/logout", (req, res) => {
  res.clearCookie(COOKIE, {
    httpOnly: cookieOptions.httpOnly,
    sameSite: cookieOptions.sameSite,
    secure: cookieOptions.secure,
  });
  res.json({ ok: true });
});

function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE];
  if (!token) return res.status(401).json({ error: "Please log in" });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res
      .status(401)
      .json({ error: "Your session has expired. Please log in again." });
  }
}

// Checks the role inside the signed token. The UI hides buttons too, but this is the real check.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Please log in" });
    if (!roles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ error: "Your account is not allowed to do that" });
    }
    next();
  };
}

router.get("/me", requireAuth, (req, res) => {
  const { id, username, name, role } = req.user;
  res.json({ user: { id, username, name, role } });
});

module.exports = { router, requireAuth, requireRole };
