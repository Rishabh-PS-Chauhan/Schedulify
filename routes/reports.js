const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Timetable = require('../models/Timetable');
const Leave = require('../models/Leave');
const Faculty = require('../models/Faculty');
const Classroom = require('../models/Classroom');
const Batch = require('../models/Batch');
const Subject = require('../models/Subject');
const User = require('../models/User');
const { authenticateToken, requireAdmin, requireFaculty } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/reports
// @desc    Get available reports
// @access  Private
router.get('/', authenticateToken, async (req, res) => {
  try {
    const reports = [
      {
        id: 'faculty-workload',
        name: 'Faculty Workload Report',
        description: 'Shows teaching load and schedule for each faculty member',
        category: 'Faculty',
        parameters: ['faculty', 'semester', 'academicYear']
      },
      {
        id: 'classroom-utilization',
        name: 'Classroom Utilization Report',
        description: 'Shows how efficiently classrooms are being used',
        category: 'Infrastructure',
        parameters: ['classroom', 'semester', 'academicYear']
      },
      {
        id: 'timetable-conflicts',
        name: 'Timetable Conflicts Report',
        description: 'Lists all scheduling conflicts and overlaps',
        category: 'Scheduling',
        parameters: ['semester', 'academicYear']
      },
      {
        id: 'leave-summary',
        name: 'Leave Summary Report',
        description: 'Summary of leave applications and approvals',
        category: 'Human Resources',
        parameters: ['faculty', 'startDate', 'endDate', 'status']
      },
      {
        id: 'batch-schedule',
        name: 'Batch Schedule Report',
        description: 'Complete schedule for a specific batch',
        category: 'Academic',
        parameters: ['batch', 'semester', 'academicYear']
      },
      {
        id: 'subject-coverage',
        name: 'Subject Coverage Report',
        description: 'Shows which subjects are covered and by whom',
        category: 'Academic',
        parameters: ['subject', 'semester', 'academicYear']
      }
    ];

    res.json({
      status: 'success',
      data: {
        reports
      }
    });

  } catch (error) {
    console.error('Get reports error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch reports',
      error: error.message
    });
  }
});

// @route   POST /api/reports/generate
// @desc    Generate a specific report
// @access  Private
router.post('/generate', [
  authenticateToken,
  body('reportType').isIn(['faculty-workload', 'classroom-utilization', 'timetable-conflicts', 'leave-summary', 'batch-schedule', 'subject-coverage']).withMessage('Invalid report type'),
  body('parameters').isObject().withMessage('Parameters must be an object'),
  body('format').optional().isIn(['json', 'csv']).withMessage('Format must be json or csv')
], async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { reportType, parameters, format = 'json' } = req.body;
    let reportData = {};

    switch (reportType) {
      case 'faculty-workload':
        reportData = await generateFacultyWorkloadReport(parameters);
        break;
      case 'classroom-utilization':
        reportData = await generateClassroomUtilizationReport(parameters);
        break;
      case 'timetable-conflicts':
        reportData = await generateTimetableConflictsReport(parameters);
        break;
      case 'leave-summary':
        reportData = await generateLeaveSummaryReport(parameters);
        break;
      case 'batch-schedule':
        reportData = await generateBatchScheduleReport(parameters);
        break;
      case 'subject-coverage':
        reportData = await generateSubjectCoverageReport(parameters);
        break;
      default:
        return res.status(400).json({
          status: 'error',
          message: 'Invalid report type'
        });
    }

    res.json({
      status: 'success',
      data: {
        reportType,
        generatedAt: new Date().toISOString(),
        format,
        data: reportData
      }
    });

  } catch (error) {
    console.error('Generate report error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to generate report',
      error: error.message
    });
  }
});

// @route   GET /api/reports/:id/export
// @desc    Export report in specific format
// @access  Private
router.get('/:id/export', [
  authenticateToken,
  query('format').isIn(['csv', 'pdf', 'excel']).withMessage('Format must be csv, pdf, or excel')
], async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const { format } = req.query;

    // For now, return a placeholder response
    // In a real implementation, you would generate the actual file
    res.json({
      status: 'success',
      message: `Export functionality for ${id} in ${format} format is not yet implemented`,
      data: {
        reportId: id,
        format,
        downloadUrl: null // Would contain the actual download URL
      }
    });

  } catch (error) {
    console.error('Export report error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to export report',
      error: error.message
    });
  }
});

// Helper functions for generating reports

async function generateFacultyWorkloadReport(parameters) {
  const { faculty, semester, academicYear } = parameters;
  
  const filter = {};
  if (faculty) filter.faculty = faculty;
  if (semester) filter.semester = parseInt(semester);
  if (academicYear) filter.academicYear = new RegExp(academicYear, 'i');
  filter.status = { $in: ['approved', 'active'] };

  const timetables = await Timetable.find(filter)
    .populate('faculty', 'name email employeeId department')
    .populate('subject', 'name code credits')
    .populate('batch', 'name year department')
    .populate('classroom', 'name capacity type')
    .lean();

  // Group by faculty
  const facultyWorkload = {};
  timetables.forEach(timetable => {
    const facultyId = timetable.faculty._id.toString();
    if (!facultyWorkload[facultyId]) {
      facultyWorkload[facultyId] = {
        faculty: timetable.faculty,
        totalClasses: 0,
        totalHours: 0,
        subjects: new Set(),
        batches: new Set(),
        classrooms: new Set(),
        schedule: []
      };
    }

    const duration = timetable.durationMinutes || 60; // Default 1 hour
    facultyWorkload[facultyId].totalClasses += timetable.classesPerWeek;
    facultyWorkload[facultyId].totalHours += (timetable.classesPerWeek * duration) / 60;
    facultyWorkload[facultyId].subjects.add(timetable.subject.name);
    facultyWorkload[facultyId].batches.add(timetable.batch.name);
    facultyWorkload[facultyId].classrooms.add(timetable.classroom.name);
    facultyWorkload[facultyId].schedule.push({
      day: timetable.day,
      startTime: timetable.startTime,
      endTime: timetable.endTime,
      subject: timetable.subject.name,
      batch: timetable.batch.name,
      classroom: timetable.classroom.name
    });
  });

  // Convert sets to arrays and calculate statistics
  const result = Object.values(facultyWorkload).map(workload => ({
    ...workload,
    subjects: Array.from(workload.subjects),
    batches: Array.from(workload.batches),
    classrooms: Array.from(workload.classrooms),
    averageHoursPerWeek: workload.totalHours,
    workloadPercentage: Math.min(100, (workload.totalHours / 40) * 100) // Assuming 40 hours as full load
  }));

  return {
    summary: {
      totalFaculty: result.length,
      averageWorkload: result.reduce((sum, f) => sum + f.workloadPercentage, 0) / result.length,
      totalClasses: result.reduce((sum, f) => sum + f.totalClasses, 0)
    },
    facultyWorkload: result
  };
}

async function generateClassroomUtilizationReport(parameters) {
  const { classroom, semester, academicYear } = parameters;
  
  const filter = {};
  if (classroom) filter.classroom = classroom;
  if (semester) filter.semester = parseInt(semester);
  if (academicYear) filter.academicYear = new RegExp(academicYear, 'i');
  filter.status = { $in: ['approved', 'active'] };

  const timetables = await Timetable.find(filter)
    .populate('classroom', 'name capacity type building floor')
    .populate('subject', 'name code')
    .populate('faculty', 'name email')
    .populate('batch', 'name year')
    .lean();

  // Group by classroom
  const classroomUtilization = {};
  timetables.forEach(timetable => {
    const classroomId = timetable.classroom._id.toString();
    if (!classroomUtilization[classroomId]) {
      classroomUtilization[classroomId] = {
        classroom: timetable.classroom,
        totalSlots: 0,
        totalHours: 0,
        utilization: {},
        schedule: []
      };
    }

    const duration = timetable.durationMinutes || 60;
    classroomUtilization[classroomId].totalSlots += timetable.classesPerWeek;
    classroomUtilization[classroomId].totalHours += (timetable.classesPerWeek * duration) / 60;
    
    // Track utilization by day
    const day = timetable.day;
    if (!classroomUtilization[classroomId].utilization[day]) {
      classroomUtilization[classroomId].utilization[day] = 0;
    }
    classroomUtilization[classroomId].utilization[day] += (timetable.classesPerWeek * duration) / 60;

    classroomUtilization[classroomId].schedule.push({
      day: timetable.day,
      startTime: timetable.startTime,
      endTime: timetable.endTime,
      subject: timetable.subject.name,
      faculty: timetable.faculty.name,
      batch: timetable.batch.name
    });
  });

  // Calculate utilization percentages
  const result = Object.values(classroomUtilization).map(util => ({
    ...util,
    weeklyUtilization: (util.totalHours / (7 * 12)) * 100, // Assuming 12 hours per day, 7 days
    dailyUtilization: Object.entries(util.utilization).map(([day, hours]) => ({
      day,
      hours,
      percentage: (hours / 12) * 100
    }))
  }));

  return {
    summary: {
      totalClassrooms: result.length,
      averageUtilization: result.reduce((sum, c) => sum + c.weeklyUtilization, 0) / result.length,
      totalHours: result.reduce((sum, c) => sum + c.totalHours, 0)
    },
    classroomUtilization: result
  };
}

async function generateTimetableConflictsReport(parameters) {
  const { semester, academicYear } = parameters;
  
  const filter = {};
  if (semester) filter.semester = parseInt(semester);
  if (academicYear) filter.academicYear = new RegExp(academicYear, 'i');
  filter.status = { $in: ['pending', 'approved', 'active'] };

  const timetables = await Timetable.find(filter)
    .populate('faculty', 'name email employeeId')
    .populate('classroom', 'name capacity type')
    .populate('batch', 'name year department')
    .populate('subject', 'name code')
    .lean();

  const conflicts = [];

  // Check for faculty conflicts
  const facultyConflicts = {};
  timetables.forEach(timetable => {
    const key = `${timetable.faculty._id}-${timetable.day}-${timetable.startTime}-${timetable.endTime}`;
    if (facultyConflicts[key]) {
      conflicts.push({
        type: 'faculty',
        faculty: timetable.faculty.name,
        day: timetable.day,
        time: `${timetable.startTime}-${timetable.endTime}`,
        conflictingTimetables: [facultyConflicts[key], timetable]
      });
    } else {
      facultyConflicts[key] = timetable;
    }
  });

  // Check for classroom conflicts
  const classroomConflicts = {};
  timetables.forEach(timetable => {
    const key = `${timetable.classroom._id}-${timetable.day}-${timetable.startTime}-${timetable.endTime}`;
    if (classroomConflicts[key]) {
      conflicts.push({
        type: 'classroom',
        classroom: timetable.classroom.name,
        day: timetable.day,
        time: `${timetable.startTime}-${timetable.endTime}`,
        conflictingTimetables: [classroomConflicts[key], timetable]
      });
    } else {
      classroomConflicts[key] = timetable;
    }
  });

  // Check for batch conflicts
  const batchConflicts = {};
  timetables.forEach(timetable => {
    const key = `${timetable.batch._id}-${timetable.day}-${timetable.startTime}-${timetable.endTime}`;
    if (batchConflicts[key]) {
      conflicts.push({
        type: 'batch',
        batch: timetable.batch.name,
        day: timetable.day,
        time: `${timetable.startTime}-${timetable.endTime}`,
        conflictingTimetables: [batchConflicts[key], timetable]
      });
    } else {
      batchConflicts[key] = timetable;
    }
  });

  return {
    summary: {
      totalConflicts: conflicts.length,
      facultyConflicts: conflicts.filter(c => c.type === 'faculty').length,
      classroomConflicts: conflicts.filter(c => c.type === 'classroom').length,
      batchConflicts: conflicts.filter(c => c.type === 'batch').length
    },
    conflicts
  };
}

async function generateLeaveSummaryReport(parameters) {
  const { faculty, startDate, endDate, status } = parameters;
  
  const filter = {};
  if (faculty) filter.faculty = faculty;
  if (startDate) filter.startDate = { $gte: new Date(startDate) };
  if (endDate) filter.endDate = { $lte: new Date(endDate) };
  if (status) filter.status = status;

  const leaves = await Leave.find(filter)
    .populate('faculty', 'name email employeeId department')
    .populate('student', 'name email studentId department')
    .populate('approvedBy', 'name email role')
    .sort({ createdAt: -1 })
    .lean();

  // Group by status
  const statusSummary = {};
  leaves.forEach(leave => {
    if (!statusSummary[leave.status]) {
      statusSummary[leave.status] = 0;
    }
    statusSummary[leave.status]++;
  });

  // Group by leave type
  const typeSummary = {};
  leaves.forEach(leave => {
    if (!typeSummary[leave.leaveType]) {
      typeSummary[leave.leaveType] = 0;
    }
    typeSummary[leave.leaveType]++;
  });

  // Group by faculty
  const facultySummary = {};
  leaves.forEach(leave => {
    if (leave.faculty) {
      const facultyId = leave.faculty._id.toString();
      if (!facultySummary[facultyId]) {
        facultySummary[facultyId] = {
          faculty: leave.faculty,
          totalLeaves: 0,
          totalDays: 0,
          leaves: []
        };
      }
      facultySummary[facultyId].totalLeaves++;
      facultySummary[facultyId].totalDays += leave.totalDays || 0;
      facultySummary[facultyId].leaves.push(leave);
    }
  });

  return {
    summary: {
      totalLeaves: leaves.length,
      totalDays: leaves.reduce((sum, leave) => sum + (leave.totalDays || 0), 0),
      averageDaysPerLeave: leaves.length > 0 ? leaves.reduce((sum, leave) => sum + (leave.totalDays || 0), 0) / leaves.length : 0
    },
    statusSummary,
    typeSummary,
    facultySummary: Object.values(facultySummary)
  };
}

async function generateBatchScheduleReport(parameters) {
  const { batch, semester, academicYear } = parameters;
  
  const filter = {};
  if (batch) filter.batch = batch;
  if (semester) filter.semester = parseInt(semester);
  if (academicYear) filter.academicYear = new RegExp(academicYear, 'i');
  filter.status = { $in: ['approved', 'active'] };

  const timetables = await Timetable.find(filter)
    .populate('subject', 'name code credits')
    .populate('faculty', 'name email employeeId department')
    .populate('classroom', 'name capacity type building floor')
    .populate('batch', 'name year department')
    .sort({ day: 1, startTime: 1 })
    .lean();

  // Group by day
  const weeklySchedule = {
    monday: [],
    tuesday: [],
    wednesday: [],
    thursday: [],
    friday: [],
    saturday: [],
    sunday: []
  };

  timetables.forEach(timetable => {
    weeklySchedule[timetable.day].push({
      startTime: timetable.startTime,
      endTime: timetable.endTime,
      subject: timetable.subject.name,
      faculty: timetable.faculty.name,
      classroom: timetable.classroom.name,
      classesPerWeek: timetable.classesPerWeek
    });
  });

  // Calculate statistics
  const totalSubjects = new Set(timetables.map(t => t.subject.name)).size;
  const totalFaculty = new Set(timetables.map(t => t.faculty.name)).size;
  const totalClassrooms = new Set(timetables.map(t => t.classroom.name)).size;
  const totalHours = timetables.reduce((sum, t) => sum + ((t.durationMinutes || 60) * t.classesPerWeek) / 60, 0);

  return {
    batch: timetables[0]?.batch || null,
    semester,
    academicYear,
    summary: {
      totalSubjects,
      totalFaculty,
      totalClassrooms,
      totalHours,
      totalClasses: timetables.reduce((sum, t) => sum + t.classesPerWeek, 0)
    },
    weeklySchedule
  };
}

async function generateSubjectCoverageReport(parameters) {
  const { subject, semester, academicYear } = parameters;
  
  const filter = {};
  if (subject) filter.subject = subject;
  if (semester) filter.semester = parseInt(semester);
  if (academicYear) filter.academicYear = new RegExp(academicYear, 'i');
  filter.status = { $in: ['approved', 'active'] };

  const timetables = await Timetable.find(filter)
    .populate('subject', 'name code credits description')
    .populate('faculty', 'name email employeeId department')
    .populate('batch', 'name year department')
    .populate('classroom', 'name capacity type')
    .lean();

  // Group by subject
  const subjectCoverage = {};
  timetables.forEach(timetable => {
    const subjectId = timetable.subject._id.toString();
    if (!subjectCoverage[subjectId]) {
      subjectCoverage[subjectId] = {
        subject: timetable.subject,
        totalClasses: 0,
        totalHours: 0,
        faculty: new Set(),
        batches: new Set(),
        classrooms: new Set(),
        schedule: []
      };
    }

    const duration = timetable.durationMinutes || 60;
    subjectCoverage[subjectId].totalClasses += timetable.classesPerWeek;
    subjectCoverage[subjectId].totalHours += (timetable.classesPerWeek * duration) / 60;
    subjectCoverage[subjectId].faculty.add(timetable.faculty.name);
    subjectCoverage[subjectId].batches.add(timetable.batch.name);
    subjectCoverage[subjectId].classrooms.add(timetable.classroom.name);
    subjectCoverage[subjectId].schedule.push({
      day: timetable.day,
      startTime: timetable.startTime,
      endTime: timetable.endTime,
      faculty: timetable.faculty.name,
      batch: timetable.batch.name,
      classroom: timetable.classroom.name
    });
  });

  // Convert sets to arrays
  const result = Object.values(subjectCoverage).map(coverage => ({
    ...coverage,
    faculty: Array.from(coverage.faculty),
    batches: Array.from(coverage.batches),
    classrooms: Array.from(coverage.classrooms)
  }));

  return {
    summary: {
      totalSubjects: result.length,
      totalClasses: result.reduce((sum, s) => sum + s.totalClasses, 0),
      totalHours: result.reduce((sum, s) => sum + s.totalHours, 0)
    },
    subjectCoverage: result
  };
}

module.exports = router;
