const User  = require("../models/User.model");
const Issue = require("../models/Issue.model");

// GET /api/users/workers
const getWorkers = async (req, res) => {
  try {
    const workers = await User.find({ role: "worker" }).select("-password").sort({ name: 1 });
    const withCounts = await Promise.all(
      workers.map(async (w) => {
        const activeCount = await Issue.countDocuments({
          assignedTo: w._id,
          status: { $in: ["assigned","in_progress"] },
        });
        return { ...w.toPublic(), activeCount };
      })
    );
    res.json(withCounts);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// POST /api/users  [Admin] — #19 now supports citizen role too
const createUser = async (req, res) => {
  try {
    const { name, email, password, role, phone, zone } = req.body;

    if (!["worker","admin","citizen"].includes(role))
      return res.status(400).json({ message: "Role must be worker, admin, or citizen" });

    if (!password || password.length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters" });

    if (await User.findOne({ email }))
      return res.status(400).json({ message: "Email already in use" });

    const user = await User.create({ name, email, password, role, phone, zone });
    res.status(201).json(user.toPublic());
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// PATCH /api/users/:id/toggle
const toggleUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    // Prevent admin from deactivating themselves
    if (user._id.toString() === req.user._id.toString())
      return res.status(400).json({ message: "You cannot deactivate your own account" });
    user.isActive = !user.isActive;
    await user.save();
    res.json({ _id: user._id, isActive: user.isActive });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// GET /api/users/stats
const getStats = async (req, res) => {
  try {
    const [totalCitizens, totalWorkers, totalIssues, pendingIssues] = await Promise.all([
      User.countDocuments({ role: "citizen" }),
      User.countDocuments({ role: "worker" }),
      Issue.countDocuments(),
      Issue.countDocuments({ status: "pending" }),
    ]);
    res.json({ totalCitizens, totalWorkers, totalIssues, pendingIssues });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

module.exports = { getWorkers, createUser, toggleUser, getStats };
