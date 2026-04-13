const Notification = require("../models/Notification.model");

/**
 * Create a notification in DB and push via socket to the user's personal room.
 */
const sendNotification = async (io, { userId, message, type, issueId }) => {
  try {
    const notification = await Notification.create({ userId, message, type, issueId });
    io.to(`user_${userId}`).emit("notification:new", notification);
    return notification;
  } catch (err) {
    console.error("Notification error:", err.message);
  }
};

module.exports = { sendNotification };
