const express = require("express");
const router  = express.Router();
const { protect } = require("../middleware/auth.middleware");
const Notification = require("../models/Notification.model");

router.get("/", protect, async (req, res) => {
  try {
    const notes = await Notification.find({ userId: req.user._id })
      .populate("issueId", "title status")
      .sort({ createdAt: -1 })
      .limit(50);
    res.json(notes);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.patch("/read-all", protect, async (req, res) => {
  try {
    await Notification.updateMany({ userId: req.user._id }, { isRead: true });
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

router.patch("/:id/read", protect, async (req, res) => {
  try {
    await Notification.findByIdAndUpdate(req.params.id, { isRead: true });
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

module.exports = router;
