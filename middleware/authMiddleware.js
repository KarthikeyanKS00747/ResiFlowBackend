const jwt = require("jsonwebtoken");
const TokenBlacklist = require("../models/TokenBlacklist");
const User = require("../models/User");

module.exports = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.status(401).json({ msg: "No token" });

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const isBlacklisted = await TokenBlacklist.exists({ token });
    if (isBlacklisted) return res.status(401).json({ msg: "Token has been invalidated. Please log in again." });

    const user = await User.findById(decoded.id).select("isActive");
    if (!user) return res.status(401).json({ msg: "User no longer exists." });
    if (!user.isActive) {
      return res.status(403).json({ msg: "Account not yet activated. Please wait for a flat to be assigned by the admin." });
    }

    req.user = decoded;
    req.token = token;
    next();
  } catch (err) {
    return res.status(401).json({ msg: "Invalid or expired token" });
  }
};
