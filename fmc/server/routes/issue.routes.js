const express = require("express");
const router  = express.Router();
const { protect, authorize } = require("../middleware/auth.middleware");
const { upload } = require("../config/cloudinary");
const { validateIssue, validateStatus, validateAssign } = require("../middleware/validate.middleware");
const {
  createIssue, getIssues, getNearbyIssues, getPublicIssues, getAnalytics,
  getIssueById, upvoteIssue, assignIssue, updateStatus,
  deleteIssue, addComment, checkDuplicate, getAuditLog,
} = require("../controllers/issue.controller");

// Public routes (no auth)
router.get("/public",            getPublicIssues);

// Protected routes
router.get("/analytics",         protect, authorize("admin"),           getAnalytics);
router.get("/nearby",            protect,                               getNearbyIssues);
router.get("/check-duplicate",   protect, authorize("citizen"),         checkDuplicate);
router.get("/",                  protect,                               getIssues);
router.get("/:id",               protect,                               getIssueById);
router.get("/:id/audit",         protect, authorize("admin"),           getAuditLog);

router.post("/",
  protect, authorize("citizen"),
  upload.array("photos", 5),
  validateIssue,
  createIssue
);
router.post("/:id/comments",     protect,                               addComment);
router.post("/:id/rate",         protect, authorize("citizen"),         rateIssue);
router.patch("/:id/upvote",      protect, authorize("citizen"),         upvoteIssue);
router.patch("/:id/assign",      protect, authorize("admin"),           validateAssign, assignIssue);
router.patch("/:id/status",
  protect, authorize("worker","admin"),
  upload.single("resolutionPhoto"),
  validateStatus,
  updateStatus
);
router.delete("/:id",            protect, authorize("citizen","admin"), deleteIssue);

// Citizen satisfaction rating
async function rateIssue(req, res) {
  try {
    const { rating, note } = req.body;
    if (!rating || rating < 1 || rating > 5)
      return res.status(400).json({ message: "Rating must be 1–5" });

    const issue = await require("../models/Issue.model").findById(req.params.id);
    if (!issue) return res.status(404).json({ message: "Issue not found" });
    if (issue.reportedBy.toString() !== req.user._id.toString())
      return res.status(403).json({ message: "You can only rate your own issues" });
    if (issue.status !== "resolved")
      return res.status(400).json({ message: "You can only rate resolved issues" });

    issue.satisfactionRating = rating;
    issue.satisfactionNote   = note;
    await issue.save();
    res.json({ message: "Rating submitted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

module.exports = router;

// POST /api/issues/bulk-assign — #15 Bulk assign multiple issues
router.post("/bulk-assign", protect, authorize("admin"), async (req, res) => {
  try {
    const { issueIds, workerId } = req.body;
    if (!issueIds?.length || !workerId)
      return res.status(400).json({ message: "issueIds and workerId required" });

    const User = require("../models/User.model");
    const worker = await User.findById(workerId);
    if (!worker || worker.role !== "worker")
      return res.status(400).json({ message: "Invalid worker" });

    const Issue = require("../models/Issue.model");
    const result = await Issue.updateMany(
      { _id: { $in: issueIds }, status: { $in: ["pending","assigned"] } },
      { $set: { assignedTo: workerId, status: "assigned" } }
    );

    // Notify worker
    const { sendNotification } = require("../utils/notify");
    const { log } = require("../utils/audit");
    const io = req.app.get("io");
    await sendNotification(io, {
      userId: workerId,
      message: `${result.modifiedCount} issues have been bulk-assigned to you`,
      type: "issue_assigned",
    });

    res.json({ assigned: result.modifiedCount, message: `${result.modifiedCount} issues assigned to ${worker.name}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
