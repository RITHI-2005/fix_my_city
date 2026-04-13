const express   = require("express");
const cors      = require("cors");
const rateLimit = require("express-rate-limit");
const dotenv    = require("dotenv");
dotenv.config();

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || "*", credentials: true }));
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== "test") {
  app.use("/api/auth", rateLimit({ windowMs: 15*60*1000, max: 20, message: { message: "Too many attempts." } }));
  app.use("/api",      rateLimit({ windowMs: 15*60*1000, max: 300, message: { message: "Too many requests." } }));
}

app.use("/api/auth",          require("./routes/auth.routes"));
app.use("/api/issues",        require("./routes/issue.routes"));
app.use("/api/users",         require("./routes/user.routes"));
app.use("/api/notifications", require("./routes/notification.routes"));
app.use("/api/audit",         require("./routes/audit.routes"));
app.use("/api/public",        require("./routes/public.routes"));
app.get("/api/health", (req, res) => res.json({ status: "ok", uptime: process.uptime() }));

app.use((req, res) => res.status(404).json({ message: "Route not found" }));
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ message: err.message || "Something went wrong." });
});

module.exports = app;
