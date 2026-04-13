const express = require("express");
const router  = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const { getWorkers, createUser, toggleUser, getStats } = require("../controllers/user.controller");

router.get("/workers",       protect, authorize("admin"), getWorkers);
router.get("/stats",         protect, authorize("admin"), getStats);
router.post("/",             protect, authorize("admin"), createUser);
router.patch("/:id/toggle",  protect, authorize("admin"), toggleUser);

module.exports = router;

// GET /api/users/export — Export issues as CSV (used by admin for Excel/PDF)
router.get("/export", protect, authorize("admin"), async (req, res) => {
  try {
    const Issue = require("../models/Issue.model");
    const issues = await Issue.find()
      .populate("reportedBy", "name email")
      .populate("assignedTo",  "name")
      .sort({ createdAt: -1 })
      .limit(2000);

    const rows = [
      ["ID","Title","Category","Status","Severity","Priority","Address","Zone","Reported By","Assigned To","Upvotes","Created","Resolved"],
      ...issues.map((i) => [
        i._id,
        `"${(i.title || "").replace(/"/g,"")}"`,
        i.category,
        i.status,
        i.severity,
        i.priority,
        `"${(i.address || "").replace(/"/g,"")}"`,
        i.zone || "",
        i.reportedBy?.name || "",
        i.assignedTo?.name  || "",
        i.upvoteCount,
        i.createdAt ? new Date(i.createdAt).toLocaleDateString("en-IN") : "",
        i.resolvedAt ? new Date(i.resolvedAt).toLocaleDateString("en-IN") : "",
      ]),
    ];

    const csv = rows.map((r) => r.join(",")).join("\n");
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename=fixmycity_issues_${Date.now()}.csv`);
    res.send(csv);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /api/users/:id/reputation — Citizen contribution score
router.get("/:id/reputation", protect, async (req, res) => {
  try {
    const Issue = require("../models/Issue.model");
    const userId = req.params.id;

    const [reported, resolved, totalUpvotesGiven] = await Promise.all([
      Issue.countDocuments({ reportedBy: userId }),
      Issue.countDocuments({ reportedBy: userId, status: "resolved" }),
      Issue.countDocuments({ upvotes: userId }),
    ]);

    // Reputation formula
    const score = (reported * 10) + (resolved * 25) + (totalUpvotesGiven * 2);

    const level = score >= 500 ? "🏆 Champion"
      : score >= 200 ? "⭐ Active Citizen"
      : score >= 50  ? "👍 Contributor"
      : "🌱 Newcomer";

    res.json({ reported, resolved, totalUpvotesGiven, score, level });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
