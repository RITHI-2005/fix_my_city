const jwt = require("jsonwebtoken");
const User = require("../models/User.model");

module.exports = (io) => {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("No token"));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select("-password");
      if (!user) return next(new Error("User not found"));
      socket.user = user;
      next();
    } catch {
      next(new Error("Authentication failed"));
    }
  });

  io.on("connection", (socket) => {
    const { name, role, _id, zone } = socket.user;
    console.log(`🔌 [${role}] ${name} connected`);

    // Personal room for targeted notifications
    socket.join(`user_${_id}`);

    if (role === "admin")  socket.join("admin_room");
    if (zone)              socket.join(`zone_${zone}`);

    socket.on("disconnect", () => {
      console.log(`🔌 [${role}] ${name} disconnected`);
    });
  });
};
