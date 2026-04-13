const nodemailer = require("nodemailer");

// Only create transporter if email credentials are configured
let transporter = null;

if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
  transporter = nodemailer.createTransport({
    service: process.env.EMAIL_SERVICE || "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

const EMAIL_TEMPLATES = {
  issue_assigned: (issue) => ({
    subject: `[FixMyCity] Issue Assigned: "${issue.title}"`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <div style="background:#0369a1;padding:20px;border-radius:8px 8px 0 0">
          <h2 style="color:white;margin:0">🏙️ FixMyCity</h2>
        </div>
        <div style="padding:24px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px">
          <h3 style="color:#1e293b">Your issue has been assigned to a field worker</h3>
          <p style="color:#475569"><strong>Issue:</strong> ${issue.title}</p>
          <p style="color:#475569"><strong>Address:</strong> ${issue.address}</p>
          <p style="color:#475569"><strong>Status:</strong> Assigned</p>
          <p style="color:#94a3b8;font-size:12px">You will be notified when work begins and when the issue is resolved.</p>
        </div>
      </div>`,
  }),
  issue_resolved: (issue) => ({
    subject: `[FixMyCity] Issue Resolved: "${issue.title}"`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <div style="background:#059669;padding:20px;border-radius:8px 8px 0 0">
          <h2 style="color:white;margin:0">🏙️ FixMyCity</h2>
        </div>
        <div style="padding:24px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px">
          <h3 style="color:#1e293b">✅ Your issue has been resolved!</h3>
          <p style="color:#475569"><strong>Issue:</strong> ${issue.title}</p>
          <p style="color:#475569"><strong>Address:</strong> ${issue.address}</p>
          ${issue.remarks ? `<p style="color:#475569"><strong>Worker notes:</strong> ${issue.remarks}</p>` : ""}
          <p style="color:#94a3b8;font-size:12px">Thank you for helping improve your city!</p>
        </div>
      </div>`,
  }),
  status_update: (issue) => ({
    subject: `[FixMyCity] Issue Update: "${issue.title}"`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <div style="background:#0369a1;padding:20px;border-radius:8px 8px 0 0">
          <h2 style="color:white;margin:0">🏙️ FixMyCity</h2>
        </div>
        <div style="padding:24px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 8px 8px">
          <h3 style="color:#1e293b">Your issue status has been updated</h3>
          <p style="color:#475569"><strong>Issue:</strong> ${issue.title}</p>
          <p style="color:#475569"><strong>New Status:</strong> ${issue.status.replace("_"," ")}</p>
        </div>
      </div>`,
  }),
};

/**
 * Send email notification if email is configured.
 * Silently skips if EMAIL_USER/EMAIL_PASS not set (email is optional).
 */
const sendEmail = async ({ to, type, issue }) => {
  if (!transporter || !to) return; // email not configured — skip silently

  try {
    const template = EMAIL_TEMPLATES[type]?.(issue);
    if (!template) return;

    await transporter.sendMail({
      from: `"FixMyCity" <${process.env.EMAIL_USER}>`,
      to,
      subject: template.subject,
      html: template.html,
    });
  } catch (err) {
    // Email failure should never break the main flow
    console.warn("Email send failed (non-critical):", err.message);
  }
};

module.exports = { sendEmail };
