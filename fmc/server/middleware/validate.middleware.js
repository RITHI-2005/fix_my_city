const { body, validationResult } = require("express-validator");

// Reusable validation error responder
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: errors.array()[0].msg,
      errors: errors.array(),
    });
  }
  next();
};

const validateRegister = [
  body("name").trim().notEmpty().withMessage("Name is required")
    .isLength({ max: 100 }).withMessage("Name too long"),
  body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
  body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
  body("phone").optional().isMobilePhone().withMessage("Invalid phone number"),
  validate,
];

const validateLogin = [
  body("email").isEmail().withMessage("Valid email is required").normalizeEmail(),
  body("password").notEmpty().withMessage("Password is required"),
  validate,
];

const validateIssue = [
  body("title").trim().notEmpty().withMessage("Title is required")
    .isLength({ max: 200 }).withMessage("Title too long (max 200 chars)"),
  body("description").trim().notEmpty().withMessage("Description is required")
    .isLength({ max: 2000 }).withMessage("Description too long (max 2000 chars)"),
  body("category").isIn([
    "pothole","streetlight","garbage","water_leakage","fallen_tree","illegal_construction","other"
  ]).withMessage("Invalid category"),
  body("address").trim().notEmpty().withMessage("Address is required")
    .isLength({ max: 300 }).withMessage("Address too long"),
  body("lat").notEmpty().withMessage("Latitude is required")
    .isFloat({ min: -90, max: 90 }).withMessage("Invalid latitude"),
  body("lng").notEmpty().withMessage("Longitude is required")
    .isFloat({ min: -180, max: 180 }).withMessage("Invalid longitude"),
  body("severity").optional().isInt({ min: 1, max: 5 }).withMessage("Severity must be 1–5"),
  validate,
];

const validateStatus = [
  body("status").isIn(["assigned","in_progress","resolved","rejected"])
    .withMessage("Invalid status"),
  body("remarks").optional().isLength({ max: 1000 }).withMessage("Remarks too long"),
  validate,
];

const validateAssign = [
  body("workerId").notEmpty().withMessage("Worker ID is required")
    .isMongoId().withMessage("Invalid worker ID"),
  validate,
];

module.exports = {
  validateRegister,
  validateLogin,
  validateIssue,
  validateStatus,
  validateAssign,
};
