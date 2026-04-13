const express  = require("express");
const router   = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const AuditLog = require("../models/AuditLog.model");

// GET /api/audit/:issueId
router.get("/:issueId", protect, authorize("admin","worker"), async (req, res) => {
  try {
    const logs = await AuditLog.find({ issueId: req.params.issueId })
      .populate("actor", "name role")
      .sort({ createdAt: 1 });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
