// Maps raw server/network errors to friendly user-facing messages
const ERROR_MAP = {
  "Network Error":                   "Unable to connect to the server. Please check your internet connection.",
  "timeout":                         "The request timed out. Please try again.",
  "Invalid email or password":       "Incorrect email or password. Please try again.",
  "Email already registered":        "This email is already registered. Try logging in instead.",
  "Email already in use":            "This email is already in use.",
  "JWT_SECRET":                      "Server configuration error. Please contact support.",
  "Cast to ObjectId failed":         "Invalid request. Please refresh and try again.",
  "ValidationError":                 "Please check your input and try again.",
  "duplicate key":                   "This record already exists.",
  "Too many":                        "Too many attempts. Please wait a few minutes before trying again.",
  "You cannot upvote your own":      "You cannot upvote your own issue.",
  "Cannot delete an issue":          "This issue is already being worked on and cannot be deleted.",
  "You can only update issues":      "You can only update issues that are assigned to you.",
  "similar issue already exists":    "A similar issue was already reported nearby. Please upvote it instead.",
  "At least one photo":              "Please upload at least one photo of the issue.",
  "must be at least 6":              "Password must be at least 6 characters long.",
  "Invalid worker":                  "Please select a valid field worker.",
  "You can only rate resolved":      "You can only rate issues that have been resolved.",
  "You can only rate your own":      "You can only rate your own issues.",
};

export function friendlyError(err) {
  if (!err) return "Something went wrong. Please try again.";

  const msg = err?.response?.data?.message || err?.message || String(err);

  for (const [key, friendly] of Object.entries(ERROR_MAP)) {
    if (msg.toLowerCase().includes(key.toLowerCase())) return friendly;
  }

  // If it's a 5xx, hide the technical details
  if (err?.response?.status >= 500) return "A server error occurred. Please try again shortly.";

  // If it's a 404
  if (err?.response?.status === 404) return "The requested item was not found.";

  // Otherwise return the message but sanitize it
  return msg.length > 120 ? "Something went wrong. Please try again." : msg;
}
