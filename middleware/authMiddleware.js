const jwt = require("jsonwebtoken");
const TokenBlacklist = require("../models/TokenBlacklist");

module.exports = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ msg: "No token" });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const isBlacklisted = await TokenBlacklist.exists({ token });
    if (isBlacklisted) return res.status(401).json({ msg: "Token has been invalidated. Please log in again." });

    req.user = decoded;
    req.token = token;
    next();
  } catch (err) {
    return res.status(401).json({ msg: "Invalid or expired token" });
  }
};
