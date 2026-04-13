const mongoose = require("mongoose");

const issueSchema = new mongoose.Schema({
  title:       { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, required: true, maxlength: 2000 },
  category: {
    type: String, required: true,
    enum: ["pothole","streetlight","garbage","water_leakage","fallen_tree","illegal_construction","other"],
  },
  otherType:   { type: String, trim: true, maxlength: 100 }, // #9 for "other" category
  photos: [{ type: String }],
  location: {
    type:        { type: String, enum: ["Point"], required: true },
    coordinates: { type: [Number], required: true },
  },
  address:  { type: String, required: true, maxlength: 300 },
  zone:     { type: String, default: "" },
  status: {
    type: String,
    enum: ["pending","assigned","in_progress","resolved","rejected"],
    default: "pending",
  },
  severity:    { type: Number, default: 1, min: 1, max: 5 },
  priority:    { type: Number, default: 0 },
  upvotes:     [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  upvoteCount: { type: Number, default: 0 },
  reportedBy:  { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  assignedTo:  { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  remarks:         { type: String, default: "" },
  resolutionPhoto: { type: String, default: "" },
  resolvedAt:      { type: Date },
  // SLA tracking
  slaDeadline:  { type: Date }, // set on creation
  slaBreached:  { type: Boolean, default: false },
  // Citizen satisfaction
  satisfactionRating: { type: Number, min: 1, max: 5 },
  satisfactionNote:   { type: String, maxlength: 500 },
}, { timestamps: true });

issueSchema.index({ location: "2dsphere" });
issueSchema.index({ status: 1, priority: -1 });
issueSchema.index({ reportedBy: 1 });
issueSchema.index({ createdAt: -1 });

issueSchema.methods.recalcPriority = function () {
  const days = (Date.now() - (this.createdAt || Date.now())) / (1000 * 60 * 60 * 24);
  this.priority = Math.round(this.upvoteCount * 2 + this.severity * 10 + days * 1.5);
  // Set SLA deadline: 48hrs for severity 4-5, 72hrs for others
  if (!this.slaDeadline) {
    const hours = this.severity >= 4 ? 48 : 72;
    this.slaDeadline = new Date((this.createdAt || Date.now()).valueOf() + hours * 60 * 60 * 1000);
  }
};

module.exports = mongoose.model("Issue", issueSchema);
