const Issue    = require("../models/Issue.model");
const User     = require("../models/User.model");
const Comment  = require("../models/Comment.model");
const AuditLog = require("../models/AuditLog.model");
const { sendNotification } = require("../utils/notify");
const { sendEmail }        = require("../utils/email");
const { log }              = require("../utils/audit");

// ─── CREATE ─────────────────────────────────────────────────────────────────
const createIssue = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { title, description, category, address, zone, severity, lat, lng, otherType } = req.body;

    // #3 Photo required
    const photos = req.files ? req.files.map((f) => f.path) : [];
    if (photos.length === 0)
      return res.status(400).json({ message: "At least 1 photo is required to submit an issue" });

    // Duplicate detection within 300m
    const nearby = await Issue.findOne({
      category,
      status: { $in: ["pending","assigned","in_progress"] },
      location: { $near: { $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] }, $maxDistance: 300 } },
    }).select("_id title");
    if (nearby)
      return res.status(409).json({ message: "A similar issue already exists nearby.", duplicate: { id: nearby._id, title: nearby.title } });

    const issue = new Issue({
      title, description, category, address,
      zone: zone || "",
      severity: Number(severity) || 1,
      photos,
      otherType: category === "other" ? otherType : undefined,
      location: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] },
      reportedBy: req.user._id,
    });
    issue.recalcPriority();
    await issue.save();
    await issue.populate("reportedBy", "name email");

    // #6 Audit log
    await log({ issueId: issue._id, actor: req.user._id, action: "created", details: `Issue reported: "${title}"` });

    const admins = await User.find({ role: "admin", isActive: true });
    await Promise.all(admins.map((a) =>
      sendNotification(io, { userId: a._id, message: `New issue reported: "${title}"`, type: "new_issue", issueId: issue._id })
    ));
    io.to("admin_room").emit("issue:new", issue);
    res.status(201).json(issue);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── LIST ────────────────────────────────────────────────────────────────────
const getIssues = async (req, res) => {
  try {
    const { status, category, zone, page = 1, limit = 15, myIssues, search } = req.query;
    const filter = {};
    if (status)   filter.status   = status;
    if (category) filter.category = category;
    if (zone)     filter.zone     = zone;
    if (search)   filter.$or = [{ title: { $regex: search, $options: "i" } }, { address: { $regex: search, $options: "i" } }];
    if (req.user.role === "worker") filter.assignedTo = req.user._id;
    if (myIssues === "true")        filter.reportedBy  = req.user._id;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const [issues, total] = await Promise.all([
      Issue.find(filter)
        .populate("reportedBy", "name email")
        .populate("assignedTo",  "name email phone")
        .sort({ priority: -1, createdAt: -1 })
        .skip(skip).limit(parseInt(limit)),
      Issue.countDocuments(filter),
    ]);
    res.json({ issues, total, pages: Math.ceil(total / parseInt(limit)), page: parseInt(page) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── PUBLIC (no auth) ────────────────────────────────────────────────────────
const getPublicIssues = async (req, res) => {
  try {
    const { lat, lng, radius = 20000, category, status } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (status)   filter.status   = status;

    let issues;
    if (lat && lng) {
      issues = await Issue.find({
        ...filter,
        location: { $near: { $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] }, $maxDistance: parseInt(radius) } },
      }).select("title category status location address upvoteCount priority severity createdAt").limit(500);
    } else {
      issues = await Issue.find(filter)
        .select("title category status location address upvoteCount priority severity createdAt")
        .sort({ createdAt: -1 }).limit(500);
    }
    res.json(issues);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── NEARBY ──────────────────────────────────────────────────────────────────
const getNearbyIssues = async (req, res) => {
  try {
    const { lat, lng, radius = 8000 } = req.query;
    if (!lat || !lng) return res.status(400).json({ message: "lat and lng required" });
    const issues = await Issue.find({
      location: { $near: { $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] }, $maxDistance: parseInt(radius) } },
    }).populate("reportedBy", "name").limit(200);
    res.json(issues);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── CHECK DUPLICATE ─────────────────────────────────────────────────────────
const checkDuplicate = async (req, res) => {
  try {
    const { lat, lng, category } = req.query;
    if (!lat || !lng || !category) return res.status(400).json({ message: "lat, lng and category required" });
    const nearby = await Issue.findOne({
      category, status: { $in: ["pending","assigned","in_progress"] },
      location: { $near: { $geometry: { type: "Point", coordinates: [parseFloat(lng), parseFloat(lat)] }, $maxDistance: 300 } },
    }).select("_id title upvoteCount address");
    res.json({ duplicate: nearby || null });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── ANALYTICS ───────────────────────────────────────────────────────────────
const getAnalytics = async (req, res) => {
  try {
    const [statusCounts, categoryCounts, recentTrend, resolved, workerPerf, zoneCounts] = await Promise.all([
      Issue.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Issue.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]),
      Issue.aggregate([
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
        { $sort: { _id: -1 } }, { $limit: 14 },
      ]),
      Issue.aggregate([
        { $match: { status: "resolved", resolvedAt: { $exists: true } } },
        { $project: { diff: { $subtract: ["$resolvedAt", "$createdAt"] } } },
        { $group: { _id: null, avgMs: { $avg: "$diff" } } },
      ]),
      // #17 Worker performance
      Issue.aggregate([
        { $match: { assignedTo: { $exists: true } } },
        { $group: { _id: "$assignedTo", total: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $eq: ["$status","resolved"] }, 1, 0] } },
          avgResMs: { $avg: { $cond: [
            { $and: [{ $eq: ["$status","resolved"] }, { $ifNull: ["$resolvedAt", false] }] },
            { $subtract: ["$resolvedAt","$createdAt"] }, null,
          ]}},
        }},
        { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "worker" } },
        { $unwind: "$worker" },
        { $project: { name: "$worker.name", total: 1, resolved: 1,
          avgResolutionDays: { $round: [{ $divide: ["$avgResMs", 86400000] }, 1] } } },
        { $sort: { resolved: -1 } }, { $limit: 10 },
      ]),
      // Zone counts for heatmap
      Issue.aggregate([
        { $group: { _id: "$zone", count: { $sum: 1 },
          pending:  { $sum: { $cond: [{ $eq: ["$status","pending"]  }, 1, 0] } },
          resolved: { $sum: { $cond: [{ $eq: ["$status","resolved"] }, 1, 0] } },
        }},
        { $sort: { count: -1 } },
      ]),
    ]);

    const total    = await Issue.countDocuments();
    const totalRes = await Issue.countDocuments({ status: "resolved" });
    const slaBreached = await Issue.countDocuments({
      status: { $in: ["pending","assigned"] },
      slaDeadline: { $lt: new Date() },
    });

    res.json({
      statusCounts, categoryCounts,
      recentTrend: recentTrend.reverse(),
      totalIssues: total, totalResolved: totalRes,
      resolutionRate: total ? ((totalRes / total) * 100).toFixed(1) : 0,
      avgResolutionDays: resolved[0] ? (resolved[0].avgMs / 86400000).toFixed(1) : 0,
      workerPerformance: workerPerf,
      zoneCounts,
      slaBreached,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── GET BY ID ───────────────────────────────────────────────────────────────
const getIssueById = async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id)
      .populate("reportedBy", "name email phone")
      .populate("assignedTo",  "name email phone");
    if (!issue) return res.status(404).json({ message: "Issue not found" });

    const [comments, auditLogs] = await Promise.all([
      Comment.find({ issueId: issue._id }).populate("author", "name role").sort({ createdAt: 1 }),
      AuditLog.find({ issueId: issue._id }).populate("actor", "name role").sort({ createdAt: 1 }),
    ]);
    res.json({ ...issue.toObject(), comments, auditLogs });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── GET AUDIT LOG ───────────────────────────────────────────────────────────
const getAuditLog = async (req, res) => {
  try {
    const logs = await AuditLog.find({ issueId: req.params.id })
      .populate("actor", "name role")
      .sort({ createdAt: 1 });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── UPVOTE ──────────────────────────────────────────────────────────────────
const upvoteIssue = async (req, res) => {
  try {
    const io = req.app.get("io");
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: "Issue not found" });
    // #12 Block self-upvote
    if (issue.reportedBy.toString() === req.user._id.toString())
      return res.status(400).json({ message: "You cannot upvote your own issue" });

    const idx = issue.upvotes.indexOf(req.user._id);
    if (idx === -1) issue.upvotes.push(req.user._id);
    else            issue.upvotes.splice(idx, 1);
    issue.upvoteCount = issue.upvotes.length;
    issue.recalcPriority();
    await issue.save();
    io.emit("issue:upvoted", { issueId: issue._id, upvoteCount: issue.upvoteCount });
    res.json({ upvoteCount: issue.upvoteCount, voted: idx === -1 });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── ASSIGN ──────────────────────────────────────────────────────────────────
const assignIssue = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { workerId } = req.body;
    const [issue, worker] = await Promise.all([
      Issue.findById(req.params.id).populate("reportedBy", "name email _id"),
      User.findById(workerId),
    ]);
    if (!issue)  return res.status(404).json({ message: "Issue not found" });
    if (!worker || worker.role !== "worker") return res.status(400).json({ message: "Invalid worker" });

    const isReassign = issue.assignedTo && issue.assignedTo.toString() !== workerId;
    const prevWorker = issue.assignedTo?.toString();
    issue.assignedTo = workerId;
    issue.status     = "assigned";
    // Set SLA deadline on first assignment
    if (!issue.slaDeadline) {
      const hours = issue.severity >= 4 ? 48 : 72;
      issue.slaDeadline = new Date(Date.now() + hours * 3600000);
    }
    await issue.save();
    await issue.populate("assignedTo", "name email phone");

    await log({ issueId: issue._id, actor: req.user._id,
      action: isReassign ? "reassigned" : "assigned",
      details: `${isReassign ? "Re-assigned" : "Assigned"} to ${worker.name}`,
      from: prevWorker, to: workerId,
    });

    await Promise.all([
      sendNotification(io, { userId: workerId, message: `${isReassign ? "Re-assigned" : "Assigned"} to you: "${issue.title}"`, type: "issue_assigned", issueId: issue._id }),
      sendNotification(io, { userId: issue.reportedBy._id, message: `Your issue "${issue.title}" has been assigned to a field worker`, type: "status_update", issueId: issue._id }),
      sendEmail({ to: issue.reportedBy.email, type: "issue_assigned", issue }),
    ]);
    io.emit("issue:assigned", { issueId: issue._id, workerId, status: "assigned" });
    res.json(issue);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── UPDATE STATUS ───────────────────────────────────────────────────────────
const updateStatus = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { status, remarks } = req.body;
    const issue = await Issue.findById(req.params.id).populate("reportedBy", "_id name email");
    if (!issue) return res.status(404).json({ message: "Issue not found" });
    if (req.user.role === "worker" && (!issue.assignedTo || issue.assignedTo.toString() !== req.user._id.toString()))
      return res.status(403).json({ message: "You can only update issues assigned to you" });

    const prevStatus = issue.status;
    issue.status = status;
    if (remarks) issue.remarks = remarks;
    if (status === "resolved") {
      issue.resolvedAt = new Date();
      if (req.file) issue.resolutionPhoto = req.file.path;
    }
    await issue.save();

    await log({ issueId: issue._id, actor: req.user._id, action: "status_changed",
      details: remarks || `Status → ${status}`, from: prevStatus, to: status });

    await Promise.all([
      sendNotification(io, { userId: issue.reportedBy._id, message: `Your issue "${issue.title}" is now ${status.replace("_"," ")}`, type: status === "resolved" ? "issue_resolved" : "status_update", issueId: issue._id }),
      sendEmail({ to: issue.reportedBy.email, type: status === "resolved" ? "issue_resolved" : "status_update", issue }),
    ]);
    io.emit("issue:statusUpdate", { issueId: issue._id, status });
    res.json(issue);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── DELETE ──────────────────────────────────────────────────────────────────
const deleteIssue = async (req, res) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: "Issue not found" });
    if (req.user.role === "citizen") {
      if (issue.reportedBy.toString() !== req.user._id.toString())
        return res.status(403).json({ message: "You can only delete your own issues" });
      if (issue.status !== "pending")
        return res.status(400).json({ message: "Cannot delete an issue already being worked on" });
    }
    await log({ issueId: issue._id, actor: req.user._id, action: "deleted", details: `Issue deleted: "${issue.title}"` });
    await issue.deleteOne();
    await Comment.deleteMany({ issueId: issue._id });
    res.json({ message: "Issue deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── COMMENT ─────────────────────────────────────────────────────────────────
const addComment = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: "Comment text required" });
    const issue = await Issue.findById(req.params.id);
    if (!issue) return res.status(404).json({ message: "Issue not found" });
    const comment = await Comment.create({ issueId: issue._id, author: req.user._id, text: text.trim() });
    await comment.populate("author", "name role");
    await log({ issueId: issue._id, actor: req.user._id, action: "commented", details: text.trim().slice(0, 100) });
    io.emit("issue:comment", { issueId: issue._id, comment });
    res.status(201).json(comment);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  createIssue, getIssues, getNearbyIssues, getPublicIssues,
  getAnalytics, getIssueById, getAuditLog,
  upvoteIssue, assignIssue, updateStatus,
  deleteIssue, addComment, checkDuplicate,
};
