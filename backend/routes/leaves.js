const express = require('express');
const auth = require('../middleware/auth');
const checkActiveEmployee = require('../middleware/checkActiveEmployee');
const LeaveApplication = require('../models/LeaveApplication');
const Employee = require('../models/Employee');
const RegionalHoliday = require('../models/RegionalHoliday');
const LeaveBalance = require('../models/LeaveBalance');
const Timesheet = require('../models/Timesheet');
const User = require('../models/User');
const Team = require('../models/Team');
const Notification = require('../models/Notification');
const notificationService = require('../services/notificationService');
const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');
const { monthsBetween, calcBalanceForEmployee, mergeBalances, runMonthlyAllocation, recordTransaction, calculateLeaveSplit, getPendingDeductions, applyLeaveDeduction, applyLeaveToLedger, reverseLeaveFromLedger, getEmployeeCurrentBalances } = require('../services/leaveService');
const EmployeeLeavePolicy = require('../models/EmployeeLeavePolicy');
const EmployeeLeaveLedger = require('../models/EmployeeLeaveLedger');
const LeaveAdjustmentLog = require('../models/LeaveAdjustmentLog');
const LeaveLedger = require('../models/LeaveLedger');
const LeaveAllocationLog = require('../models/LeaveAllocationLog');
const multer = require('multer');
const { validateLeaveApply } = require('../middleware/validation');
const { isExcludedFromLeave, getLeaveExclusionMongoFilter } = require('../config/payrollLeaveExclusions');

const router = express.Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const REGIONAL_HOLIDAY_TYPE = 'REGIONAL_HOLIDAY';

function toUtcDayRange(dateInput) {
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return null;
  const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0));
  return { start, end };
}

function isDasSoftwareDivision(div) {
  if (!div) return false;
  const clean = String(div).replace(/[\s()_-]/g, '').toLowerCase();
  return clean === 'dassoftware' || clean === 'das' || clean.includes('das');
}

function normalizeLeaveType(value) {
  return String(value || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
}

async function getTeamManagementAssignmentSets(userEmployeeId) {
  const teams = await Team.find({})
    .select('leaderEmployeeId members')
    .lean();

  const allAssigned = new Set();
  const mine = new Set();

  for (const t of teams) {
    const members = Array.isArray(t.members) ? t.members : [];
    for (const m of members) {
      if (!m) continue;
      allAssigned.add(m);
      if (userEmployeeId && t.leaderEmployeeId === userEmployeeId) {
        mine.add(m);
      }
    }
  }

  // Also include direct reports where user is appraiser, reviewer, or reporting manager
  if (userEmployeeId) {
    try {
      const userEmp = await Employee.findOne({ employeeId: userEmployeeId }).select('name').lean();
      const query = {
        $or: [
          { reportingManagerId: userEmployeeId },
          { leaderEmployeeId: userEmployeeId }
        ]
      };
      if (userEmp?.name) {
        query.$or.push({ appraiser: userEmp.name });
        query.$or.push({ reviewer: userEmp.name });
      }
      const directReports = await Employee.find(query).select('employeeId').lean();
      for (const dr of directReports) {
        if (dr.employeeId) {
          mine.add(dr.employeeId);
          allAssigned.add(dr.employeeId);
        }
      }
    } catch (e) {
      console.error('Error fetching direct reports for assignment sets:', e);
    }
  }

  return {
    allAssignedMemberIds: Array.from(allAssigned),
    myAssignedMemberIds: Array.from(mine)
  };
}

async function isUserDeliveryManager(reqUser) {
  if (!reqUser) return false;
  const role = String(reqUser.role || '').toLowerCase();
  if (role === 'deliverymanager' || role === 'delivery_manager') return true;
  let designation = String(reqUser.designation || '').toLowerCase();
  if (designation.includes('delivery manager')) return true;
  if (reqUser.employeeId) {
    const emp = await Employee.findOne({ employeeId: reqUser.employeeId }).select('designation').lean();
    if (emp && String(emp.designation || '').toLowerCase().includes('delivery manager')) {
      return true;
    }
  }
  return false;
}

const mailer = nodemailer.createTransport({
  host: process.env.SMTP_HOST || process.env.EMAIL_HOST,
  port: Number(process.env.SMTP_PORT || process.env.EMAIL_PORT) || 465,
  secure: Number(process.env.SMTP_PORT || process.env.EMAIL_PORT || 465) === 465,
  auth: {
    user: process.env.SMTP_USER || process.env.EMAIL_USER,
    pass: process.env.SMTP_PASS || process.env.EMAIL_PASS
  }
});

async function getProjectManagerRecipients(division, location) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const roleRegex = /project\s*manager/i;
  const empPMs = await Employee.find({
    division: division || '',
    location: location || '',
    $or: [
      { role: { $regex: roleRegex } },
      { designation: { $regex: roleRegex } },
      { position: { $regex: roleRegex } }
    ]
  }).select('email employeeId');
  const empEmails = empPMs.map(e => e?.email).filter(e => e && emailRegex.test(e));
  const empIds = empPMs.map(e => e.employeeId).filter(Boolean);
  const userPMs = await User.find({ role: 'projectmanager', employeeId: { $in: empIds } }).select('email');
  const userEmails = userPMs.map(u => u?.email).filter(e => e && emailRegex.test(e));
  return Array.from(new Set([...empEmails, ...userEmails]));
}

async function getHrRecipients(employeeProfile) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const isHosur = String(employeeProfile?.location || '').trim().toLowerCase() === 'hosur';
  if (isHosur) {
    const admin = await User.findOne({ role: 'admin', employeeId: 'CDE025' }).select('email');
    const email = admin?.email;
    return email && emailRegex.test(email) ? [email] : [];
  }
  const admins = await User.find({ role: 'admin' }).select('email');
  const emails = admins.map(u => u.email).filter(e => e && emailRegex.test(e));
  return Array.from(new Set(emails));
}

async function getAdminAndPMUserIds(employeeProfile) {
  const recipientIds = new Set();
  try {
    // 1. Get Admins
    const isHosur = String(employeeProfile?.location || '').trim().toLowerCase() === 'hosur';
    if (isHosur) {
      const admin = await User.findOne({ role: 'admin', employeeId: 'CDE025' }).select('_id');
      if (admin) recipientIds.add(admin._id.toString());
    } else {
      const admins = await User.find({ role: 'admin' }).select('_id');
      admins.forEach(u => recipientIds.add(u._id.toString()));
    }

    // 2. Get Project Managers
    const division = employeeProfile?.division;
    const location = employeeProfile?.location;

    const roleRegex = /project\s*manager/i;
    const empPMs = await Employee.find({
      division: division || '',
      location: location || '',
      $or: [
        { role: { $regex: roleRegex } },
        { designation: { $regex: roleRegex } },
        { position: { $regex: roleRegex } }
      ]
    }).select('employeeId');

    const empIds = empPMs.map(e => e.employeeId).filter(Boolean);

    if (empIds.length > 0) {
      const userPMs = await User.find({
        $or: [
          { role: 'projectmanager', employeeId: { $in: empIds } },
          { role: 'project_manager', employeeId: { $in: empIds } }
        ]
      }).select('_id');
      userPMs.forEach(u => recipientIds.add(u._id.toString()));
    }
  } catch (err) {
    console.error('Error finding notification recipients:', err);
  }
  return Array.from(recipientIds);
}

async function sendLeaveSubmissionEmail(createdDoc, user, employeeProfile) {
  try {
    const pmRecipients = await getProjectManagerRecipients(employeeProfile?.division, employeeProfile?.location);
    const hrRecipients = await getHrRecipients(employeeProfile || {});
    const recipients = Array.from(new Set([...(pmRecipients || []), ...(hrRecipients || [])]));
    if (!recipients.length) return { success: false, error: 'No recipients' };
    const from = process.env.SMTP_FROM || process.env.SMTP_USER || process.env.EMAIL_USER;
    const subject = `Leave Request Submitted: ${createdDoc.employeeName} (${employeeProfile?.division || '-'})`;
    const start = new Date(createdDoc.startDate).toISOString().split('T')[0];
    const end = new Date(createdDoc.endDate).toISOString().split('T')[0];
    const baseUrl = process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 5003}`;
    const results = [];
    for (const to of recipients) {
      const approveToken = jwt.sign({ leaveId: createdDoc._id, action: 'Approved', email: to }, process.env.JWT_SECRET, { expiresIn: '48h' });
      const rejectToken = jwt.sign({ leaveId: createdDoc._id, action: 'Rejected', email: to }, process.env.JWT_SECRET, { expiresIn: '48h' });
      const approveLink = `${baseUrl}/api/leaves/email-action?token=${approveToken}`;
      const rejectLink = `${baseUrl}/api/leaves/email-action?token=${rejectToken}`;
      const html = `
        <div style="font-family:Arial,sans-serif;line-height:1.6;padding:20px;max-width:700px;margin:0 auto;border:1px solid #e0e0e0;border-radius:8px;">
          <h2 style="color:#333;margin:0 0 16px 0;padding-bottom:8px;border-bottom:2px solid #4F46E5;">Leave Request Submitted</h2>
          <table style="width:100%;border-collapse:collapse;">
            <tr><td style="padding:8px 0;color:#666;"><strong>Employee:</strong></td><td style="padding:8px 0;color:#333;">${createdDoc.employeeName} (${createdDoc.employeeId || '-'})</td></tr>
            <tr><td style="padding:8px 0;color:#666;"><strong>Division:</strong></td><td style="padding:8px 0;color:#333;">${employeeProfile?.division || '-'}</td></tr>
            <tr><td style="padding:8px 0;color:#666;"><strong>Location:</strong></td><td style="padding:8px 0;color:#333;">${employeeProfile?.location || createdDoc.location || '-'}</td></tr>
            <tr><td style="padding:8px 0;color:#666;"><strong>Leave Type:</strong></td><td style="padding:8px 0;color:#333;">${createdDoc.leaveType}</td></tr>
            <tr><td style="padding:8px 0;color:#666;"><strong>Day Type:</strong></td><td style="padding:8px 0;color:#333;">${createdDoc.dayType}</td></tr>
            <tr><td style="padding:8px 0;color:#666;"><strong>Period:</strong></td><td style="padding:8px 0;color:#333;">${start} to ${end}</td></tr>
            <tr><td style="padding:8px 0;color:#666;"><strong>Total Days:</strong></td><td style="padding:8px 0;color:#333;">${createdDoc.totalDays}</td></tr>
            <tr><td style="padding:8px 0;color:#666;"><strong>Reason:</strong></td><td style="padding:8px 0;color:#333;">${createdDoc.reason || '-'}</td></tr>
          </table>
          <div style="margin-top:16px;">
            <a href="${approveLink}" style="display:inline-block;margin-right:10px;background:#16a34a;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;">Approve</a>
            <a href="${rejectLink}" style="display:inline-block;background:#dc2626;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;">Reject</a>
          </div>
          <div style="margin-top:10px;color:#6b7280;font-size:12px;">Links expire in 48 hours</div>
        </div>
      `;
      const info = await mailer.sendMail({ from: `"Leave System" <${from}>`, to, subject, html });
      results.push({ to, messageId: info.messageId });
    }
    return { success: true, sent: results };
  } catch (e) {
    return { success: false, error: e?.message || String(e) };
  }
}

async function getEmployeeEmailForLeave(leaveDoc) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (leaveDoc?.employeeId) {
    const emp = await Employee.findOne({ employeeId: leaveDoc.employeeId }).select('email');
    if (emp?.email && emailRegex.test(emp.email)) return emp.email;
  }
  if (leaveDoc?.userId) {
    const user = await User.findOne({ _id: leaveDoc.userId }).select('email');
    if (user?.email && emailRegex.test(user.email)) return user.email;
  }
  return '';
}

async function sendLeaveStatusEmail(updatedDoc) {
  try {
    const to = await getEmployeeEmailForLeave(updatedDoc);
    if (!to) return { success: false, error: 'No employee email' };
    const from = process.env.SMTP_FROM || process.env.SMTP_USER || process.env.EMAIL_USER;
    const status = updatedDoc.status;
    const subject = `Leave ${status}: ${updatedDoc.employeeName}`;
    const start = new Date(updatedDoc.startDate).toISOString().split('T')[0];
    const end = new Date(updatedDoc.endDate).toISOString().split('T')[0];
    let empProfile = null;
    if (updatedDoc.employeeId) {
      empProfile = await Employee.findOne({ employeeId: updatedDoc.employeeId }).select('division location');
    }
    const division = empProfile?.division || '-';
    const location = updatedDoc.location || empProfile?.location || '-';
    const html = `
      <div style="font-family:Arial,sans-serif;line-height:1.6;padding:20px;max-width:700px;margin:0 auto;border:1px solid #e0e0e0;border-radius:8px;">
        <h2 style="color:#333;margin:0 0 16px 0;padding-bottom:8px;border-bottom:2px solid #4F46E5;">Leave ${status}</h2>
        ${status === 'Rejected' ? `<p style="color:#b91c1c;"><strong>Reason:</strong> ${updatedDoc.rejectionReason || '-'}</p>` : ''}
        <table style="width:100%;border-collapse:collapse;margin-top:12px;">
          <tr><td style="padding:8px 0;color:#666;"><strong>Employee:</strong></td><td style="padding:8px 0;color:#333;">${updatedDoc.employeeName} (${updatedDoc.employeeId || '-'})</td></tr>
          <tr><td style="padding:8px 0;color:#666;"><strong>Division:</strong></td><td style="padding:8px 0;color:#333;">${division}</td></tr>
          <tr><td style="padding:8px 0;color:#666;"><strong>Location:</strong></td><td style="padding:8px 0;color:#333;">${location}</td></tr>
          <tr><td style="padding:8px 0;color:#666;"><strong>Leave Type:</strong></td><td style="padding:8px 0;color:#333;">${updatedDoc.leaveType}</td></tr>
          <tr><td style="padding:8px 0;color:#666;"><strong>Day Type:</strong></td><td style="padding:8px 0;color:#333;">${updatedDoc.dayType}</td></tr>
          <tr><td style="padding:8px 0;color:#666;"><strong>Period:</strong></td><td style="padding:8px 0;color:#333;">${start} to ${end}</td></tr>
          <tr><td style="padding:8px 0;color:#666;"><strong>Total Days:</strong></td><td style="padding:8px 0;color:#333;">${updatedDoc.totalDays}</td></tr>
        </table>
      </div>
    `;
    const info = await mailer.sendMail({ from: `"Leave System" <${from}>`, to, subject, html });
    return { success: true, messageId: info.messageId };
  } catch (e) {
    return { success: false, error: e?.message || String(e) };
  }
}

function getMonday(d) {
  const date = new Date(d);
  const day = date.getUTCDay();
  const diff = date.getUTCDate() - day + (day === 0 ? -6 : 1);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), diff));
}

// Helper function to get locked days for user in a week
async function getLockedDaysForUser(userId, weekStartDate, weekEndDate) {
  try {
    const weekStart = new Date(weekStartDate);
    const weekEnd = new Date(weekEndDate);

    const approvedLeaves = await LeaveApplication.find({
      userId: userId,
      status: 'Approved',
      $or: [
        { startDate: { $gte: weekStart, $lte: weekEnd } },
        { endDate: { $gte: weekStart, $lte: weekEnd } },
        { startDate: { $lte: weekStart }, endDate: { $gte: weekEnd } }
      ]
    });

    const lockedDays = [false, false, false, false, false, false, false];

    approvedLeaves.forEach(leave => {
      const start = new Date(leave.startDate);
      const end = new Date(leave.endDate);

      // Loop through each day of the week
      for (let i = 0; i < 7; i++) {
        const currentDate = new Date(weekStart);
        currentDate.setDate(currentDate.getDate() + i);

        // Check if currentDate is within leave period
        if (currentDate >= start && currentDate <= end) {
          lockedDays[i] = true;
        }
      }
    });

    return lockedDays;
  } catch (error) {
    console.error("Error getting locked days:", error);
    return [false, false, false, false, false, false, false];
  }
}

async function syncTimesheetWithLeave(leaveApp) {
  const startDate = new Date(leaveApp.startDate);
  const endDate = new Date(leaveApp.endDate);
  const userId = leaveApp.userId;

  // Initialize loopDate to UTC midnight
  let loopDate = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate()));

  // Initialize endDateTime to UTC midnight
  const endDateTime = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate()));

  // Cache timesheets to avoid repeated DB calls for same week
  const timesheetCache = {};

  while (loopDate <= endDateTime) {
    const weekStart = getMonday(loopDate);
    const weekStartStr = weekStart.toISOString();

    let timesheet;

    if (timesheetCache[weekStartStr]) {
      timesheet = timesheetCache[weekStartStr];
    } else {
      // weekEnd should be Sunday midnight UTC
      const weekEnd = new Date(weekStart);
      weekEnd.setUTCDate(weekStart.getUTCDate() + 6);

      timesheet = await Timesheet.findOne({
        userId: userId,
        weekStartDate: weekStart,
        weekEndDate: weekEnd
      });

      if (!timesheet) {
        console.log("Timesheet not found, creating new one.");
        if (leaveApp.status !== 'Approved') {
          // If not approving and timesheet doesn't exist, nothing to do for this week
          loopDate.setUTCDate(loopDate.getUTCDate() + 1);
          continue;
        }
        timesheet = new Timesheet({
          userId: userId,
          employeeId: leaveApp.employeeId,
          employeeName: leaveApp.employeeName,
          weekStartDate: weekStart,
          weekEndDate: weekEnd,
          entries: [],
          status: 'Draft'
        });
      } else {
        console.log("Timesheet found:", timesheet._id);
        // Ensure employee details are present
        if (!timesheet.employeeId && leaveApp.employeeId) timesheet.employeeId = leaveApp.employeeId;
        if (!timesheet.employeeName && leaveApp.employeeName) timesheet.employeeName = leaveApp.employeeName;
      }
      timesheetCache[weekStartStr] = timesheet;
    }

    const dayIndex = Math.round((loopDate.getTime() - weekStart.getTime()) / (1000 * 3600 * 24));
    console.log(`Processing date: ${loopDate.toISOString()}, dayIndex: ${dayIndex}`);

    if (dayIndex >= 0 && dayIndex <= 6) {
      const isCompOff = String(leaveApp.leaveType || '').toUpperCase() === 'COMP_OFF' || 
                        String(leaveApp.leaveType || '').toLowerCase() === 'comp-off';
      const projectName = isCompOff ? 'Comp-Off Leave' : 'Leave';
      const taskName = isCompOff ? 'Comp-Off Leave' : `Leave Approved (${leaveApp.leaveType})`;
      let leaveEntry = timesheet.entries.find(e => 
        (e.project === projectName || (isCompOff && (e.project === 'Comp-Off Leave' || e.project === 'Leave'))) && 
        (e.task === taskName || (isCompOff && (e.task === 'Comp-Off Leave' || (e.task || '').includes('COMP_OFF') || (e.task || '').includes('Comp-Off'))))
      );

      if (leaveApp.status === 'Approved') {
        if (!leaveEntry) {
          console.log(`Adding new ${projectName} entry.`);
          timesheet.entries.push({
            project: projectName,
            task: taskName,
            type: 'leave',
            hours: [0, 0, 0, 0, 0, 0, 0],
            locked: true
          });
          leaveEntry = timesheet.entries[timesheet.entries.length - 1];
        } else {
          console.log(`Updating existing ${projectName} entry.`);
          leaveEntry.project = projectName;
          leaveEntry.task = taskName;
          leaveEntry.locked = true;
        }

        // Set 9.5 hours (9:30) for full day leave, 4.75 for half day
        const leaveHours = leaveApp.dayType === 'Half Day' ? 4.75 : 9.5;
        console.log(`Setting ${leaveHours} hours for dayIndex ${dayIndex}`);
        leaveEntry.hours.set(dayIndex, leaveHours);

        // Mark all project entries for this day as locked if total leave hours >= 8
        // This handles "Full Day" leave (9.5h) and "Half Day" + "Half Day" (4.75h + 4.75h = 9.5h)

        // Calculate total leave hours for this day
        const totalLeaveHours = timesheet.entries.reduce((sum, e) => {
          if (e.type === 'leave' && ((e.task || '').startsWith('Leave Approved') || (e.task || '').startsWith('Comp-Off') || e.project === 'Comp-Off Leave')) {
            return sum + (Number(e.hours[dayIndex]) || 0);
          }
          return sum;
        }, 0);

        const shouldLock = totalLeaveHours >= 8;

        timesheet.entries.forEach(entry => {
          if (entry.type === 'project') {
            // Create a lockedDays array if it doesn't exist
            if (!entry.lockedDays) {
              entry.lockedDays = [false, false, false, false, false, false, false];
            }
            // Mark this day as locked if total leave hours cover the full day
            entry.lockedDays[dayIndex] = shouldLock;
          }
        });
      } else {
        // Rejected or Pending - revert changes
        if (leaveEntry) {
          console.log(`Removing leave for dayIndex ${dayIndex}`);
          // Reset hours to 0
          leaveEntry.hours.set(dayIndex, 0);

          // Unlock project entries for this day if no longer fully covered by leave
          const totalLeaveHours = timesheet.entries.reduce((sum, e) => {
            if (e.type === 'leave' && ((e.task || '').startsWith('Leave Approved') || (e.task || '').startsWith('Comp-Off') || e.project === 'Comp-Off Leave')) {
              return sum + (Number(e.hours[dayIndex]) || 0);
            }
            return sum;
          }, 0);
          const shouldLock = totalLeaveHours >= 8;

          timesheet.entries.forEach(entry => {
            if (entry.type === 'project' && entry.lockedDays) {
              entry.lockedDays[dayIndex] = shouldLock;
            }
          });

          // Check if row is now empty
          const totalHours = leaveEntry.hours.reduce((a, b) => a + (Number(b) || 0), 0);
          if (totalHours === 0) {
            // Remove the entry if no hours left
            console.log(`Removing empty ${projectName} entry.`);
            timesheet.entries.pull(leaveEntry._id);
          }
        }
      }
    }

    loopDate.setUTCDate(loopDate.getUTCDate() + 1);
  }

  // Save all modified timesheets
  for (const ts of Object.values(timesheetCache)) {
    await ts.save();
  }
}

function hasPermission(user, perm) {
  if (user?.role === 'admin') return true;
  return Array.isArray(user?.permissions) && user.permissions.includes(perm);
}

function countWorkingDays(startDate, endDate, dayType) {
  const s = new Date(startDate);
  const e = new Date(endDate);
  if (isNaN(s) || isNaN(e) || s > e) return 0;
  let count = 0;
  const cur = new Date(s);
  while (cur <= e) {
    count++;
    cur.setDate(cur.getDate() + 1);
  }
  if (dayType === 'Half Day' && count === 1) return 0.5;
  return count;
}

// Leave balance for all employees or by employeeId
router.get('/balance', auth, async (req, res) => {
  try {
    const role = String(req.user.role || '').toLowerCase();
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    const isPM = role === 'projectmanager' || role === 'project_manager' || role === 'teamlead' || role === 'reporting_manager';
    const isHR = hasPermission(req.user, 'leave_view') || role === 'hr';

    let { employeeId, calculationDate } = req.query;
    const isSelf = employeeId && req.user.employeeId === employeeId;

    if (!isSelf && !isPM && !isAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const calcDate = calculationDate ? new Date(calculationDate) : new Date();

    if (employeeId && isExcludedFromLeave(employeeId)) {
      return res.status(403).json({ message: 'Leave management is not applicable for this employee' });
    }

    const filter = {
      status: 'Active',
      ...getLeaveExclusionMongoFilter('employeeId')
    };
    if (employeeId) filter.employeeId = employeeId;

    // Filter employees based on role and permissions
    if (!isAdmin && role !== 'hr') {
      if (isPM) {
        const { myAssignedMemberIds } = await getTeamManagementAssignmentSets(req.user.employeeId);
        const allowedIds = [...myAssignedMemberIds, req.user.employeeId];
        if (employeeId) {
          if (!allowedIds.includes(employeeId)) {
            return res.status(403).json({ message: 'Access denied' });
          }
        } else {
          if (myAssignedMemberIds.length === 0) {
            return res.json([]);
          }
          filter.employeeId = { $in: myAssignedMemberIds };
        }
      } else {
        filter.employeeId = req.user.employeeId;
      }
    }

    // Fetch active employees by default
    const employees = await Employee.find(filter).sort({ name: 1 }).lean();
    // Aggregate used leaves per employeeId
    const empIds = employees.map(e => e.employeeId).filter(Boolean);
    const usedMap = {};
    const storedBalancesMap = {};
    const policyMap = {};
    const ledgerMap = {};
    const prevLedgerMap = {};

    try {
      if (empIds.length > 0) {
        const calcYear = calcDate.getFullYear();
        const calcMonth = calcDate.getMonth() + 1;
        const prevMonth = calcMonth === 1 ? 12 : calcMonth - 1;
        const prevYear = calcMonth === 1 ? calcYear - 1 : calcYear;

        const [approvals, storedBalances, policies, ledgers, prevLedgers] = await Promise.all([
          LeaveApplication.find({ 
            employeeId: { $in: empIds }, 
            status: 'Approved',
            startDate: { 
              $gte: new Date(calcDate.getFullYear(), 0, 1),
              $lte: new Date(calcDate.getFullYear(), 11, 31, 23, 59, 59)
            }
          }).lean(),
          LeaveBalance.find({ employeeId: { $in: empIds } }).lean(),
          EmployeeLeavePolicy.find({ employeeId: { $in: empIds } }).lean(),
          EmployeeLeaveLedger.find({
            employee_id: { $in: empIds },
            year: calcYear,
            month: calcMonth
          }).lean(),
          EmployeeLeaveLedger.find({
            employee_id: { $in: empIds },
            year: prevYear,
            month: prevMonth
          }).lean()
        ]);

        for (const rec of approvals) {
          const id = rec.employeeId;
          if (!usedMap[id]) usedMap[id] = [];
          usedMap[id].push(rec);
        }

        for (const bal of storedBalances) {
          storedBalancesMap[bal.employeeId] = bal;
        }

        for (const p of policies) {
          policyMap[p.employeeId] = p;
        }

        for (const entry of ledgers) {
          const id = entry.employee_id;
          if (!ledgerMap[id]) ledgerMap[id] = {};
          ledgerMap[id][entry.leave_type] = entry;
        }

        for (const entry of prevLedgers) {
          const id = entry.employee_id;
          if (!prevLedgerMap[id]) prevLedgerMap[id] = {};
          prevLedgerMap[id][entry.leave_type] = entry;
        }
      }
    } catch (_) {
      // If usage aggregation fails, continue
    }

    const result = employees.map(emp => {
      const stored = storedBalancesMap[emp.employeeId];
      const policy = policyMap[emp.employeeId];
      const bereavementEnabled = policy ? !!policy.bereavement_leave_enabled : false;
      const blAlloc = policy && bereavementEnabled ? (Number(policy.monthly_bereavement_allocation) || 0) : 0;

      // System calculation fallback or reference
      const systemCalc = calcBalanceForEmployee(emp, usedMap[emp.employeeId] || [], calcDate);

      // Helper to get balance from current or previous ledger
      const getLedgerData = (type) => {
        if (ledgerMap[emp.employeeId] && ledgerMap[emp.employeeId][type]) {
          return ledgerMap[emp.employeeId][type];
        }
        if (prevLedgerMap[emp.employeeId] && prevLedgerMap[emp.employeeId][type]) {
          return prevLedgerMap[emp.employeeId][type];
        }
        return null;
      };

      const clLedger = getLedgerData('CL');
      const slLedger = getLedgerData('SL');
      const plLedger = getLedgerData('PL');
      const blLedger = getLedgerData('BEREAVEMENT');

      const balances = {
        casual: {
          allocated: clLedger ? ((clLedger.opening_balance ?? 0) + (clLedger.allocated_leave ?? 0)) : (stored?.balances?.casual?.allocated ?? systemCalc.balances.casual.allocated ?? 0),
          used: clLedger ? (clLedger.used_leave ?? 0) : (stored?.balances?.casual?.used ?? systemCalc.balances.casual.used ?? 0),
          balance: clLedger ? (clLedger.closing_balance ?? 0) : (stored?.balances?.casual?.balance ?? systemCalc.balances.casual.balance ?? 0)
        },
        sick: {
          allocated: slLedger ? ((slLedger.opening_balance ?? 0) + (slLedger.allocated_leave ?? 0)) : (stored?.balances?.sick?.allocated ?? systemCalc.balances.sick.allocated ?? 0),
          used: slLedger ? (slLedger.used_leave ?? 0) : (stored?.balances?.sick?.used ?? systemCalc.balances.sick.used ?? 0),
          balance: slLedger ? (slLedger.closing_balance ?? 0) : (stored?.balances?.sick?.balance ?? systemCalc.balances.sick.balance ?? 0)
        },
        privilege: {
          allocated: plLedger ? ((plLedger.opening_balance ?? 0) + (plLedger.allocated_leave ?? 0)) : (stored?.balances?.privilege?.allocated ?? systemCalc.balances.privilege.allocated ?? 0),
          used: plLedger ? (plLedger.used_leave ?? 0) : (stored?.balances?.privilege?.used ?? systemCalc.balances.privilege.used ?? 0),
          balance: plLedger ? (plLedger.closing_balance ?? 0) : (stored?.balances?.privilege?.balance ?? systemCalc.balances.privilege.balance ?? 0)
        },
        bereavement: {
          allocated: blAlloc,
          used: blLedger ? (blLedger.used_leave ?? 0) : (systemCalc.balances.bereavement?.used ?? 0),
          balance: !bereavementEnabled ? 0 : (blLedger && (blLedger.allocated_leave ?? 0) > 0 ? (blLedger.closing_balance ?? 0) : Math.max(0, blAlloc - (blLedger ? (blLedger.used_leave ?? 0) : (systemCalc.balances.bereavement?.used ?? 0))))
        }
      };

      balances.totalBalance = (balances.casual.balance || 0) + (balances.sick.balance || 0) + (balances.privilege.balance || 0) + (balances.bereavement.balance || 0);

      return {
        employeeId: emp.employeeId || '',
        name: emp.name || emp.employeename || '',
        position: emp.position || emp.role || '',
        division: emp.division || '',
        location: emp.location || emp.branch || '',
        monthsOfService: monthsBetween(emp.dateOfJoining || emp.hireDate || emp.createdAt, calcDate),
        balances
      };
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/balance/save', auth, async (req, res) => {
  try {
    const role = String(req.user.role || '').toLowerCase();
    const isHR = hasPermission(req.user, 'leave_manage') || role === 'hr';
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    if (!isAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }
    const { employeeId, balances: manualBalances } = req.body || {};
    if (!employeeId) {
      return res.status(400).json({ error: 'employeeId is required' });
    }
    if (isExcludedFromLeave(employeeId)) {
      return res.status(400).json({ error: 'Leave balance management is not applicable for this employee.' });
    }
    const emp = await Employee.findOne({ employeeId }).lean();
    if (!emp) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    const approvals = await LeaveApplication.find({ employeeId, status: 'Approved' }).lean();

    let finalBalances;

    const existingDoc = await LeaveBalance.findOne({ employeeId });

    if (manualBalances) {
      // If manual balances provided, use them but respect used counts from system
      const systemCalc = calcBalanceForEmployee(emp, approvals);

      const makeBalanceObj = (type, manualVal) => {
        const used = systemCalc.balances[type]?.used || 0;
        const bal = Number(manualVal) || 0;
        return {
          allocated: bal + used,
          used: used,
          balance: bal
        };
      };

      finalBalances = {
        casual: makeBalanceObj('casual', manualBalances.casual),
        sick: makeBalanceObj('sick', manualBalances.sick),
        privilege: {
          ...makeBalanceObj('privilege', manualBalances.privilege),
          nonCarryAllocated: systemCalc.balances.privilege.nonCarryAllocated,
          carryAllocated: systemCalc.balances.privilege.carryAllocated,
          carryForwardEligibleBalance: Number(manualBalances.privilege) || 0
        },
        bereavement: makeBalanceObj('bereavement', manualBalances.bereavement),
        totalBalance: (Number(manualBalances.casual) || 0) + (Number(manualBalances.sick) || 0) + (Number(manualBalances.privilege) || 0) + (Number(manualBalances.bereavement) || 0)
      };

      // Record Reset in Ledger if values changed
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth() + 1;
      const ledgerUpdates = [];

      for (const type of ['casual', 'sick', 'privilege', 'bereavement']) {
        const typeCode = type === 'casual' ? 'CL' : type === 'sick' ? 'SL' : type === 'privilege' ? 'PL' : 'BEREAVEMENT';
        if (manualBalances[type] === undefined || manualBalances[type] === null) continue;

        const newVal = Number(manualBalances[type]) || 0;
        const oldVal = existingDoc?.balances?.[type]?.balance || 0;
        
        if (newVal !== oldVal) {
          ledgerUpdates.push((async () => {
            const existingLedger = await EmployeeLeaveLedger.findOne({
              employee_id: employeeId,
              year: currentYear,
              month: currentMonth,
              leave_type: typeCode
            });

            if (existingLedger) {
              if (!existingLedger.is_locked) {
                existingLedger.closing_balance = newVal;
                existingLedger.opening_balance = newVal;
                existingLedger.allocated_leave = 0;
                existingLedger.used_leave = 0;
                if (typeCode === 'PL' && newVal < 0) {
                  existingLedger.lop_days = Math.abs(newVal);
                } else {
                  existingLedger.lop_days = 0;
                }
                await existingLedger.save();
              }
            } else {
              await EmployeeLeaveLedger.create({
                employee_id: employeeId,
                employee_name: emp.name,
                year: currentYear,
                month: currentMonth,
                leave_type: typeCode,
                opening_balance: newVal,
                allocated_leave: 0,
                used_leave: 0,
                closing_balance: newVal,
                carry_forward: true,
                lop_days: (typeCode === 'PL' && newVal < 0) ? Math.abs(newVal) : 0,
                is_locked: false
              });
            }
          })());
        }
      }
      if (ledgerUpdates.length > 0) {
        await Promise.all(ledgerUpdates);
      }
  } else {
      // Default: System calculation
      finalBalances = calcBalanceForEmployee(emp, approvals).balances;
    }

    const updated = await LeaveBalance.findOneAndUpdate(
      { employeeId },
      {
        employeeId,
        employeeName: emp.name,
        balances: finalBalances,
        lastUpdated: new Date(),
        year: new Date().getFullYear()
      },
      { new: true, upsert: true }
    );
    res.json({ employeeId, balances: updated.balances, updatedAt: updated.lastUpdated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/balance/sync-all', auth, async (req, res) => {
  try {
    const role = String(req.user.role || '').toLowerCase();
    const isHR = hasPermission(req.user, 'leave_manage') || role === 'hr';
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    if (!isAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const employees = await Employee.find({ ...getLeaveExclusionMongoFilter('employeeId') }).lean();
    const empIds = employees
      .map(e => e.employeeId)
      .filter(id => id && !isExcludedFromLeave(id));

    // Get all approvals
    const approvals = await LeaveApplication.find({
      employeeId: { $in: empIds },
      status: 'Approved'
    }).lean();

    const usedMap = {};
    for (const rec of approvals) {
      const id = rec.employeeId;
      if (!usedMap[id]) usedMap[id] = [];
      usedMap[id].push(rec);
    }

    const updates = [];
    const timestamp = new Date();

    for (const emp of employees) {
      if (!emp.employeeId) continue;

      const usedLeaves = usedMap[emp.employeeId] || [];
      const calc = calcBalanceForEmployee(emp, usedLeaves);

      // We want to preserve existing balances if they have manual adjustments, 
      // OR we just overwrite everything with the system calculation?
      // "Save all employee automatically" usually means "Calculate and Persist".
      // If we want to preserve manual edits, we should check if a record exists and maybe merge?
      // For now, let's assume "Sync" means "Update DB with latest system calculation", 
      // but if we want to respect manual overrides, it gets complicated.
      // However, the user said "leave balance data i want to save all employee automaticaly".
      // I will implement a "Smart Sync" which tries to preserve manual "Allocated" overrides if possible,
      // but simpler is just to save the current calculated state.
      // Given the previous "Save" logic which respects system used count but allows manual allocated,
      // a bulk sync usually implies "Run calculation for everyone and save it".

      // Let's just save the system calculation for now. 
      // If a user manually edited a balance, it's already in the DB.
      // If we re-run this, we might overwrite their manual edit if we don't fetch the existing one.

      // OPTION: Fetch existing balance first.
      const existing = await LeaveBalance.findOne({ employeeId: emp.employeeId }).lean();

      let finalBalances;
      if (existing && existing.balances && existing.balances.totalBalance !== undefined) {
        // Smart Sync: Preserve manual adjustments by calculating delta
        const lastUpdateDate = existing.lastUpdated ? new Date(existing.lastUpdated) : new Date(existing.createdAt);
        const pastSystemCalc = calcBalanceForEmployee(emp, [], lastUpdateDate);

        finalBalances = mergeBalances(existing.balances, calc, pastSystemCalc);
      } else {
        finalBalances = calc.balances;
      }

      updates.push({
        updateOne: {
          filter: { employeeId: emp.employeeId },
          update: {
            $set: {
              employeeId: emp.employeeId,
              employeeName: emp.name,
              balances: finalBalances,
              lastUpdated: timestamp
            }
          },
          upsert: true
        }
      });
    }

    if (updates.length > 0) {
      await LeaveBalance.bulkWrite(updates);
    }

    res.json({ message: `Synced ${updates.length} employee balances`, count: updates.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get leave ledger transactions
// Removed /ledger/:employeeId route as per requirement to not use LeaveLedger

// Manually trigger monthly allocation
router.post('/run-allocation', auth, async (req, res) => {
  try {
    const role = String(req.user.role || '').toLowerCase();
    const isHR = role === 'hr';
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    if (!isAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }
    const { date } = req.body;
    const targetDate = date ? new Date(date) : new Date();
    
    const result = await runMonthlyAllocation(targetDate);
    
    // Log the run
    try {
      await LeaveAllocationLog.create({
        performedBy: req.user.employeeId || req.user._id,
        performedByName: req.user.name,
        targetMonth: targetDate.getMonth() + 1,
        targetYear: targetDate.getFullYear(),
        processedCount: result.processedCount,
        status: 'Success',
        details: result.details
      });
    } catch (logErr) {
      console.error('Failed to save allocation log:', logErr);
    }

    res.json(result);
  } catch (err) {
    // Log the failure
    try {
      const { date } = req.body;
      const targetDate = date ? new Date(date) : new Date();
      await LeaveAllocationLog.create({
        performedBy: req.user.employeeId || req.user._id,
        performedByName: req.user.name,
        targetMonth: targetDate.getMonth() + 1,
        targetYear: targetDate.getFullYear(),
        status: 'Failed',
        error: err.message
      });
    } catch (_) {}
    
    res.status(500).json({ error: err.message });
  }
});

// Get allocation run history
router.get('/allocation-history', auth, async (req, res) => {
  try {
    const role = String(req.user.role || '').toLowerCase();
    const isHR = role === 'hr';
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    if (!isAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }
    const history = await LeaveAllocationLog.find().sort({ runDate: -1 }).limit(50);
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
// Get split preview for a leave application
router.get('/preview-split', auth, async (req, res) => {
  try {
    const { days, employeeId, leaveType, excludeLeaveId, startDate, endDate, dayType } = req.query;

    if (normalizeLeaveType(leaveType) === 'COMP_OFF') {
      const split = { clUsed: 0, slUsed: 0, plUsed: 0, blUsed: 0, negativePL: 0, lopDays: 0, remainingBalance: 0 };
      return res.json({ success: true, data: split, ...split });
    }

    let requestedDays = parseFloat(days);
    if (isNaN(requestedDays) || requestedDays <= 0) {
      if (startDate && endDate) {
        requestedDays = countWorkingDays(startDate, endDate, dayType || 'Full Day');
      }
    }
    if (isNaN(requestedDays) || requestedDays <= 0) {
      return res.status(400).json({ error: 'Invalid days' });
    }

    const targetId = employeeId || req.user.employeeId;
    if (!targetId) return res.status(400).json({ error: 'Employee ID required' });
    if (isExcludedFromLeave(targetId)) {
      return res.status(400).json({ error: 'Leave processing is not applicable for this employee' });
    }

    const role = String(req.user.role || '').toLowerCase();
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    const isPM = role === 'projectmanager' || role === 'project_manager' || role === 'teamlead' || role === 'reporting_manager';
    const isHR = hasPermission(req.user, 'leave_view') || role === 'hr';

    const isSelf = targetId === req.user.employeeId;

    if (!isSelf && !isPM && !isAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (!isAdmin && role !== 'hr' && isPM) {
      const { myAssignedMemberIds } = await getTeamManagementAssignmentSets(req.user.employeeId);
      const allowedIds = [...myAssignedMemberIds, req.user.employeeId];
      if (!allowedIds.includes(targetId)) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    const emp = await Employee.findOne({ employeeId: targetId }).lean();
    if (!emp) return res.status(404).json({ error: 'Employee not found' });

    // Get current balances from ledger source of truth
    const balances = await getEmployeeCurrentBalances(emp, targetId);

    const pending = await getPendingDeductions(targetId, excludeLeaveId || null);
    const availableBalances = {
      casual: { balance: (balances.casual?.balance || 0) - (pending?.CL || 0) },
      sick: { balance: (balances.sick?.balance || 0) - (pending?.SL || 0) },
      privilege: { balance: (balances.privilege?.balance || 0) - (pending?.PL || 0) },
      bereavement: { balance: (balances.bereavement?.balance || 0) - (pending?.BEREAVEMENT || 0) }
    };

    const split = calculateLeaveSplit(requestedDays, availableBalances, leaveType || null);
    res.json({ success: true, data: split, ...split });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/my-balance', auth, async (req, res) => {
  try {
    if (isExcludedFromLeave(req.user?.employeeId)) {
      return res.status(403).json({ message: 'Leave management is not applicable for this employee' });
    }
    // Resolve employee record for current user
    const user = req.user || {};
    let emp = null;
    if (user.employeeId) {
      emp = await Employee.findOne({ employeeId: user.employeeId }).lean();
    }
    // Fallback by email if available
    if (!emp && user.email) {
      emp = await Employee.findOne({ email: user.email }).lean();
    }
    // Fallback by name
    if (!emp && user.name) {
      emp = await Employee.findOne({ name: user.name }).lean();
    }
    if (!emp) {
      return res.status(404).json({ message: 'Employee profile not found' });
    }

    // Aggregate approved leaves for this user
    let approvals = [];
    if (emp.employeeId) {
      approvals = await LeaveApplication.find({
        $or: [{ userId: user._id }, { employeeId: emp.employeeId }],
        status: 'Approved'
      }).lean();
      // Deduplicate
      const seen = new Set();
      approvals = approvals.filter(a => {
        const k = a._id.toString();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    } else {
      approvals = await LeaveApplication.find({ userId: user._id, status: 'Approved' }).lean();
    }

    const systemCalc = calcBalanceForEmployee(emp, approvals);

    let bereavementEnabled = false;
    let bereavementAllocation = 0;
    if (emp && emp.employeeId) {
      const policy = await EmployeeLeavePolicy.findOne({ employeeId: emp.employeeId }).lean();
      bereavementEnabled = policy ? !!policy.bereavement_leave_enabled : false;
      bereavementAllocation = policy && bereavementEnabled ? (policy.monthly_bereavement_allocation || 0) : 0;
    }

    // Check for stored balance
    if (emp.employeeId) {
      const calcDate = new Date();
      const currentYear = calcDate.getFullYear();
      const currentMonth = calcDate.getMonth() + 1;
      const prevMonth = currentMonth === 1 ? 12 : currentMonth - 1;
      const prevYear = currentMonth === 1 ? currentYear - 1 : currentYear;

      const [ledgers, prevLedgers, stored] = await Promise.all([
        EmployeeLeaveLedger.find({
          employee_id: emp.employeeId,
          year: currentYear,
          month: currentMonth
        }).lean(),
        EmployeeLeaveLedger.find({
          employee_id: emp.employeeId,
          year: prevYear,
          month: prevMonth
        }).lean(),
        LeaveBalance.findOne({ employeeId: emp.employeeId }).lean()
      ]);

      const ledgerMap = {};
      for (const entry of ledgers) {
        ledgerMap[entry.leave_type] = entry;
      }

      const prevLedgerMap = {};
      for (const entry of prevLedgers) {
        prevLedgerMap[entry.leave_type] = entry;
      }

      const getLedgerData = (type) => {
        return ledgerMap[type] || prevLedgerMap[type] || null;
      };

      const clLedger = getLedgerData('CL');
      const slLedger = getLedgerData('SL');
      const plLedger = getLedgerData('PL');
      const blLedger = getLedgerData('BEREAVEMENT');

      const balances = {
        casual: {
          allocated: clLedger ? ((clLedger.opening_balance ?? 0) + (clLedger.allocated_leave ?? 0)) : (stored?.balances?.casual?.allocated ?? systemCalc.balances.casual.allocated ?? 0),
          used: clLedger ? (clLedger.used_leave ?? 0) : (stored?.balances?.casual?.used ?? systemCalc.balances.casual.used ?? 0),
          balance: clLedger ? (clLedger.closing_balance ?? 0) : (stored?.balances?.casual?.balance ?? systemCalc.balances.casual.balance ?? 0)
        },
        sick: {
          allocated: slLedger ? ((slLedger.opening_balance ?? 0) + (slLedger.allocated_leave ?? 0)) : (stored?.balances?.sick?.allocated ?? systemCalc.balances.sick.allocated ?? 0),
          used: slLedger ? (slLedger.used_leave ?? 0) : (stored?.balances?.sick?.used ?? systemCalc.balances.sick.used ?? 0),
          balance: slLedger ? (slLedger.closing_balance ?? 0) : (stored?.balances?.sick?.balance ?? systemCalc.balances.sick.balance ?? 0)
        },
        privilege: {
          allocated: plLedger ? ((plLedger.opening_balance ?? 0) + (plLedger.allocated_leave ?? 0)) : (stored?.balances?.privilege?.allocated ?? systemCalc.balances.privilege.allocated ?? 0),
          used: plLedger ? (plLedger.used_leave ?? 0) : (stored?.balances?.privilege?.used ?? systemCalc.balances.privilege.used ?? 0),
          balance: plLedger ? (plLedger.closing_balance ?? 0) : (stored?.balances?.privilege?.balance ?? systemCalc.balances.privilege.balance ?? 0)
        },
        bereavement: {
          allocated: bereavementAllocation,
          used: blLedger ? (blLedger.used_leave ?? 0) : (systemCalc.balances.bereavement?.used ?? 0),
          balance: !bereavementEnabled ? 0 : (blLedger && (blLedger.allocated_leave ?? 0) > 0 ? (blLedger.closing_balance ?? 0) : Math.max(0, bereavementAllocation - (blLedger ? (blLedger.used_leave ?? 0) : (systemCalc.balances.bereavement?.used ?? 0))))
        }
      };

      balances.totalBalance = (balances.casual.balance || 0) + (balances.sick.balance || 0) + (balances.privilege.balance || 0) + (balances.bereavement.balance || 0);

      return res.json({
        employeeId: emp.employeeId || '',
        name: emp.name || emp.employeename || '',
        position: emp.position || emp.role || '',
        division: emp.division || '',
        location: emp.location || emp.branch || '',
        monthsOfService: monthsBetween(emp.dateOfJoining || emp.hireDate || emp.createdAt),
        balances,
        bereavement_leave_enabled: bereavementEnabled,
        bereavement_leave_allocation: bereavementAllocation
      });
    }

    return res.json({ ...systemCalc, bereavement_leave_enabled: bereavementEnabled, bereavement_leave_allocation: bereavementAllocation });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: list leave applications with filters
router.get('/', auth, async (req, res) => {
  try {
    const { startDate, endDate, employeeId, status, leaveType, reportingManager } = req.query;
    if (employeeId && isExcludedFromLeave(employeeId)) {
      return res.json([]);
    }
    const filter = {
      ...getLeaveExclusionMongoFilter('employeeId')
    };
    if (employeeId) filter.employeeId = employeeId;
    if (status && status !== 'all') filter.status = status;
    if (leaveType && leaveType !== 'all') filter.leaveType = leaveType;

    const isDM = await isUserDeliveryManager(req.user);
    const role = String(req.user.role || '').toLowerCase();
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    const isPM = role === 'projectmanager' || role === 'project_manager' || role === 'teamlead' || role === 'reporting_manager';
    const isHR = hasPermission(req.user, 'leave_view') || hasPermission(req.user, 'leave_summary') || hasPermission(req.user, 'leave_manage') || role === 'hr';

    // Allow if HR/Admin, Manager/PM, Delivery Manager, or if employee is viewing own leaves
    const isSelf = employeeId && req.user.employeeId === employeeId;
    const isAllowed = isAdmin || isPM || isHR || isDM || isSelf;

    if (!isAllowed) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Filter applications based on hierarchy
    if (!isAdmin && role !== 'hr') {
      if (isDM) {
        // Delivery Manager has view access to all leaves for employees in SDS and TEKLA divisions
        const sdsTeklaEmps = await Employee.find({ division: /^(SDS|TEKLA)$/i }).select('employeeId').lean();
        const sdsTeklaIds = sdsTeklaEmps.map(e => e.employeeId).filter(Boolean);
        const { myAssignedMemberIds } = await getTeamManagementAssignmentSets(req.user.employeeId);
        const allowedIds = Array.from(new Set([...sdsTeklaIds, ...myAssignedMemberIds, req.user.employeeId]));

        if (employeeId) {
          if (!allowedIds.includes(employeeId)) {
            return res.status(403).json({ message: 'Access denied' });
          }
          filter.employeeId = employeeId;
        } else {
          filter.employeeId = { $in: allowedIds };
        }
      } else if (isPM) {
        const { myAssignedMemberIds } = await getTeamManagementAssignmentSets(req.user.employeeId);
        const allowedIds = [...myAssignedMemberIds, req.user.employeeId];
        if (employeeId) {
          if (!allowedIds.includes(employeeId)) {
            return res.status(403).json({ message: 'Access denied' });
          }
        } else {
          filter.employeeId = { $in: myAssignedMemberIds };
        }
      } else {
        // Standard employee: can only see own leaves
        if (employeeId && employeeId !== req.user.employeeId) {
          return res.status(403).json({ message: 'Access denied' });
        }
        filter.employeeId = req.user.employeeId;
      }
    }

    if (req.query.overlap === 'true' && startDate && endDate) {
      const sDate = new Date(startDate);
      const eDate = new Date(endDate);
      // Overlap: Start <= EndOfRange AND End >= StartOfRange
      filter.$and = [
        { startDate: { $lte: eDate } },
        { endDate: { $gte: sDate } }
      ];
    } else if (startDate || endDate) {
      filter.startDate = {};
      if (startDate) filter.startDate.$gte = new Date(startDate);
      if (endDate) filter.startDate.$lte = new Date(endDate);
    }
    const items = await LeaveApplication.find(filter).sort({ createdAt: -1 }).lean();

    // Get user details to fallback for missing employeeId/Name
    const userIds = Array.from(new Set(items.map(i => i.userId).filter(Boolean)));
    let userMap = {};
    if (userIds.length > 0) {
      const users = await User.find({ _id: { $in: userIds } }).select('employeeId name email').lean();
      userMap = users.reduce((acc, u) => {
        acc[u._id.toString()] = u;
        return acc;
      }, {});
    }

    // Collect all potential employee IDs and Emails
    const empIds = new Set();
    const userEmails = new Set();

    items.forEach(i => {
      if (i.employeeId) empIds.add(i.employeeId);
      const user = userMap[i.userId?.toString()];
      if (user) {
        if (user.employeeId) empIds.add(user.employeeId);
        if (user.email) userEmails.add(user.email);
      }
    });

    const empQuery = { $or: [] };
    if (empIds.size > 0) empQuery.$or.push({ employeeId: { $in: Array.from(empIds) } });
    if (userEmails.size > 0) empQuery.$or.push({ email: { $in: Array.from(userEmails) } });

    let empMap = {};
    let empEmailMap = {};

    if (empQuery.$or.length > 0) {
      const emps = await Employee.find(empQuery).lean();
      emps.forEach(e => {
        if (e.employeeId) empMap[e.employeeId] = e;
        if (e.email) empEmailMap[e.email] = e;
      });
    }

    let memberToLeaderMap = {};
    try {
      const allTeams = await Team.find({}).lean();
      const leaderEmployeeIds = Array.from(new Set(allTeams.map(t => t.leaderEmployeeId).filter(Boolean)));
      const leaderEmployees = await Employee.find({ employeeId: { $in: leaderEmployeeIds } }).select('employeeId name').lean();
      const leaderNameMap = leaderEmployees.reduce((acc, e) => {
        acc[e.employeeId] = e.name;
        return acc;
      }, {});

      for (const t of allTeams) {
        const leaderName = leaderNameMap[t.leaderEmployeeId] || t.leaderName || t.leaderEmployeeId;
        const members = Array.isArray(t.members) ? t.members : [];
        for (const m of members) {
          if (!m) continue;
          memberToLeaderMap[m] = {
            leaderEmployeeId: t.leaderEmployeeId,
            leaderName: leaderName,
            reportingManager: leaderName ? `${leaderName} (${t.leaderEmployeeId})` : t.leaderEmployeeId
          };
        }
      }
    } catch (teamErr) {
      console.error('Error populating reportingManager in leaves:', teamErr);
    }

    let mapped = items.map(i => {
      const user = userMap[i.userId?.toString()] || {};

      // Try to resolve employee from multiple sources
      let emp = null;

      // 1. Direct Employee ID
      if (i.employeeId && empMap[i.employeeId]) {
        emp = empMap[i.employeeId];
      }
      // 2. User's Employee ID
      else if (user.employeeId && empMap[user.employeeId]) {
        emp = empMap[user.employeeId];
      }
      // 3. User's Email
      else if (user.email && empEmailMap[user.email]) {
        emp = empEmailMap[user.email];
      }

      // Determine final values
      const effectiveEmployeeId = emp?.employeeId || i.employeeId || user.employeeId || '';

      const leaderInfo = memberToLeaderMap[effectiveEmployeeId];
      const reportingManagerName = leaderInfo?.leaderName || emp?.appraiser || emp?.reviewer || '';
      const reportingManagerId = leaderInfo?.leaderEmployeeId || '';
      let repManager = '—';
      if (leaderInfo?.reportingManager) {
        repManager = leaderInfo.reportingManager;
      } else if (reportingManagerName && reportingManagerId) {
        repManager = `${reportingManagerName} (${reportingManagerId})`;
      } else if (reportingManagerName) {
        repManager = reportingManagerName;
      } else if (reportingManagerId) {
        repManager = reportingManagerId;
      }

      return {
        ...i,
        employeeId: effectiveEmployeeId,
        employeeName: i.employeeName || emp?.name || emp?.employeename || user.name || '',
        location: i.location || emp?.location || emp?.branch || '',
        division: emp?.division || emp?.department || '',
        reportingManager: repManager,
        reportingManagerName: reportingManagerName,
        reportingManagerId: reportingManagerId
      };
    });

    if (isDM && !employeeId) {
      // Ensure only SDS and TEKLA division leaves are returned for DM
      mapped = mapped.filter(item => {
        const div = String(item.division || '').toUpperCase();
        return ['SDS', 'TEKLA'].includes(div);
      });
    }

    if (reportingManager && reportingManager !== 'All Managers' && reportingManager !== 'all') {
      const filterVal = String(reportingManager).trim().toLowerCase();
      mapped = mapped.filter(r => {
        const rmName = String(r.reportingManagerName || '').toLowerCase();
        const rmId = String(r.reportingManagerId || '').toLowerCase();
        const rmFull = String(r.reportingManager || '').toLowerCase();
        return rmName.includes(filterVal) || rmId.includes(filterVal) || rmFull.includes(filterVal);
      });
    }

    res.json(mapped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: approve/reject leave
router.put('/:id/status', auth, async (req, res) => {
  try {
    const userEmpId = String(req.user?.employeeId || '').trim().toUpperCase();
    const isViewOnlyAdmin = ['CDE013', 'CDE025'].includes(userEmpId);
    if (isViewOnlyAdmin) {
      return res.status(403).json({ message: 'Access denied: View-only access in Leave Summary' });
    }

    const isDM = await isUserDeliveryManager(req.user);
    const roleAllowed = ['admin', 'projectmanager', 'project_manager', 'hr', 'director', 'manager', 'deliverymanager', 'delivery_manager'].includes(req.user.role) || isDM;
    const permAllowed = hasPermission(req.user, 'leave_manage');
    if (!roleAllowed && !permAllowed) {
      return res.status(403).json({ message: 'Access denied' });
    }
    const { status, rejectionReason } = req.body || {};
    const allowed = ['Approved', 'Rejected', 'Pending'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const existing = await LeaveApplication.findById(req.params.id)
      .select('employeeId userId status clUsed slUsed plUsed negativePL lopDays startDate endDate')
      .lean();
    if (!existing) return res.status(404).json({ error: 'Leave application not found' });

    // Check if the target employee is Active
    if (existing.employeeId) {
      const targetEmp = await Employee.findOne({ employeeId: existing.employeeId }).select('status');
      if (targetEmp && targetEmp.status !== 'Active') {
        return res.status(403).json({ message: 'Target employee is inactive and cannot be processed.' });
      }
    }

    let targetEmployeeId = String(existing.employeeId || '');
    if (!targetEmployeeId && existing.userId) {
      const u = await User.findById(existing.userId).select('employeeId').lean();
      targetEmployeeId = String(u?.employeeId || '');
    }

    const role = String(req.user.role || '').toLowerCase();
    const isHR = hasPermission(req.user, 'leave_manage') || role === 'hr';
    const isSuperAdmin = role === 'admin';
    const isTeamLeaderOrManager = ['director', 'manager', 'projectmanager', 'project_manager', 'teamlead', 'reporting_manager'].includes(role) || isDM;

    if (isTeamLeaderOrManager) {
      if (targetEmployeeId) {
        const { myAssignedMemberIds } = await getTeamManagementAssignmentSets(req.user.employeeId);
        if (!myAssignedMemberIds.includes(targetEmployeeId)) {
          return res.status(403).json({ message: 'Access denied: You can only approve/reject leaves for employees assigned to your team.' });
        }
      } else {
        return res.status(400).json({ error: 'Cannot validate reporting hierarchy' });
      }
    } else if (!isSuperAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const updated = await LeaveApplication.findByIdAndUpdate(
      req.params.id,
      { status, ...(status === 'Rejected' ? { rejectionReason: rejectionReason || '' } : { rejectionReason: '' }) },
      { new: true }
    );
    if (updated) {
      await syncTimesheetWithLeave(updated);
      // try { await sendLeaveStatusEmail(updated); } catch (_) {}

      // Update monthly ledger + real-time balance on status change
      if (status === 'Approved') {
        try {
          await applyLeaveToLedger(updated);
        } catch (err) {
          console.error('Error updating ledger/balance on approval:', err);
        }
      } else if (status === 'Rejected') {
        // Reverse any previously applied deduction if leave was approved before
        try {
          const wasApproved = existing && existing.status === 'Approved';
          if (wasApproved) await reverseLeaveFromLedger(existing);
        } catch (err) {
          console.error('Error reversing ledger on rejection:', err);
        }
      }

      // Create Notification via notificationService
      try {
        const notifType = status === 'Approved' ? 'LEAVE_APPROVED' : status === 'Rejected' ? 'LEAVE_REJECTED' : 'OTHER';
        if (notifType !== 'OTHER') {
          await notificationService.createOrUpdateNotification({
            recipient: existing.userId,
            title: status === 'Approved' ? 'Leave Approved' : 'Leave Rejected',
            message: `Your leave request from ${new Date(updated.startDate).toLocaleDateString()} to ${new Date(updated.endDate).toLocaleDateString()} has been ${status.toLowerCase()}.`,
            type: notifType,
            link: '/leave-applications',
            relatedId: updated._id
          });
        }
      } catch (err) {
        console.error('Error creating notification:', err);
      }
    }
    if (!updated) return res.status(404).json({ error: 'Leave application not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get locked days for a specific week
router.get('/locked-days', auth, async (req, res) => {
  try {
    const { weekStart, weekEnd } = req.query;

    if (!weekStart || !weekEnd) {
      return res.status(400).json({
        error: 'weekStart and weekEnd parameters are required'
      });
    }

    const lockedDays = await getLockedDaysForUser(
      req.user._id,
      new Date(weekStart),
      new Date(weekEnd)
    );

    res.json({ lockedDays });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/my', auth, async (req, res) => {
  try {
    if (isExcludedFromLeave(req.user?.employeeId)) {
      return res.json([]);
    }
    const items = await LeaveApplication.find({ userId: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/document', auth, async (req, res) => {
  try {
    const leave = await LeaveApplication.findById(req.params.id)
      .select('userId employeeId documentUrl document.contentType document.originalName document.size document.uploadedAt +document.data')
      .lean();
    if (!leave) return res.status(404).json({ error: 'Leave application not found' });

    let isAuthorized = String(leave.userId) === String(req.user._id);

    const role = String(req.user.role || '').toLowerCase();
    const isHR = hasPermission(req.user, 'leave_manage') || hasPermission(req.user, 'leave_view') || hasPermission(req.user, 'leave_summary') || role === 'hr';
    const isSuperAdmin = role === 'admin' || role === 'director' || role === 'manager';

    if (isSuperAdmin || role === 'hr') {
      isAuthorized = true;
    } else if (role === 'projectmanager' || role === 'project_manager' || role === 'teamlead' || role === 'reporting_manager') {
      if (leave.employeeId) {
        const { myAssignedMemberIds } = await getTeamManagementAssignmentSets(req.user.employeeId);
        if (myAssignedMemberIds.includes(leave.employeeId)) {
          isAuthorized = true;
        }
      }
    }

    if (!isAuthorized) return res.status(403).json({ error: 'Access denied' });

    const data = leave?.document?.data;
    if (!data || !Buffer.isBuffer(data) || data.length === 0) {
      return res.status(404).json({ error: 'No document found for this leave application' });
    }

    const contentType = leave?.document?.contentType || 'application/octet-stream';
    const originalName = String(leave?.document?.originalName || 'document')
      .replace(/[/\\?%*:|"<>]/g, '_')
      .slice(0, 180);

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${originalName}"`);
    res.send(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', auth, checkActiveEmployee, upload.single('supportingDocuments'), validateLeaveApply, async (req, res) => {
  try {
    if (isExcludedFromLeave(req.user?.employeeId)) {
      return res.status(400).json({ error: 'Leave applications are not applicable for this employee.' });
    }
    const { leaveType, startDate, endDate, dayType, reason, bereavementRelation, regionalHolidayName, totalDays, workingDate, compensatoryWorkingDate } = req.body;
    
    const normalizedType = normalizeLeaveType(leaveType);
    const finalLeaveType = normalizedType === REGIONAL_HOLIDAY_TYPE 
      ? REGIONAL_HOLIDAY_TYPE 
      : (normalizedType === 'COMP_OFF' ? 'COMP_OFF' : leaveType);

    let finalStartDate = startDate;
    let finalEndDate = endDate;
    let finalDayType = dayType;
    let finalDays = null;

    if (normalizedType === 'COMP_OFF') {
      const applyingEmp = await Employee.findOne({ employeeId: req.user.employeeId }).select('division department').lean();
      const empDiv = applyingEmp?.division || applyingEmp?.department || '';
      if (!isDasSoftwareDivision(empDiv)) {
        return res.status(403).json({ error: 'Comp-Off is only available for employees in the DAS Software division.' });
      }
      const s = new Date(startDate);
      const e = new Date(endDate);
      if (!startDate || !endDate || isNaN(s.getTime()) || isNaN(e.getTime()) || s > e) {
        return res.status(400).json({ error: 'Please select valid start and end dates' });
      }
      if (!reason || !reason.trim()) {
        return res.status(400).json({ error: 'Reason / Compensation Working Details is required for Comp-Off' });
      }
      let count = 0;
      const cur = new Date(s);
      while (cur <= e) {
        count++;
        cur.setDate(cur.getDate() + 1);
      }
      if (finalDayType === 'Half Day' && count === 1) {
        count = 0.5;
      }
      finalDays = typeof totalDays === 'number' && totalDays > 0 ? totalDays : count;
    }

    if (normalizedType === REGIONAL_HOLIDAY_TYPE) {
      const start = new Date(startDate);
      if (!startDate || isNaN(start.getTime())) {
        return res.status(400).json({ error: 'Invalid start date' });
      }
      if (!regionalHolidayName) {
        return res.status(400).json({ error: 'Invalid regional holiday' });
      }
      const range = toUtcDayRange(start);
      if (!range) {
        return res.status(400).json({ error: 'Invalid start date' });
      }
      const holiday = await RegionalHoliday.findOne({
        isActive: true,
        name: regionalHolidayName,
        date: { $gte: range.start, $lt: range.end }
      }).select('date name');
      if (!holiday) {
        return res.status(400).json({ error: 'Invalid regional holiday' });
      }

      finalStartDate = holiday.date;
      finalEndDate = holiday.date;
      finalDayType = 'Full Day';
      finalDays = 1;

      const yearStart = new Date(Date.UTC(holiday.date.getUTCFullYear(), 0, 1));
      const yearEnd = new Date(Date.UTC(holiday.date.getUTCFullYear() + 1, 0, 1));
      const exists = await LeaveApplication.findOne({
        userId: req.user._id,
        leaveType: REGIONAL_HOLIDAY_TYPE,
        status: { $in: ['Pending', 'Approved'] },
        startDate: { $gte: yearStart, $lt: yearEnd }
      }).select('_id');
      if (exists) {
        return res.status(400).json({ error: 'You have already applied for a regional holiday this year' });
      }
    }

    if (finalDays === null) {
      const computedDays = countWorkingDays(finalStartDate, finalEndDate, finalDayType);
      finalDays = typeof totalDays === 'number' && totalDays > 0 ? totalDays : computedDays;
    }

    // Fetch employee details to populate name and location
    let employeeName = req.user.name || '';
    let location = '';

    // Try to find employee record
    let emp = null;
    if (req.user.employeeId) {
      emp = await Employee.findOne({ employeeId: req.user.employeeId }).lean();
    }
    if (!emp && req.user.email) {
      emp = await Employee.findOne({ email: req.user.email }).lean();
    }

    if (emp) {
      employeeName = emp.name || emp.employeename || employeeName;
      location = emp.location || emp.branch || '';
    }

    // Validation for sick leave medical certificate
    if (normalizedType === 'SL' && parseFloat(totalDays) > 5 && !req.file) {
      return res.status(400).json({ error: 'Medical certificate is required for sick leave exceeding 5 days' });
    }

    const doc = req.file
      ? {
        data: req.file.buffer,
        contentType: req.file.mimetype || '',
        originalName: req.file.originalname || '',
        size: Number(req.file.size) || 0,
        uploadedAt: new Date()
      }
      : undefined;

    // NEW: Calculate Leave Split
    const targetEmployeeId = req.user.employeeId || emp?.employeeId || '';
    let split = { clUsed: 0, slUsed: 0, plUsed: 0, blUsed: 0, negativePL: 0, lopDays: 0, remainingBalance: 0 };
    
    if (['CL', 'SL', 'PL', 'BEREAVEMENT', 'BL'].includes(normalizedType)) {
      const currentBalances = await getEmployeeCurrentBalances(emp || { employeeId: targetEmployeeId }, targetEmployeeId);
      const pending = await getPendingDeductions(targetEmployeeId);
      const availableBalances = {
        casual: { balance: (currentBalances.casual?.balance || 0) - (pending?.CL || 0) },
        sick: { balance: (currentBalances.sick?.balance || 0) - (pending?.SL || 0) },
        privilege: { balance: (currentBalances.privilege?.balance || 0) - (pending?.PL || 0) },
        bereavement: { balance: (currentBalances.bereavement?.balance || 0) - (pending?.BEREAVEMENT || 0) }
      };

      if (['BEREAVEMENT', 'BL'].includes(normalizedType)) {
        if (parseFloat(finalDays) > 2) {
          return res.status(400).json({ error: 'Bereavement Leave can only be applied for a maximum of 2 days. For additional days, please apply using Casual Leave (CL), Sick Leave (SL), or Privilege Leave (PL).' });
        }
        if (parseFloat(finalDays) > (availableBalances.bereavement?.balance || 0)) {
          return res.status(400).json({ error: `Insufficient Bereavement Leave balance (${availableBalances.bereavement?.balance || 0} days available). For additional days, please apply using CL, SL, or PL.` });
        }
      }

      split = calculateLeaveSplit(finalDays, availableBalances, finalLeaveType);
    }

    const created = await LeaveApplication.create({
      userId: req.user._id,
      employeeId: targetEmployeeId,
      employeeName,
      location,
      leaveType: finalLeaveType,
      startDate: finalStartDate,
      endDate: finalEndDate,
      dayType: finalDayType,
      totalDays: finalDays,
      clUsed: split.clUsed,
      slUsed: split.slUsed,
      plUsed: split.plUsed,
      blUsed: split.blUsed,
      negativePL: split.negativePL,
      lopDays: split.lopDays,
      remainingBalance: split.remainingBalance,
      reason: reason || '',
      workingDate: workingDate || compensatoryWorkingDate || null,
      compensatoryWorkingDate: workingDate || compensatoryWorkingDate || null,
      bereavementRelation: bereavementRelation || '',
      regionalHolidayName: normalizedType === REGIONAL_HOLIDAY_TYPE ? (regionalHolidayName || '') : '',
      documentUrl: '',
      document: doc
    });
    if (req.file) {
      created.documentUrl = `/leaves/${created._id}/document`;
      await created.save();
    }
    // try {
    //   await sendLeaveSubmissionEmail(created, req.user, emp || {});
    // } catch (_) {}

    // Create Notification via notificationService
    try {
      // 1. Notify Applicant (Employee)
      await notificationService.createOrUpdateNotification({
        recipient: req.user._id,
        sender: req.user._id,
        title: 'Leave Applied',
        message: `Your leave application for ${leaveType} from ${new Date(finalStartDate).toLocaleDateString()} to ${new Date(finalEndDate).toLocaleDateString()} has been submitted.`,
        type: 'LEAVE_APPLY',
        link: '/leave-applications',
        relatedId: leaveApp._id
      });

      // 2. Notify Admins and Reporting Managers
      const recipients = await getAdminAndPMUserIds(emp);
      for (const recipientId of recipients) {
        if (recipientId === req.user._id.toString()) continue;

        await notificationService.createOrUpdateNotification({
          recipient: recipientId,
          sender: req.user._id,
          title: 'New Leave Request',
          message: `${employeeName} applied for ${leaveType} (${new Date(finalStartDate).toLocaleDateString()} - ${new Date(finalEndDate).toLocaleDateString()}).`,
          type: 'LEAVE_APPLY',
          link: '/leave-applications',
          relatedId: leaveApp._id
        });
      }
    } catch (err) {
      console.error('Error creating notification:', err);
    }

    const createdSafe = await LeaveApplication.findById(created._id).lean();
    res.status(201).json({ success: true, data: createdSafe, ...createdSafe });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/email-action', async (req, res) => {
  try {
    const { token } = req.query;
    if (!token) return res.status(400).send('<h3>Invalid request</h3>');
    let payload = null;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (e) {
      return res.status(400).send('<h3>Invalid or expired link</h3>');
    }
    const { leaveId, action, email } = payload || {};
    if (!leaveId || !action || !email) return res.status(400).send('<h3>Malformed link</h3>');
    const allowed = ['Approved', 'Rejected'];
    if (!allowed.includes(action)) return res.status(400).send('<h3>Invalid action</h3>');
    const leave = await LeaveApplication.findById(leaveId);
    if (!leave) return res.status(404).send('<h3>Leave application not found</h3>');
    // Authorization via email: must be admin or project manager
    const user = await User.findOne({ email }).select('role employeeId email');
    let isAuthorized = false;
    if (user && (user.role === 'admin' || user.role === 'projectmanager' || user.role === 'project_manager')) {
      isAuthorized = true;
    } else {
      const roleRegex = /project\s*manager/i;
      const emp = await Employee.findOne({ email }).select('role designation position division location');
      if (emp && (roleRegex.test(emp.role || '') || roleRegex.test(emp.designation || '') || roleRegex.test(emp.position || ''))) {
        // Optional: ensure same division
        const applicant = await Employee.findOne({ employeeId: leave.employeeId }).select('division location');
        if (!applicant || !emp.division || emp.division === applicant.division) {
          isAuthorized = true;
        }
      }
    }
    if (!isAuthorized) return res.status(403).send('<h3>Not authorized to perform this action</h3>');
    // Only allow transition from Pending
    if (leave.status !== 'Pending' && action === 'Approved') {
      return res.status(400).send('<h3>Only Pending applications can be approved</h3>');
    }
    const updated = await LeaveApplication.findByIdAndUpdate(leaveId, { status: action, rejectionReason: action === 'Rejected' ? '' : leave.rejectionReason }, { new: true });
    if (updated && action === 'Approved') {
      try { 
        await syncTimesheetWithLeave(updated); 
        await applyLeaveDeduction(updated);
      } catch (_) { }
    }
    // try { if (updated) await sendLeaveStatusEmail(updated); } catch (_) {}

    // Create Notification via notificationService
    try {
      if (updated) {
        const notifType = action === 'Approved' ? 'LEAVE_APPROVED' : action === 'Rejected' ? 'LEAVE_REJECTED' : 'OTHER';
        if (notifType !== 'OTHER') {
          await notificationService.createOrUpdateNotification({
            recipient: updated.userId,
            title: action === 'Approved' ? 'Leave Approved' : 'Leave Rejected',
            message: `Your leave request from ${new Date(updated.startDate).toLocaleDateString()} to ${new Date(updated.endDate).toLocaleDateString()} has been ${action.toLowerCase()}.`,
            type: notifType,
            link: '/leave-applications',
            relatedId: updated._id
          });
        }
      }
    } catch (err) {
      console.error('Error creating notification:', err);
    }

    const msg = action === 'Approved' ? 'Leave approved successfully.' : 'Leave rejected successfully.';
    return res.send(`<div style="font-family:Arial;padding:20px;"><h3>${msg}</h3><p>Employee: ${updated.employeeName}</p><p>Type: ${updated.leaveType}</p><p>Days: ${updated.totalDays}</p></div>`);
  } catch (err) {
    return res.status(500).send(`<h3>Server error</h3><p>${err?.message || err}</p>`);
  }
});

// Update own leave application (only when Pending)
router.put('/:id', auth, upload.single('supportingDocuments'), async (req, res) => {
  try {
    const existing = await LeaveApplication.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Leave application not found' });
    if (String(existing.userId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Not allowed to edit this application' });
    }
    if (existing.status !== 'Pending') {
      return res.status(400).json({ error: 'Only Pending applications can be edited' });
    }
    const { leaveType, startDate, endDate, dayType, reason, bereavementRelation, regionalHolidayName, totalDays, workingDate, compensatoryWorkingDate } = req.body;
    
    // Check if new file was uploaded
    let documentUrl = existing.documentUrl;
    let document = undefined;
    if (req.file) {
      documentUrl = `/leaves/${existing._id}/document`;
      document = {
        data: req.file.buffer,
        contentType: req.file.mimetype || '',
        originalName: req.file.originalname || '',
        size: Number(req.file.size) || 0,
        uploadedAt: new Date()
      };
    }
    const nextLeaveTypeRaw = leaveType || existing.leaveType;
    const normalizedType = normalizeLeaveType(nextLeaveTypeRaw);
    const nextLeaveType = normalizedType === REGIONAL_HOLIDAY_TYPE 
      ? REGIONAL_HOLIDAY_TYPE 
      : (normalizedType === 'COMP_OFF' ? 'COMP_OFF' : nextLeaveTypeRaw);
    const nextStartDate = startDate || existing.startDate;
    const nextEndDate = endDate || existing.endDate;
    const nextDayType = dayType || existing.dayType;
    let finalStartDate = nextStartDate;
    let finalEndDate = nextEndDate;
    let finalDayType = nextDayType;
    let finalDays = null;
    let finalRegionalHolidayName = '';

    if (normalizedType === 'COMP_OFF') {
      const applyingEmp = await Employee.findOne({ employeeId: existing.employeeId || req.user.employeeId }).select('division department').lean();
      const empDiv = applyingEmp?.division || applyingEmp?.department || '';
      if (!isDasSoftwareDivision(empDiv)) {
        return res.status(403).json({ error: 'Comp-Off is only available for employees in the DAS Software division.' });
      }
      const s = new Date(nextStartDate);
      const e = new Date(nextEndDate);
      if (isNaN(s.getTime()) || isNaN(e.getTime()) || s > e) {
        return res.status(400).json({ error: 'Please select valid start and end dates' });
      }
      let count = 0;
      const cur = new Date(s);
      while (cur <= e) {
        count++;
        cur.setDate(cur.getDate() + 1);
      }
      if (finalDayType === 'Half Day' && count === 1) count = 0.5;
      finalDays = typeof totalDays === 'number' && totalDays > 0 ? totalDays : count;
    }

    if (normalizedType === REGIONAL_HOLIDAY_TYPE) {
      const nextHolidayName = typeof regionalHolidayName === 'string' ? regionalHolidayName : (existing.regionalHolidayName || '');
      const start = new Date(nextStartDate);
      if (isNaN(start.getTime())) {
        return res.status(400).json({ error: 'Invalid start date' });
      }
      if (!nextHolidayName) {
        return res.status(400).json({ error: 'Invalid regional holiday' });
      }
      const range = toUtcDayRange(start);
      if (!range) {
        return res.status(400).json({ error: 'Invalid start date' });
      }
      const holiday = await RegionalHoliday.findOne({
        isActive: true,
        name: nextHolidayName,
        date: { $gte: range.start, $lt: range.end }
      }).select('date name');
      if (!holiday) {
        return res.status(400).json({ error: 'Invalid regional holiday' });
      }

      finalStartDate = holiday.date;
      finalEndDate = holiday.date;
      finalDayType = 'Full Day';
      finalDays = 1;
      finalRegionalHolidayName = nextHolidayName;

      const yearStart = new Date(Date.UTC(holiday.date.getUTCFullYear(), 0, 1));
      const yearEnd = new Date(Date.UTC(holiday.date.getUTCFullYear() + 1, 0, 1));
      const exists = await LeaveApplication.findOne({
        _id: { $ne: req.params.id },
        userId: req.user._id,
        leaveType: REGIONAL_HOLIDAY_TYPE,
        status: { $in: ['Pending', 'Approved'] },
        startDate: { $gte: yearStart, $lt: yearEnd }
      }).select('_id');
      if (exists) {
        return res.status(400).json({ error: 'You have already applied for a regional holiday this year' });
      }
    }

    if (finalDays === null) {
      const computedDays = countWorkingDays(finalStartDate, finalEndDate, finalDayType);
      finalDays = typeof totalDays === 'number' && totalDays > 0 ? totalDays : computedDays;
    }
    if (normalizedType === 'SL' && parseFloat(finalDays || 0) > 5 && !documentUrl) {
      return res.status(400).json({ error: 'Medical certificate is required for sick leave exceeding 5 days' });
    }

    // Recalculate Split for update
    const targetEmployeeId = existing.employeeId;
    let split = { 
      clUsed: existing.clUsed || 0, 
      slUsed: existing.slUsed || 0, 
      plUsed: existing.plUsed || 0, 
      blUsed: existing.blUsed || 0,
      negativePL: existing.negativePL || 0, 
      lopDays: existing.lopDays || 0, 
      remainingBalance: existing.remainingBalance 
    };
    
    if (['CL', 'SL', 'PL', 'BEREAVEMENT', 'BL'].includes(normalizedType)) {
      const currentBalances = await getEmployeeCurrentBalances(null, targetEmployeeId);
      
      const pending = await getPendingDeductions(targetEmployeeId, req.params.id);
      const availableBalances = {
        casual: { balance: (currentBalances.casual?.balance || 0) - (pending?.CL || 0) },
        sick: { balance: (currentBalances.sick?.balance || 0) - (pending?.SL || 0) },
        privilege: { balance: (currentBalances.privilege?.balance || 0) - (pending?.PL || 0) },
        bereavement: { balance: (currentBalances.bereavement?.balance || 0) - (pending?.BEREAVEMENT || 0) }
      };

      if (['BEREAVEMENT', 'BL'].includes(normalizedType)) {
        const daysToCheck = parseFloat(finalDays || existing.totalDays);
        if (daysToCheck > 2) {
          return res.status(400).json({ error: 'Bereavement Leave can only be applied for a maximum of 2 days. For additional days, please apply using Casual Leave (CL), Sick Leave (SL), or Privilege Leave (PL).' });
        }
        if (daysToCheck > (availableBalances.bereavement?.balance || 0)) {
          return res.status(400).json({ error: `Insufficient Bereavement Leave balance (${availableBalances.bereavement?.balance || 0} days available). For additional days, please apply using CL, SL, or PL.` });
        }
      }

      split = calculateLeaveSplit(finalDays || existing.totalDays, availableBalances, nextLeaveType);
    }

    const updated = await LeaveApplication.findByIdAndUpdate(
      req.params.id,
      {
        leaveType: nextLeaveType,
        startDate: finalStartDate,
        endDate: finalEndDate,
        dayType: finalDayType,
        totalDays: finalDays || existing.totalDays,
        clUsed: split.clUsed,
        slUsed: split.slUsed,
        plUsed: split.plUsed,
        blUsed: split.blUsed,
        negativePL: split.negativePL,
        lopDays: split.lopDays,
        remainingBalance: split.remainingBalance,
        reason: typeof reason === 'string' ? reason : existing.reason,
        workingDate: (workingDate || compensatoryWorkingDate) !== undefined ? (workingDate || compensatoryWorkingDate) : existing.workingDate,
        compensatoryWorkingDate: (workingDate || compensatoryWorkingDate) !== undefined ? (workingDate || compensatoryWorkingDate) : existing.compensatoryWorkingDate,
        bereavementRelation: typeof bereavementRelation === 'string' ? bereavementRelation : existing.bereavementRelation,
        regionalHolidayName: normalizedType === REGIONAL_HOLIDAY_TYPE
          ? finalRegionalHolidayName
          : '',
        documentUrl: documentUrl,
        ...(document ? { document } : {})
      },
      { new: true }
    );
    res.json({ success: true, data: updated, ...updated.toObject() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete leave application (only when Pending)
router.delete('/:id', auth, async (req, res) => {
  try {
    const existing = await LeaveApplication.findById(req.params.id).lean();
    if (!existing) return res.status(404).json({ error: 'Leave application not found' });
    
    const isUserOwner = existing.userId && String(existing.userId) === String(req.user._id);
    const isEmpOwner = existing.employeeId && req.user.employeeId && String(existing.employeeId) === String(req.user.employeeId);
    const role = String(req.user.role || '').toLowerCase();
    const isAdminOrHr = ['admin', 'hr', 'director', 'manager'].includes(role) || hasPermission(req.user, 'leave_manage');

    if (!isUserOwner && !isEmpOwner && !isAdminOrHr) {
      return res.status(403).json({ error: 'Not allowed to delete this application' });
    }
    if (existing.status !== 'Pending') {
      return res.status(400).json({ error: 'Only Pending applications can be deleted' });
    }
    await LeaveApplication.findByIdAndDelete(req.params.id);
    try {
      if (existing.status === 'Approved') {
        await syncTimesheetWithLeave({ ...existing, status: 'Rejected' });
      }
    } catch (_) { }
    res.json({ success: true, message: 'Leave application deleted successfully' });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ============================================================
// EMPLOYEE LEAVE POLICY ROUTES
// ============================================================

const LEAVE_TYPES_CONFIG = [
  {
    value: 'PL',
    label: 'Privilege Leave (PL)',
    alwaysDisplay: true
  },
  {
    value: 'CL',
    label: 'Casual Leave (CL)',
    allocationField: 'monthly_cl_allocation',
    defaultAllocation: 0.5
  },
  {
    value: 'SL',
    label: 'Sick Leave (SL)',
    allocationField: 'monthly_sl_allocation',
    defaultAllocation: 0.5
  },
  {
    value: 'BEREAVEMENT',
    label: 'Bereavement Leave',
    enabledField: 'bereavement_leave_enabled',
    defaultEnabled: false
  },
  {
    value: 'REGIONAL_HOLIDAY',
    label: 'Regional Holiday',
    alwaysDisplay: true
  },
  {
    value: 'COMP_OFF',
    label: 'Comp-Off',
    alwaysDisplay: true
  }
];

function getLeaveTypesForPolicy(policy, isDasSoftware = false) {
  const allLeaveTypes = LEAVE_TYPES_CONFIG
    .filter(t => t.value !== 'COMP_OFF' || isDasSoftware)
    .map(t => ({
      value: t.value,
      label: t.label
    }));

  const allowedLeaveTypes = [];

  for (const config of LEAVE_TYPES_CONFIG) {
    let allowed = false;
    if (config.value === 'COMP_OFF') {
      allowed = isDasSoftware;
    } else if (config.alwaysDisplay) {
      allowed = true;
    } else if (config.allocationField) {
      const val = policy ? policy[config.allocationField] : config.defaultAllocation;
      if (typeof val === 'number' && val > 0) {
        allowed = true;
      }
    } else if (config.enabledField) {
      const val = policy ? policy[config.enabledField] : config.defaultEnabled;
      if (val === true) {
        allowed = true;
      }
    }

    if (allowed) {
      allowedLeaveTypes.push({
        value: config.value,
        label: config.label
      });
    }
  }

  return { allLeaveTypes, allowedLeaveTypes };
}

// GET: Fetch leave policy for a specific employee
router.get('/policy/:employeeId', auth, async (req, res) => {
  try {
    const role = String(req.user.role || '').toLowerCase();
    const isHR = hasPermission(req.user, 'leave_manage') || role === 'hr';
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    const isPM = role === 'projectmanager' || role === 'project_manager' || role === 'teamlead' || role === 'reporting_manager';
    const isSelf = req.user.employeeId === req.params.employeeId;

    let isAuthorized = isAdmin || (role === 'hr') || isSelf;

    if (!isAuthorized && isPM) {
      const { myAssignedMemberIds } = await getTeamManagementAssignmentSets(req.user.employeeId);
      if (myAssignedMemberIds.includes(req.params.employeeId)) {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return res.status(403).json({ message: 'Access denied' });
    }
    const policy = await EmployeeLeavePolicy.findOne({ employeeId: req.params.employeeId }).lean();
    const policyObj = policy || {
      employeeId: req.params.employeeId,
      monthly_cl_allocation: 0.5,
      cl_carry_forward: true,
      monthly_sl_allocation: 0.5,
      sl_carry_forward: true,
      monthly_pl_allocation: 1.25,
      pl_carry_forward: true,
      bereavement_leave_enabled: false,
      monthly_bereavement_allocation: 0,
      isDefault: true
    };

    const targetEmp = await Employee.findOne({ employeeId: req.params.employeeId }).select('division department').lean();
    const isDas = isDasSoftwareDivision(targetEmp?.division || targetEmp?.department);
    const { allLeaveTypes, allowedLeaveTypes } = getLeaveTypesForPolicy(policyObj, isDas);
    res.json({
      ...policyObj,
      allLeaveTypes,
      allowedLeaveTypes
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT: Save/update leave policy for an employee
router.put('/policy/:employeeId', auth, async (req, res) => {
  try {
    const role = String(req.user.role || '').toLowerCase();
    const isHR = hasPermission(req.user, 'leave_manage') || role === 'hr';
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    if (!isAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }
    const { employeeId } = req.params;
    const emp = await Employee.findOne({ employeeId }).select('name').lean();
    if (!emp) return res.status(404).json({ error: 'Employee not found' });

    const {
      monthly_cl_allocation,
      cl_carry_forward,
      monthly_sl_allocation,
      sl_carry_forward,
      monthly_pl_allocation,
      pl_carry_forward,
      bereavement_leave_enabled,
      monthly_bereavement_allocation
    } = req.body;

    const blAlloc = Boolean(bereavement_leave_enabled) ? (Number(monthly_bereavement_allocation) >= 0 ? Number(monthly_bereavement_allocation) : 0) : 0;

    const updated = await EmployeeLeavePolicy.findOneAndUpdate(
      { employeeId },
      {
        $set: {
          employeeId,
          employeeName: emp.name,
          monthly_cl_allocation: Number(monthly_cl_allocation) >= 0 ? Number(monthly_cl_allocation) : 0.5,
          cl_carry_forward: Boolean(cl_carry_forward),
          monthly_sl_allocation: Number(monthly_sl_allocation) >= 0 ? Number(monthly_sl_allocation) : 0.5,
          sl_carry_forward: Boolean(sl_carry_forward),
          monthly_pl_allocation: Number(monthly_pl_allocation) >= 0 ? Number(monthly_pl_allocation) : 1.25,
          pl_carry_forward: Boolean(pl_carry_forward),
          bereavement_leave_enabled: Boolean(bereavement_leave_enabled),
          monthly_bereavement_allocation: Number(monthly_bereavement_allocation) >= 0 ? Number(monthly_bereavement_allocation) : 0
        }
      },
      { new: true, upsert: true }
    );

    // Immediately update current year's LeaveBalance for bereavement so it shows on the UI front table
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;

    const existingBalance = await LeaveBalance.findOne({ employeeId, year: currentYear });
    if (existingBalance) {
      await LeaveBalance.updateOne(
        { _id: existingBalance._id },
        {
          $set: {
            'balances.bereavement.allocated': blAlloc,
            'balances.bereavement.balance': Math.max(0, blAlloc - (existingBalance.balances?.bereavement?.used || 0))
          }
        }
      );
    } else {
      await LeaveBalance.create({
        employeeId,
        year: currentYear,
        balances: {
          casual: { allocated: 0, used: 0, balance: 0 },
          sick: { allocated: 0, used: 0, balance: 0 },
          privilege: { allocated: 0, used: 0, balance: 0 },
          bereavement: { allocated: blAlloc, used: 0, balance: blAlloc }
        }
      });
    }

    // Immediately update or create current month's EmployeeLeaveLedger for BEREAVEMENT
    const blLedger = await EmployeeLeaveLedger.findOne({
      employee_id: employeeId,
      year: currentYear,
      month: currentMonth,
      leave_type: 'BEREAVEMENT'
    });

    if (blLedger) {
      const used = blLedger.used_leave || 0;
      const newAllocated = blAlloc;
      const newClosing = Math.max(0, (blLedger.opening_balance || 0) + newAllocated - used);
      await EmployeeLeaveLedger.updateOne(
        { _id: blLedger._id },
        {
          $set: {
            allocated_leave: newAllocated,
            closing_balance: newClosing
          }
        }
      );
    } else {
      await EmployeeLeaveLedger.create({
        employee_id: employeeId,
        employee_name: emp.name,
        year: currentYear,
        month: currentMonth,
        leave_type: 'BEREAVEMENT',
        opening_balance: 0,
        allocated_leave: blAlloc,
        used_leave: 0,
        closing_balance: blAlloc,
        carry_forward: true,
        lop_days: 0,
        is_locked: false
      });
    }

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// MONTHLY LEDGER ROUTES
// ============================================================

// GET: Fetch monthly ledger history for an employee
router.get('/monthly-ledger/:employeeId', auth, async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { year, month } = req.query;

    const role = String(req.user.role || '').toLowerCase();
    const isSelf = req.user.employeeId === employeeId;
    const isHR = hasPermission(req.user, 'leave_view') || hasPermission(req.user, 'leave_manage') || role === 'hr';
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    const isPM = role === 'projectmanager' || role === 'project_manager' || role === 'teamlead' || role === 'reporting_manager';

    let canView = isSelf || isAdmin || (role === 'hr');

    if (!canView && isPM) {
      const { myAssignedMemberIds } = await getTeamManagementAssignmentSets(req.user.employeeId);
      if (myAssignedMemberIds.includes(employeeId)) {
        canView = true;
      }
    }

    if (!canView) return res.status(403).json({ message: 'Access denied' });

    const filter = { employee_id: employeeId };
    if (year) filter.year = Number(year);
    if (month) filter.month = Number(month);

    const ledger = await EmployeeLeaveLedger.find(filter)
      .sort({ year: -1, month: -1, leave_type: 1 })
      .lean();

    res.json(ledger);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET: Summary of all employees for a given month (for payroll integration)
router.get('/ledger-summary', auth, async (req, res) => {
  try {
    const role = String(req.user.role || '').toLowerCase();
    const isHR = role === 'hr' || hasPermission(req.user, 'leave_manage');
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    if (!isAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }
    const { year, month } = req.query;
    if (!year || !month) return res.status(400).json({ error: 'year and month required' });

    const records = await EmployeeLeaveLedger.find({
      year: Number(year),
      month: Number(month)
    }).sort({ employee_id: 1, leave_type: 1 }).lean();

    // Group by employee
    const grouped = {};
    records.forEach(r => {
      if (!grouped[r.employee_id]) {
        grouped[r.employee_id] = { employee_id: r.employee_id, employee_name: r.employee_name, year: r.year, month: r.month, CL: null, SL: null, PL: null, total_lop: 0 };
      }
      grouped[r.employee_id][r.leave_type] = r;
      grouped[r.employee_id].total_lop += (r.lop_days || 0);
    });

    res.json(Object.values(grouped));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT: Lock a ledger month after payroll processing
router.put('/ledger/:id/lock', auth, async (req, res) => {
  try {
    const role = String(req.user.role || '').toLowerCase();
    const isHR = role === 'hr' || hasPermission(req.user, 'leave_manage');
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    if (!isAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }
    const entry = await EmployeeLeaveLedger.findByIdAndUpdate(
      req.params.id,
      { $set: { is_locked: true } },
      { new: true }
    );
    if (!entry) return res.status(404).json({ error: 'Ledger entry not found' });
    res.json(entry);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT: Lock all ledger entries for a given month (batch lock for payroll)
router.put('/ledger-lock-month', auth, async (req, res) => {
  try {
    const role = String(req.user.role || '').toLowerCase();
    const isHR = role === 'hr' || hasPermission(req.user, 'leave_manage');
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    if (!isAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }
    const { year, month } = req.body;
    if (!year || !month) return res.status(400).json({ error: 'year and month required' });
    const result = await EmployeeLeaveLedger.updateMany(
      { year: Number(year), month: Number(month), is_locked: false },
      { $set: { is_locked: true } }
    );
    res.json({ success: true, lockedCount: result.modifiedCount, year, month });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================
// CURRENT MONTH LEAVE EDIT (Manual HR Correction)
// ============================================================

/**
 * PUT /leaves/current-month-edit/:employeeId
 *
 * Allows HR/Admin to manually edit the current month's leave balances.
 * Rules:
 *  1. Only the current active month can be edited.
 *  2. Month must NOT be payroll-locked.
 *  3. Both LeaveBalance and EmployeeLeaveLedger are updated atomically.
 *  4. Every change creates a LeaveAdjustmentLog audit record.
 */
router.put('/current-month-edit/:employeeId', auth, async (req, res) => {
  try {
    const role = String(req.user.role || '').toLowerCase();
    const isHR = hasPermission(req.user, 'leave_manage') || role === 'hr';
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    if (!isAdmin && !isHR) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { employeeId } = req.params;
    const { cl_balance, sl_balance, pl_balance, reason } = req.body;

    if (cl_balance === undefined && sl_balance === undefined && pl_balance === undefined) {
      return res.status(400).json({ error: 'At least one balance field (cl_balance, sl_balance, pl_balance) is required' });
    }

    // Validate employee exists
    const emp = await Employee.findOne({ employeeId }).lean();
    if (!emp) return res.status(404).json({ error: 'Employee not found' });

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    // Check if current month ledger entries exist and are not locked
    const existingEntries = await EmployeeLeaveLedger.find({
      employee_id: employeeId,
      year: currentYear,
      month: currentMonth
    }).lean();

    // Check lock status — if ANY entry for this month is locked, block the edit
    const isLocked = existingEntries.some(e => e.is_locked);
    if (isLocked) {
      return res.status(423).json({
        error: 'Payroll already locked for this month. Leave balances cannot be modified.',
        locked: true
      });
    }

    // Calculate current system used counts to keep LeaveBalance allocated field accurate
    const approvals = await LeaveApplication.find({ 
      employeeId, 
      status: 'Approved',
      startDate: { 
        $gte: new Date(currentYear, 0, 1),
        $lte: new Date(currentYear, 11, 31, 23, 59, 59)
      }
    }).lean();
    const systemCalc = calcBalanceForEmployee(emp, approvals);

    const editorId = req.user.employeeId || String(req.user._id);
    const editorName = req.user.name || req.user.employeeId || 'Admin';
    const editReason = (reason || '').trim() || 'Manual HR Adjustment';

    // Validate: CL and SL cannot be negative — only PL can go negative (LOP)
    if (cl_balance !== undefined && parseFloat(cl_balance) < 0) {
      return res.status(400).json({ error: 'Casual Leave (CL) balance cannot be negative.' });
    }
    if (sl_balance !== undefined && parseFloat(sl_balance) < 0) {
      return res.status(400).json({ error: 'Sick Leave (SL) balance cannot be negative.' });
    }

    const adjustments = [
      { type: 'CL', balanceKey: 'casual',    newVal: cl_balance },
      { type: 'SL', balanceKey: 'sick',      newVal: sl_balance },
      { type: 'PL', balanceKey: 'privilege', newVal: pl_balance }
    ].filter(a => a.newVal !== undefined && a.newVal !== null);

    const auditRecords = [];
    const ledgerUpdates = [];

    // Fetch current stored balance for old_balance audit values
    const storedBalance = await LeaveBalance.findOne({ employeeId }).lean();

    for (const adj of adjustments) {
      const newBalance = parseFloat(adj.newVal);
      if (isNaN(newBalance)) continue;

      // Old balance from stored LeaveBalance (fall back to 0)
      const oldBalance = storedBalance?.balances?.[adj.balanceKey]?.balance ?? 0;

      // Find existing ledger entry for this type/month
      const existingLedger = existingEntries.find(e => e.leave_type === adj.type);

      if (existingLedger) {
        // Update existing ledger entry
        // Recalculate: keep opening as-is, set closing to the new balance
        // (closing_balance = new manually-set balance)
        // Also adjust opening to match so that closing = opening + allocated - used still makes sense
        // Strategy: set opening_balance = newBalance (absorb the correction into opening)
        //           keep allocated_leave and used_leave unchanged
        //           closing_balance = opening_balance + allocated_leave - used_leave
        // But per spec, closing should just become the new balance directly.
        // We'll set closing_balance = newBalance and opening_balance = newBalance
        // (since this is a manual correction, the opening is being reset)
        ledgerUpdates.push(
          EmployeeLeaveLedger.findByIdAndUpdate(
            existingLedger._id,
            {
              $set: {
                opening_balance: newBalance,
                closing_balance: newBalance,
                allocated_leave: 0,
                used_leave: 0,
                // If PL is negative it means LOP days
                lop_days: (adj.type === 'PL' && newBalance < 0) ? Math.abs(newBalance) : 0
              }
            },
            { new: true }
          )
        );
      } else {
        // No ledger entry yet for this month — create one
        ledgerUpdates.push(
          EmployeeLeaveLedger.create({
            employee_id: employeeId,
            employee_name: emp.name,
            year: currentYear,
            month: currentMonth,
            leave_type: adj.type,
            opening_balance: newBalance,
            allocated_leave: 0,
            used_leave: 0,
            closing_balance: newBalance,
            carry_forward: true,
            // If PL is negative it means LOP days
            lop_days: (adj.type === 'PL' && newBalance < 0) ? Math.abs(newBalance) : 0,
            is_locked: false
          })
        );
      }

      auditRecords.push({
        employee_id: employeeId,
        employee_name: emp.name,
        year: currentYear,
        month: currentMonth,
        leave_type: adj.type,
        old_balance: oldBalance,
        new_balance: newBalance,
        reason: editReason,
        modified_by: editorId,
        modified_by_name: editorName,
        modified_at: now
      });
    }

    // Execute all ledger updates in parallel
    await Promise.all(ledgerUpdates);

    // Build the LeaveBalance update set
    const balanceSet = { 
      lastUpdated: now,
      year: currentYear
    };
    for (const adj of adjustments) {
      const newBalance = parseFloat(adj.newVal);
      if (isNaN(newBalance)) continue;
      
      const systemType = adj.balanceKey === 'casual' ? 'casual' : adj.balanceKey === 'sick' ? 'sick' : 'privilege';
      const realUsed = systemCalc.balances[systemType]?.used || 0;
      
      balanceSet[`balances.${adj.balanceKey}.balance`] = newBalance;
      balanceSet[`balances.${adj.balanceKey}.used`] = realUsed;
      balanceSet[`balances.${adj.balanceKey}.allocated`] = realUsed + newBalance;
    }

    // Recalculate total
    const clBal = adjustments.find(a => a.type === 'CL') !== undefined
      ? parseFloat(adjustments.find(a => a.type === 'CL').newVal)
      : (storedBalance?.balances?.casual?.balance ?? 0);
    const slBal = adjustments.find(a => a.type === 'SL') !== undefined
      ? parseFloat(adjustments.find(a => a.type === 'SL').newVal)
      : (storedBalance?.balances?.sick?.balance ?? 0);
    const plBal = adjustments.find(a => a.type === 'PL') !== undefined
      ? parseFloat(adjustments.find(a => a.type === 'PL').newVal)
      : (storedBalance?.balances?.privilege?.balance ?? 0);
    balanceSet['balances.totalBalance'] = (isNaN(clBal) ? 0 : clBal) + (isNaN(slBal) ? 0 : slBal) + (isNaN(plBal) ? 0 : plBal);

    // Update or create LeaveBalance document
    const updatedBalance = await LeaveBalance.findOneAndUpdate(
      { employeeId },
      { $set: balanceSet },
      { new: true, upsert: true }
    );

    // Persist audit records
    if (auditRecords.length > 0) {
      await LeaveAdjustmentLog.insertMany(auditRecords);
    }

    res.json({
      success: true,
      employeeId,
      year: currentYear,
      month: currentMonth,
      updatedBalances: updatedBalance?.balances,
      auditCount: auditRecords.length,
      message: `Leave balances updated successfully for ${currentMonth}/${currentYear}`
    });
  } catch (err) {
    console.error('[CurrentMonthEdit] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET: Fetch adjustment audit logs for an employee
router.get('/adjustment-logs/:employeeId', auth, async (req, res) => {
  try {
    const { employeeId } = req.params;
    const role = String(req.user.role || '').toLowerCase();
    const isSelf = req.user.employeeId === employeeId;
    const isHR = hasPermission(req.user, 'leave_view') || hasPermission(req.user, 'leave_manage') || role === 'hr';
    const isAdmin = role === 'admin' || role === 'director' || role === 'manager';
    const isPM = role === 'projectmanager' || role === 'project_manager' || role === 'teamlead' || role === 'reporting_manager';

    let canView = isSelf || isAdmin || (role === 'hr');

    if (!canView && isPM) {
      const { myAssignedMemberIds } = await getTeamManagementAssignmentSets(req.user.employeeId);
      if (myAssignedMemberIds.includes(employeeId)) {
        canView = true;
      }
    }

    if (!canView) return res.status(403).json({ message: 'Access denied' });
    const { year, month } = req.query;
    const filter = { employee_id: employeeId };
    if (year) filter.year = Number(year);
    if (month) filter.month = Number(month);

    const logs = await LeaveAdjustmentLog.find(filter)
      .sort({ modified_at: -1 })
      .limit(100)
      .lean();

    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
