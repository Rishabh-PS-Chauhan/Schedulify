const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Timetable = require('../models/Timetable');
const Batch = require('../models/Batch');
const Subject = require('../models/Subject');
const Faculty = require('../models/Faculty');
const Classroom = require('../models/Classroom');
const { authenticateToken, requireAdmin, requireFaculty } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/timetables
// @desc    Get all timetables with filtering and pagination
// @access  Private
router.get('/', [
  authenticateToken,
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('status').optional().isIn(['draft', 'pending', 'approved', 'rejected', 'active', 'completed', 'cancelled']).withMessage('Invalid status'),
  query('batch').optional().isMongoId().withMessage('Invalid batch ID'),
  query('faculty').optional().isMongoId().withMessage('Invalid faculty ID'),
  query('classroom').optional().isMongoId().withMessage('Invalid classroom ID'),
  query('day').optional().isIn(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']).withMessage('Invalid day'),
  query('semester').optional().isInt({ min: 1, max: 8 }).withMessage('Semester must be between 1 and 8'),
  query('academicYear').optional().trim().isLength({ max: 20 }).withMessage('Academic year too long')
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

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Build filter object
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.batch) filter.batch = req.query.batch;
    if (req.query.faculty) filter.faculty = req.query.faculty;
    if (req.query.classroom) filter.classroom = req.query.classroom;
    if (req.query.day) filter.day = req.query.day;
    if (req.query.semester) filter.semester = parseInt(req.query.semester);
    if (req.query.academicYear) filter.academicYear = new RegExp(req.query.academicYear, 'i');

    // Get timetables with pagination and populate references
    const timetables = await Timetable.find(filter)
      .populate('batch', 'name year department')
      .populate('subject', 'name code credits')
      .populate('faculty', 'name email employeeId department')
      .populate('classroom', 'name capacity type building floor')
      .populate('approvedBy', 'name email role')
      .sort({ day: 1, startTime: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Timetable.countDocuments(filter);
    const totalPages = Math.ceil(total / limit);

    res.json({
      status: 'success',
      data: {
        timetables: timetables.map(timetable => ({
          ...timetable,
          statusDisplay: timetable.statusDisplay,
          dayDisplay: timetable.dayDisplay,
          timeSlotDisplay: timetable.timeSlotDisplay,
          durationMinutes: timetable.durationMinutes
        })),
        pagination: {
          currentPage: page,
          totalPages,
          totalItems: total,
          itemsPerPage: limit,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      }
    });

  } catch (error) {
    console.error('Get timetables error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch timetables',
      error: error.message
    });
  }
});

// @route   GET /api/timetables/:id
// @desc    Get single timetable by ID
// @access  Private
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id)
      .populate('batch', 'name year department')
      .populate('subject', 'name code credits description')
      .populate('faculty', 'name email employeeId department')
      .populate('classroom', 'name capacity type building floor')
      .populate('approvedBy', 'name email role')
      .populate('conflicts.timetableId', 'day startTime endTime');
    
    if (!timetable) {
      return res.status(404).json({
        status: 'error',
        message: 'Timetable not found'
      });
    }

    res.json({
      status: 'success',
      data: {
        timetable: timetable.fullInfo
      }
    });

  } catch (error) {
    console.error('Get timetable error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch timetable',
      error: error.message
    });
  }
});

// @route   POST /api/timetables
// @desc    Create new timetable
// @access  Private (Admin/Faculty)
router.post('/', [
  authenticateToken,
  requireFaculty,
  body('batch').isMongoId().withMessage('Invalid batch ID'),
  body('subject').isMongoId().withMessage('Invalid subject ID'),
  body('faculty').isMongoId().withMessage('Invalid faculty ID'),
  body('classroom').isMongoId().withMessage('Invalid classroom ID'),
  body('day').isIn(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']).withMessage('Invalid day'),
  body('startTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:MM format'),
  body('endTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:MM format'),
  body('classesPerWeek').isInt({ min: 1, max: 7 }).withMessage('Classes per week must be between 1 and 7'),
  body('semester').isInt({ min: 1, max: 8 }).withMessage('Semester must be between 1 and 8'),
  body('academicYear').trim().isLength({ min: 1, max: 20 }).withMessage('Academic year must be between 1 and 20 characters'),
  body('isRecurring').optional().isBoolean().withMessage('isRecurring must be boolean'),
  body('recurringPattern').optional().isIn(['weekly', 'biweekly', 'monthly']).withMessage('Invalid recurring pattern'),
  body('endDate').optional().isISO8601().withMessage('End date must be valid'),
  body('notes').optional().trim().isLength({ max: 1000 }).withMessage('Notes cannot exceed 1000 characters')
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

    const { batch, subject, faculty, classroom, day, startTime, endTime, classesPerWeek, semester, academicYear, isRecurring, recurringPattern, endDate, notes } = req.body;

    // Validate time
    const start = new Date(`2000-01-01T${startTime}:00`);
    const end = new Date(`2000-01-01T${endTime}:00`);
    
    if (start >= end) {
      return res.status(400).json({
        status: 'error',
        message: 'Start time must be before end time'
      });
    }

    // Verify all references exist
    const [batchExists, subjectExists, facultyExists, classroomExists] = await Promise.all([
      Batch.findById(batch),
      Subject.findById(subject),
      Faculty.findById(faculty),
      Classroom.findById(classroom)
    ]);

    if (!batchExists) {
      return res.status(400).json({
        status: 'error',
        message: 'Batch not found'
      });
    }
    if (!subjectExists) {
      return res.status(400).json({
        status: 'error',
        message: 'Subject not found'
      });
    }
    if (!facultyExists) {
      return res.status(400).json({
        status: 'error',
        message: 'Faculty not found'
      });
    }
    if (!classroomExists) {
      return res.status(400).json({
        status: 'error',
        message: 'Classroom not found'
      });
    }

    // Check for conflicts
    const conflicts = await checkConflicts({
      faculty,
      classroom,
      batch,
      day,
      startTime,
      endTime,
      excludeId: null
    });

    const timetable = new Timetable({
      batch,
      subject,
      faculty,
      classroom,
      day,
      startTime,
      endTime,
      classesPerWeek,
      semester,
      academicYear,
      isRecurring: isRecurring || true,
      recurringPattern: recurringPattern || 'weekly',
      endDate: endDate ? new Date(endDate) : null,
      notes,
      conflicts
    });

    await timetable.save();

    // Populate the created timetable
    await timetable.populate('batch', 'name year department');
    await timetable.populate('subject', 'name code credits');
    await timetable.populate('faculty', 'name email employeeId department');
    await timetable.populate('classroom', 'name capacity type building floor');

    res.status(201).json({
      status: 'success',
      message: 'Timetable created successfully',
      data: {
        timetable: timetable.fullInfo
      }
    });

  } catch (error) {
    console.error('Create timetable error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create timetable',
      error: error.message
    });
  }
});

// @route   PUT /api/timetables/:id
// @desc    Update timetable
// @access  Private (Admin/Faculty)
router.put('/:id', [
  authenticateToken,
  requireFaculty,
  body('batch').optional().isMongoId().withMessage('Invalid batch ID'),
  body('subject').optional().isMongoId().withMessage('Invalid subject ID'),
  body('faculty').optional().isMongoId().withMessage('Invalid faculty ID'),
  body('classroom').optional().isMongoId().withMessage('Invalid classroom ID'),
  body('day').optional().isIn(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']).withMessage('Invalid day'),
  body('startTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:MM format'),
  body('endTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:MM format'),
  body('classesPerWeek').optional().isInt({ min: 1, max: 7 }).withMessage('Classes per week must be between 1 and 7'),
  body('semester').optional().isInt({ min: 1, max: 8 }).withMessage('Semester must be between 1 and 8'),
  body('academicYear').optional().trim().isLength({ min: 1, max: 20 }).withMessage('Academic year must be between 1 and 20 characters'),
  body('status').optional().isIn(['draft', 'pending', 'approved', 'rejected', 'active', 'completed', 'cancelled']).withMessage('Invalid status'),
  body('notes').optional().trim().isLength({ max: 1000 }).withMessage('Notes cannot exceed 1000 characters')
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

    const timetable = await Timetable.findById(req.params.id);
    if (!timetable) {
      return res.status(404).json({
        status: 'error',
        message: 'Timetable not found'
      });
    }

    // Check for conflicts if time/classroom/faculty is being changed
    if (req.body.startTime || req.body.endTime || req.body.faculty || req.body.classroom || req.body.day) {
      const conflicts = await checkConflicts({
        faculty: req.body.faculty || timetable.faculty,
        classroom: req.body.classroom || timetable.classroom,
        batch: req.body.batch || timetable.batch,
        day: req.body.day || timetable.day,
        startTime: req.body.startTime || timetable.startTime,
        endTime: req.body.endTime || timetable.endTime,
        excludeId: timetable._id
      });

      req.body.conflicts = conflicts;
    }

    const updatedTimetable = await Timetable.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('batch', 'name year department')
     .populate('subject', 'name code credits')
     .populate('faculty', 'name email employeeId department')
     .populate('classroom', 'name capacity type building floor')
     .populate('approvedBy', 'name email role');

    res.json({
      status: 'success',
      message: 'Timetable updated successfully',
      data: {
        timetable: updatedTimetable.fullInfo
      }
    });

  } catch (error) {
    console.error('Update timetable error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update timetable',
      error: error.message
    });
  }
});

// @route   DELETE /api/timetables/:id
// @desc    Delete timetable
// @access  Private (Admin only)
router.delete('/:id', [
  authenticateToken,
  requireAdmin
], async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id);
    if (!timetable) {
      return res.status(404).json({
        status: 'error',
        message: 'Timetable not found'
      });
    }

    await Timetable.findByIdAndDelete(req.params.id);

    res.json({
      status: 'success',
      message: 'Timetable deleted successfully'
    });

  } catch (error) {
    console.error('Delete timetable error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete timetable',
      error: error.message
    });
  }
});

// @route   POST /api/timetables/:id/approve
// @desc    Approve timetable
// @access  Private (Admin/Faculty)
router.post('/:id/approve', authenticateToken, requireFaculty, async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id);
    if (!timetable) {
      return res.status(404).json({
        status: 'error',
        message: 'Timetable not found'
      });
    }

    if (timetable.status !== 'pending') {
      return res.status(400).json({
        status: 'error',
        message: 'Only pending timetables can be approved'
      });
    }

    timetable.status = 'approved';
    timetable.approvedBy = req.user._id;
    timetable.approvedAt = new Date();

    await timetable.save();

    // Populate the updated timetable
    await timetable.populate('batch', 'name year department');
    await timetable.populate('subject', 'name code credits');
    await timetable.populate('faculty', 'name email employeeId department');
    await timetable.populate('classroom', 'name capacity type building floor');
    await timetable.populate('approvedBy', 'name email role');

    res.json({
      status: 'success',
      message: 'Timetable approved successfully',
      data: {
        timetable: timetable.fullInfo
      }
    });

  } catch (error) {
    console.error('Approve timetable error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to approve timetable',
      error: error.message
    });
  }
});

// @route   POST /api/timetables/:id/reject
// @desc    Reject timetable
// @access  Private (Admin/Faculty)
router.post('/:id/reject', [
  authenticateToken,
  requireFaculty,
  body('rejectionReason').trim().isLength({ min: 10, max: 500 }).withMessage('Rejection reason must be between 10 and 500 characters')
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

    const timetable = await Timetable.findById(req.params.id);
    if (!timetable) {
      return res.status(404).json({
        status: 'error',
        message: 'Timetable not found'
      });
    }

    if (timetable.status !== 'pending') {
      return res.status(400).json({
        status: 'error',
        message: 'Only pending timetables can be rejected'
      });
    }

    timetable.status = 'rejected';
    timetable.approvedBy = req.user._id;
    timetable.approvedAt = new Date();
    timetable.rejectionReason = req.body.rejectionReason;

    await timetable.save();

    // Populate the updated timetable
    await timetable.populate('batch', 'name year department');
    await timetable.populate('subject', 'name code credits');
    await timetable.populate('faculty', 'name email employeeId department');
    await timetable.populate('classroom', 'name capacity type building floor');
    await timetable.populate('approvedBy', 'name email role');

    res.json({
      status: 'success',
      message: 'Timetable rejected successfully',
      data: {
        timetable: timetable.fullInfo
      }
    });

  } catch (error) {
    console.error('Reject timetable error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to reject timetable',
      error: error.message
    });
  }
});

// Helper function to check for conflicts
async function checkConflicts({ faculty, classroom, batch, day, startTime, endTime, excludeId }) {
  const conflicts = [];

  // Check faculty conflicts
  const facultyConflicts = await Timetable.find({
    faculty,
    day,
    status: { $in: ['pending', 'approved', 'active'] },
    _id: { $ne: excludeId },
    $or: [
      {
        startTime: { $lt: endTime },
        endTime: { $gt: startTime }
      }
    ]
  });

  facultyConflicts.forEach(conflict => {
    conflicts.push({
      timetableId: conflict._id,
      conflictType: 'faculty',
      description: `Faculty has another class at ${conflict.startTime}-${conflict.endTime}`
    });
  });

  // Check classroom conflicts
  const classroomConflicts = await Timetable.find({
    classroom,
    day,
    status: { $in: ['pending', 'approved', 'active'] },
    _id: { $ne: excludeId },
    $or: [
      {
        startTime: { $lt: endTime },
        endTime: { $gt: startTime }
      }
    ]
  });

  classroomConflicts.forEach(conflict => {
    conflicts.push({
      timetableId: conflict._id,
      conflictType: 'classroom',
      description: `Classroom is occupied by another class at ${conflict.startTime}-${conflict.endTime}`
    });
  });

  // Check batch conflicts
  const batchConflicts = await Timetable.find({
    batch,
    day,
    status: { $in: ['pending', 'approved', 'active'] },
    _id: { $ne: excludeId },
    $or: [
      {
        startTime: { $lt: endTime },
        endTime: { $gt: startTime }
      }
    ]
  });

  batchConflicts.forEach(conflict => {
    conflicts.push({
      timetableId: conflict._id,
      conflictType: 'batch',
      description: `Batch has another class at ${conflict.startTime}-${conflict.endTime}`
    });
  });

  return conflicts;
}

module.exports = router;
