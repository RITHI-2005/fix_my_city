const express = require("express");
const router  = express.Router();
const Issue   = require("../models/Issue.model");

// GET /api/public/issues — public map, no auth required (#13 public dashboard)
router.get("/issues", async (req, res) => {
  try {
    const { lat, lng, radius = 20000 } = req.query;
    let issues;
    if (lat && lng) {
      issues = await Issue.find({
        location: { $near: { $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] }, $maxDistance: parseInt(radius) } },
      }).select("title category status location address upvoteCount priority severity createdAt").limit(500);
    } else {
      issues = await Issue.find()
        .select("title category status location address upvoteCount priority severity createdAt")
        .sort({ createdAt: -1 }).limit(500);
    }
    res.json(issues);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/public/stats — public stats
router.get("/stats", async (req, res) => {
  try {
    const [total, resolved, pending] = await Promise.all([
      Issue.countDocuments(),
      Issue.countDocuments({ status: "resolved" }),
      Issue.countDocuments({ status: "pending" }),
    ]);
    res.json({ total, resolved, pending, resolutionRate: total ? ((resolved/total)*100).toFixed(1) : 0 });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
