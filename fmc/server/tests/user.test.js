const request = require("supertest");
const mongoose = require("mongoose");
const app  = require("../app");
const User = require("../models/User.model");

let adminToken, citizenToken;

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI_TEST || "mongodb://localhost:27017/fixmycity_test");
  await User.deleteMany({});
  await User.create({ name: "Admin", email: "admin@t.com", password: "pass1234", role: "admin" });
  await User.create({ name: "Citizen", email: "citizen@t.com", password: "pass1234", role: "citizen" });

  const aRes = await request(app).post("/api/auth/login").send({ email: "admin@t.com",   password: "pass1234" });
  const cRes = await request(app).post("/api/auth/login").send({ email: "citizen@t.com", password: "pass1234" });
  adminToken   = aRes.body.token;
  citizenToken = cRes.body.token;
});
afterAll(async () => { await mongoose.connection.close(); });

describe("POST /api/users (admin creates accounts)", () => {
  it("admin can create worker", async () => {
    const res = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Worker", email: "worker@t.com", password: "pass1234", role: "worker", zone: "Ward 1" });
    expect(res.status).toBe(201);
    expect(res.body.role).toBe("worker");
    expect(res.body.password).toBeUndefined();
  });

  it("citizen cannot create accounts", async () => {
    const res = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${citizenToken}`)
      .send({ name: "Hacker", email: "hacker@t.com", password: "pass1234", role: "admin" });
    expect(res.status).toBe(403);
  });

  it("rejects weak password", async () => {
    const res = await request(app)
      .post("/api/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Worker2", email: "w2@t.com", password: "abc", role: "worker" });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/users/workers", () => {
  it("admin can list workers", async () => {
    const res = await request(app)
      .get("/api/users/workers")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    res.body.forEach((w) => expect(w.password).toBeUndefined());
  });

  it("citizen cannot list workers", async () => {
    const res = await request(app)
      .get("/api/users/workers")
      .set("Authorization", `Bearer ${citizenToken}`);
    expect(res.status).toBe(403);
  });
});

describe("PATCH /api/users/:id/toggle", () => {
  it("admin can toggle worker status", async () => {
    const workersRes = await request(app)
      .get("/api/users/workers")
      .set("Authorization", `Bearer ${adminToken}`);
    const worker = workersRes.body[0];
    const res = await request(app)
      .patch(`/api/users/${worker._id}/toggle`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.isActive).toBe(!worker.isActive);
  });
});
