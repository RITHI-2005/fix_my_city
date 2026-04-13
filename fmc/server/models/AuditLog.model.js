const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema({
  issueId:  { type: mongoose.Schema.Types.ObjectId, ref: "Issue", required: true, index: true },
  actor:    { type: mongoose.Schema.Types.ObjectId, ref: "User",  required: true },
  action:   { type: String, required: true }, // "created","assigned","reassigned","status_changed","commented","deleted"
  details:  { type: String },                 // human-readable description
  from:     { type: String },                 // previous value
  to:       { type: String },                 // new value
}, { timestamps: true });

module.exports = mongoose.model("AuditLog", auditLogSchema);
