const http     = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const dotenv   = require("dotenv");
dotenv.config();

const REQUIRED_ENV = ["MONGO_URI","JWT_SECRET","CLIENT_URL"];
const missing = REQUIRED_ENV.filter((k) => !process.env[k]);
if (missing.length) { console.error("Missing env vars:", missing.join(", ")); process.exit(1); }
if (process.env.JWT_SECRET.length < 32) { console.error("JWT_SECRET must be 32+ chars"); process.exit(1); }

const app    = require("./app");
const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: process.env.CLIENT_URL, methods: ["GET","POST","PATCH","DELETE"], credentials: true },
});
app.set("io", io);
require("./socket/socket")(io);

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB connected");
    const PORT = process.env.PORT || 5000;
    server.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
  })
  .catch((err) => { console.error("MongoDB error:", err.message); process.exit(1); });
