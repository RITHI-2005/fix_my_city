const AuditLog = require("../models/AuditLog.model");

const log = async ({ issueId, actor, action, details, from, to }) => {
  try {
    await AuditLog.create({ issueId, actor, action, details, from, to });
  } catch (err) {
    console.warn("Audit log failed (non-critical):", err.message);
  }
};

module.exports = { log };
