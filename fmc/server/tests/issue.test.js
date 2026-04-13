const request = require("supertest");
const mongoose = require("mongoose");
const app   = require("../app");
const User  = require("../models/User.model");
const Issue = require("../models/Issue.model");

let citizenToken, adminToken, workerToken;
let citizenId, workerId, issueId;

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI_TEST || "mongodb://localhost:27017/fixmycity_test");
  await User.deleteMany({});
  await Issue.deleteMany({});

  const citizen = await User.create({ name: "Citizen", email: "c@t.com", password: "pass1234", role: "citizen" });
  const admin   = await User.create({ name: "Admin",   email: "a@t.com", password: "pass1234", role: "admin" });
  const worker  = await User.create({ name: "Worker",  email: "w@t.com", password: "pass1234", role: "worker" });
  citizenId = citizen._id;
  workerId  = worker._id;

  const cRes = await request(app).post("/api/auth/login").send({ email: "c@t.com", password: "pass1234" });
  const aRes = await request(app).post("/api/auth/login").send({ email: "a@t.com", password: "pass1234" });
  const wRes = await request(app).post("/api/auth/login").send({ email: "w@t.com", password: "pass1234" });
  citizenToken = cRes.body.token;
  adminToken   = aRes.body.token;
  workerToken  = wRes.body.token;
});

afterAll(async () => { await mongoose.connection.close(); });

describe("POST /api/issues", () => {
  it("citizen can create an issue", async () => {
    const res = await request(app)
      .post("/api/issues")
      .set("Authorization", `Bearer ${citizenToken}`)
      .field("title", "Test Pothole")
      .field("description", "Big pothole on main road causing accidents")
      .field("category", "pothole")
      .field("address", "RS Puram Main Road")
      .field("lat", "11.0168")
      .field("lng", "76.9558")
      .field("severity", "3");
    expect(res.status).toBe(201);
    expect(res.body.title).toBe("Test Pothole");
    issueId = res.body._id;
  });

  it("worker cannot create an issue", async () => {
    const res = await request(app)
      .post("/api/issues")
      .set("Authorization", `Bearer ${workerToken}`)
      .field("title", "Test").field("description", "Test desc")
      .field("category", "pothole").field("address", "Test")
      .field("lat", "11.02").field("lng", "76.96");
    expect(res.status).toBe(403);
  });

  it("rejects issue without location", async () => {
    const res = await request(app)
      .post("/api/issues")
      .set("Authorization", `Bearer ${citizenToken}`)
      .field("title", "No location").field("description", "Missing coords")
      .field("category", "garbage").field("address", "Somewhere");
    expect(res.status).toBe(400);
  });
});

describe("GET /api/issues", () => {
  it("returns paginated issues", async () => {
    const res = await request(app)
      .get("/api/issues")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.issues)).toBe(true);
    expect(res.body.total).toBeGreaterThan(0);
  });

  it("filters by status", async () => {
    const res = await request(app)
      .get("/api/issues?status=pending")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    res.body.issues.forEach((i) => expect(i.status).toBe("pending"));
  });
});

describe("PATCH /api/issues/:id/upvote", () => {
  it("citizen can upvote an issue", async () => {
    const res = await request(app)
      .patch(`/api/issues/${issueId}/upvote`)
      .set("Authorization", `Bearer ${citizenToken}`);
    expect(res.status).toBe(200);
    expect(res.body.upvoteCount).toBeDefined();
  });
});

describe("PATCH /api/issues/:id/assign", () => {
  it("admin can assign issue to worker", async () => {
    const res = await request(app)
      .patch(`/api/issues/${issueId}/assign`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ workerId: workerId.toString() });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("assigned");
  });

  it("citizen cannot assign issues", async () => {
    const res = await request(app)
      .patch(`/api/issues/${issueId}/assign`)
      .set("Authorization", `Bearer ${citizenToken}`)
      .send({ workerId: workerId.toString() });
    expect(res.status).toBe(403);
  });
});

describe("PATCH /api/issues/:id/status", () => {
  it("worker can update their assigned issue", async () => {
    const res = await request(app)
      .patch(`/api/issues/${issueId}/status`)
      .set("Authorization", `Bearer ${workerToken}`)
      .send({ status: "in_progress", remarks: "Work started" });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("in_progress");
  });

  it("rejects invalid status", async () => {
    const res = await request(app)
      .patch(`/api/issues/${issueId}/status`)
      .set("Authorization", `Bearer ${workerToken}`)
      .send({ status: "flying" });
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/issues/:id", () => {
  it("citizen cannot delete non-pending issue", async () => {
    const res = await request(app)
      .delete(`/api/issues/${issueId}`)
      .set("Authorization", `Bearer ${citizenToken}`);
    expect(res.status).toBe(400);
  });
});
