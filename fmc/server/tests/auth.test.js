const request = require("supertest");
const mongoose = require("mongoose");
const app     = require("../app");
const User    = require("../models/User.model");

beforeAll(async () => {
  await mongoose.connect(process.env.MONGO_URI_TEST || "mongodb://localhost:27017/fixmycity_test");
  await User.deleteMany({});
});
afterAll(async () => { await mongoose.connection.close(); });

describe("POST /api/auth/register", () => {
  it("registers a citizen successfully", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Test Citizen", email: "citizen@test.com", password: "password123",
    });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe("citizen");
    expect(res.body.user.password).toBeUndefined();
  });

  it("rejects duplicate email", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Test Citizen", email: "citizen@test.com", password: "password123",
    });
    expect(res.status).toBe(400);
  });

  it("rejects short password", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Test", email: "test2@test.com", password: "abc",
    });
    expect(res.status).toBe(400);
  });

  it("rejects missing fields", async () => {
    const res = await request(app).post("/api/auth/register").send({ email: "x@x.com" });
    expect(res.status).toBe(400);
  });
});

describe("POST /api/auth/login", () => {
  it("logs in with correct credentials", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "citizen@test.com", password: "password123",
    });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe("citizen@test.com");
  });

  it("rejects wrong password", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "citizen@test.com", password: "wrongpassword",
    });
    expect(res.status).toBe(401);
  });

  it("rejects non-existent email", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "nobody@test.com", password: "password123",
    });
    expect(res.status).toBe(401);
  });

  it("rejects invalid email format", async () => {
    const res = await request(app).post("/api/auth/login").send({
      email: "notanemail", password: "password123",
    });
    expect(res.status).toBe(400);
  });
});

describe("GET /api/auth/me", () => {
  it("returns user when authenticated", async () => {
    const loginRes = await request(app).post("/api/auth/login").send({
      email: "citizen@test.com", password: "password123",
    });
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${loginRes.body.token}`);
    expect(res.status).toBe(200);
    expect(res.body.email).toBe("citizen@test.com");
  });

  it("rejects unauthenticated request", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });
});
