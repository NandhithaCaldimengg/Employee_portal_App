// server.js
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const dotenv = require("dotenv");
const path = require("path");
const os = require("os");
const connectDB = require("./config/database");
const Attendance = require("./models/Attendance");
const crypto = require("crypto");
const uuidv4 = () => crypto.randomUUID();
const https = require("https");
const http = require("http");
const axios = require("axios");
const payrollRoutes = require("./routes/payroll");
const monthlyPayrollRoutes = require("./routes/monthlyPayroll");
const loanRoutes = require("./routes/loan.routes");

// Load environment variables
dotenv.config({ path: path.join(__dirname, ".env") });

// Connect to MongoDB
connectDB();

const app = express();

// --------------------- MIDDLEWARE --------------------- //
app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

const { globalSanitizationAndSecurity } = require("./middleware/sanitization");
app.use(globalSanitizationAndSecurity);

const defaultUploadRoot = path.join(__dirname, "uploads");
const fs = require("fs");
if (!fs.existsSync(defaultUploadRoot)) fs.mkdirSync(defaultUploadRoot, { recursive: true });
const supportUploadRoot = path.join(defaultUploadRoot, "support-tickets");
if (!fs.existsSync(supportUploadRoot)) fs.mkdirSync(supportUploadRoot, { recursive: true });

app.use("/uploads", express.static(defaultUploadRoot));

const marriageAllowanceUploadRoot =
  process.env.MARRIAGE_ALLOWANCE_UPLOAD_ROOT ||
  (process.env.NODE_ENV === "production"
    ? defaultUploadRoot
    : path.join(os.tmpdir(), "employee-react-uploads"));

if (marriageAllowanceUploadRoot !== defaultUploadRoot) {
  app.use("/uploads", express.static(marriageAllowanceUploadRoot));
}
const upload = multer(); // optional for file uploads

// --------------------- API ROUTES --------------------- //
app.use("/api/auth", require("./routes/auth"));
app.use("/api/employees", require("./routes/employees"));
app.use("/api/mail", require("./routes/mail.routes"));
app.use("/api/timesheets", require("./routes/timesheets"));
app.use("/api/projects", require("./routes/projectRoutes"));
app.use("/api/allocations", require("./routes/allocationRoutes"));
app.use("/api/teams", require("./routes/teamRoutes"));
app.use("/api/leaves", require("./routes/leaves"));
// Policies Routes
app.use("/api/policies", require("./routes/policies"));

// Hikvision Access Routes
app.use("/api/access", require("./routes/accessRoutes"));

// Timesheet History Route
app.use("/api/timesheet-history", require("./routes/timesheetHistory"));

// Attendance Routes
app.use("/api/attendance", require("./routes/attendance"));

// Attendance Approval Routes
app.use("/api/attendance-approval", require("./routes/attendanceApproval"));

// ⭐ NEW: Admin Timesheet Routes
app.use("/api/admin-timesheet", require("./routes/admintimesheetRoutes"));

app.use("/api/leave", require("./routes/leaveRoutes"));

app.use("/api/mail", require("./routes/mail.routes"));
app.use("/api/compensation", require("./routes/compensationRoutes"));
app.use("/api/monthly-payroll", monthlyPayrollRoutes);
app.use("/api/loans", loanRoutes);
app.use("/api/referral-bonuses", require("./routes/referralBonusRoutes"));
app.use("/api/holiday-allowances", require("./routes/holidayAllowanceRoutes"));
app.use("/api/holiday-working-requests", require("./routes/holidayWorkingRequestRoutes"));
app.use("/api/regional-holidays", require("./routes/regionalHolidayRoutes"));
app.use("/api/office-holidays", require("./routes/officeHolidayRoutes"));
app.use("/api/insurance", require("./routes/insurance"));
app.use("/api/insurance-claims", require("./routes/insuranceClaims"));
app.use("/api/marriage-allowances", require("./routes/marriageAllowanceRoutes"));
app.use("/api", require("./routes/promotionRoutes"));


// Announcements Routes
app.use("/api/announcements", require("./routes/announcementRoutes"));

// Induction Program Routes
app.use("/api/induction", require("./routes/inductionRoutes"));

// Expenditure Management Routes
app.use("/api/expenditure", require("./routes/expenditureRoutes"));

// Internship Routes
app.use("/api/interns", require("./routes/internship"));

// Resume Repository Routes
app.use("/api/resumes", require("./routes/resume"));

// Exit Formalities Routes
app.use("/api/exit-formalities", require("./routes/exitFormalities"));

// Asset Management Routes
app.use("/api/assets", require("./routes/assetRoutes"));

// Rewards Routes
app.use("/api/rewards", require("./routes/rewards"));

// Performance Routes
app.use("/api/performance", require("./routes/performanceRoutes"));
app.use("/api/performance/team-appraisals", require("./routes/teamAppraisalRoutes"));
app.use("/api/performance/reviewer", require("./routes/reviewerRoutes"));
app.use("/api/performance/director", require("./routes/directorRoutes"));
app.use("/api/performance/increment-master", require("./routes/incrementRoutes"));
app.use("/api/performance/increment-summary", require("./routes/incrementSummaryRoutes"));
const appraisalAttributeRoutes = require("./routes/appraisalAttributeRoutes");
app.use("/api/performance/attributes", appraisalAttributeRoutes);
app.use("/api/performance-pay", require("./routes/performancePayRoutes"));

// ⭐ Specific history route MUST come before generic :id routes if sharing base path
app.use("/api/payroll", require("./routes/payrollHistoryRoutes"));
app.use("/api/payroll", require("./routes/payrollFYRoutes"));
app.use("/api/payroll", payrollRoutes);

app.use("/api/special-permissions", require("./routes/specialPermissions"));
app.use("/api/celebrations", require("./routes/celebrationRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/support", require("./routes/supportRoutes"));
app.use("/api/conference-bookings", require("./routes/conferenceBookingRoutes"));
app.use("/api/extensions", require("./routes/extensionRoutes"));
app.use("/api/document-templates", require("./routes/documentTemplateRoutes"));
app.use("/api/contact-diary", require("./routes/contactDiaryRoutes"));


// Base Route
app.get("/", (req, res) => {
  res.json({ message: "Caldim Employees API is running successfully \uD83D\uDE80" });
});

// --------------------- HIKVISION SECURITY HELPERS --------------------- //
function md5Base64(data) {
  return crypto.createHash("md5").update(data, "utf8").digest("base64");
}

function hmacSha256Base64(secret, data) {
  return crypto.createHmac("sha256", secret).update(data, "utf8").digest("base64");
}

/**
 * Hikvision Proxy Handler
 * Handles encryption, signing, and API communication
 */
async function hikProxy(bodyObj = {}, uri = "/artemis/api/attendance/v1/report") {
  const bodyString = JSON.stringify(bodyObj);

  const timestamp = `${Date.now()}`;
  const nonce = uuidv4();
  const method = "POST";
  const accept = "application/json";
  const contentType = "application/json";
  const contentMD5 = md5Base64(bodyString);

  const canonicalHeaders =
    `x-ca-key:${process.env.HIK_KEY}\n` +
    `x-ca-nonce:${nonce}\n` +
    `x-ca-timestamp:${timestamp}`;

  const stringToSign =
    `${method}\n${accept}\n${contentMD5}\n${contentType}\n${canonicalHeaders}\n${uri}`;

  const signature = hmacSha256Base64(process.env.HIK_SECRET, stringToSign);

  const headers = {
    Accept: accept,
    "Content-Type": contentType,
    "Content-MD5": contentMD5,
    "x-ca-key": process.env.HIK_KEY,
    "x-ca-timestamp": timestamp,
    "x-ca-nonce": nonce,
    "x-ca-signature-headers": "x-ca-key,x-ca-nonce,x-ca-timestamp",
    "x-ca-signature": signature
  };

  const url = `${process.env.HIK_HOST}${uri}`;

  const agent = url.startsWith("https://")
    ? new https.Agent({ rejectUnauthorized: false }) // ignore cert issues
    : new http.Agent({ keepAlive: true });

  const response = await axios.post(url, bodyString, {
    headers,
    timeout: 30000,
    httpAgent: agent,
    httpsAgent: agent
  });

  return response.data;
}

// --------------------- HIKVISION ATTENDANCE ROUTE --------------------- //
app.post("/api/hikvision/attendance", async (req, res) => {
  try {
    const body = req.body; // React UI sends formatted body

    console.log("HIK REQUEST BODY:", JSON.stringify(body, null, 2));

    const data = await hikProxy(body);

    // --- AUTO-SAVE / REWRITE TO DB LOGIC ---
    try {
      if (data && data.data && data.data.record) {
        const records = data.data.record;
        console.log(`Processing ${records.length} records for auto-save...`);

        let savedCount = 0;

        for (const item of records) {
          const personInfo = item.personInfo || {};
          const attendanceInfo = item.attendanceBaseInfo || {};

          if (!personInfo.personCode) continue;

          const personName = personInfo.givenName || personInfo.name || personInfo.personName || "Unknown";
          const durationSec = Number(item.allDurationTime) || Number(item.normalInfo?.durationTime) || 0;

          // 1. Process Check-IN
          if (attendanceInfo.beginTime) {
            const checkInTime = new Date(attendanceInfo.beginTime);
            await Attendance.findOneAndUpdate(
              {
                employeeId: personInfo.personCode,
                punchTime: checkInTime
              },
              {
                $set: {
                  name: personName,
                  direction: "in",
                  source: "hikvision",
                  correspondingInTime: null,
                  workDurationSeconds: durationSec > 0 ? durationSec : undefined
                }
              },
              { upsert: true, new: true }
            );
            savedCount++;
          }

          // 2. Process Check-OUT
          if (attendanceInfo.endTime) {
            const checkOutTime = new Date(attendanceInfo.endTime);
            await Attendance.findOneAndUpdate(
              {
                employeeId: personInfo.personCode,
                punchTime: checkOutTime
              },
              {
                $set: {
                  name: personName,
                  direction: "out",
                  source: "hikvision",
                  correspondingInTime: null,
                  workDurationSeconds: durationSec > 0 ? durationSec : undefined
                }
              },
              { upsert: true, new: true }
            );
            savedCount++;
          }
        }
        console.log(`\u2705 Auto-saved/Rewrote ${savedCount} punch records to DB.`);
      }
    } catch (dbError) {
      console.error("Error auto-saving attendance to DB:", dbError.message);
      // Don't fail the request if DB save fails, just log it
    }
    // ---------------------------------------

    res.json({ ok: true, data });

  } catch (err) {
    console.error("Hikvision Proxy Error:", err.message);
    res.status(500).json({ ok: false, error: err.message });
  }
});

//--------zoho email-----//
app.get("/zoho/callback", (req, res) => {
  res.send("Zoho OAuth successful. You can close this tab.");
});

// --------------------- 404 NOT FOUND HANDLER --------------------- //
app.use((req, res, next) => {
  res.status(404).json({ success: false, message: "Not Found: The requested endpoint does not exist" });
});

// --------------------- ERROR HANDLER --------------------- //
app.use((err, req, res, next) => {
  console.error("Server Error:", err.stack);

  // Mongoose Duplicate Key Error (11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || "field";
    return res.status(400).json({
      success: false,
      message: `Duplicate request or value: ${field} already exists`
    });
  }

  // Mongoose CastError (e.g. Invalid ObjectId)
  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: `Invalid format for field: ${err.path || "id"}`
    });
  }

  // Mongoose Validation Error
  if (err.name === "ValidationError") {
    const messages = Object.values(err.errors || {}).map(val => val.message);
    return res.status(422).json({
      success: false,
      message: "Validation Failed",
      errors: messages
    });
  }

  // JWT or Auth Errors
  if (err.name === "UnauthorizedError" || err.message === "Unauthorized" || err.message === "Invalid token") {
    return res.status(401).json({ success: false, message: "Unauthorized: Access token is missing or invalid" });
  }
  if (err.name === "ForbiddenError" || err.message === "Forbidden") {
    return res.status(403).json({ success: false, message: "Forbidden: You do not have permission to perform this action" });
  }

  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    success: false,
    message: err.message || "Internal Server Error"
  });
});

// --------------------- CRON JOBS --------------------- //
const setupTimesheetReminder = require("./cron/timesheetReminder");
const setupLeaveBalanceSync = require("./cron/leaveBalanceSync");
const setupAppraisalEffectSync = require("./cron/appraisalEffectSync");
const setupReferralBonusSync = require("./cron/referralBonusCron");

setupTimesheetReminder();
setupLeaveBalanceSync();
setupAppraisalEffectSync();
setupReferralBonusSync();

// --------------------- START SERVER --------------------- //
const PORT = process.env.PORT || 5003;
app.listen(PORT, () => {
  console.log(`\u2705 Server running on port ${PORT}`);
});
