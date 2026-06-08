const express = require('express');
const { body, validationResult, query } = require('express-validator');
const FixedSlot = require('../models/FixedSlot');
const Faculty = require('../models/Faculty');
const Classroom = require('../models/Classroom');
const { authenticateToken, requireAdmin, requireFaculty } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/fixed-slots
// @desc    Get all fixed slots with filtering and pagination
// @access  Private
router.get('/', [
  authenticateToken,
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('faculty').optional().isMongoId().withMessage('Invalid faculty ID'),
  query('classroom').optional().isMongoId().withMessage('Invalid classroom ID'),
  query('day').optional().isIn(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']).withMessage('Invalid day'),
  query('purpose').optional().isIn(['office_hours', 'research', 'meeting', 'consultation', 'other']).withMessage('Invalid purpose'),
  query('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
  query('status').optional().isIn(['pending', 'approved', 'rejected', 'active', 'inactive']).withMessage('Invalid status'),
  query('search').optional().trim().isLength({ max: 100 }).withMessage('Search term too long')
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
    if (req.query.faculty) filter.faculty = req.query.faculty;
    if (req.query.classroom) filter.classroom = req.query.classroom;
    if (req.query.day) filter.day = req.query.day;
    if (req.query.purpose) filter.purpose = req.query.purpose;
    if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      filter.$or = [
        { description: new RegExp(req.query.search, 'i') }
      ];
    }

    // Get fixed slots with pagination and populate references
    const fixedSlots = await FixedSlot.find(filter)
      .populate('faculty', 'name email employeeId department')
      .populate('classroom', 'name capacity type building floor')
      .populate('createdBy', 'name email role')
      .populate('approvedBy', 'name email role')
      .sort({ day: 1, startTime: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await FixedSlot.countDocuments(filter);
    const totalPages = Math.ceil(total / limit);

    res.json({
      status: 'success',
      data: {
        fixedSlots: fixedSlots.map(slot => ({
          ...slot,
          statusDisplay: slot.statusDisplay,
          dayDisplay: slot.dayDisplay,
          timeSlotDisplay: slot.timeSlotDisplay,
          purposeDisplay: slot.purposeDisplay,
          durationMinutes: slot.durationMinutes,
          isCurrentlyActive: slot.isCurrentlyActive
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
    console.error('Get fixed slots error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch fixed slots',
      error: error.message
    });
  }
});

// @route   GET /api/fixed-slots/:id
// @desc    Get single fixed slot by ID
// @access  Private
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const fixedSlot = await FixedSlot.findById(req.params.id)
      .populate('faculty', 'name email employeeId department')
      .populate('classroom', 'name capacity type building floor')
      .populate('createdBy', 'name email role')
      .populate('approvedBy', 'name email role');
    
    if (!fixedSlot) {
      return res.status(404).json({
        status: 'error',
        message: 'Fixed slot not found'
      });
    }

    res.json({
      status: 'success',
      data: {
        fixedSlot: fixedSlot.fullInfo
      }
    });

  } catch (error) {
    console.error('Get fixed slot error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch fixed slot',
      error: error.message
    });
  }
});

// @route   POST /api/fixed-slots
// @desc    Create new fixed slot
// @access  Private (Admin/Faculty)
router.post('/', [
  authenticateToken,
  requireFaculty,
  body('faculty').isMongoId().withMessage('Invalid faculty ID'),
  body('classroom').isMongoId().withMessage('Invalid classroom ID'),
  body('day').isIn(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']).withMessage('Invalid day'),
  body('startTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:MM format'),
  body('endTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:MM format'),
  body('purpose').isIn(['office_hours', 'research', 'meeting', 'consultation', 'other']).withMessage('Invalid purpose'),
  body('startDate').isISO8601().withMessage('Start date must be valid'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
  body('isRecurring').optional().isBoolean().withMessage('isRecurring must be boolean'),
  body('recurringPattern').optional().isIn(['weekly', 'biweekly', 'monthly']).withMessage('Invalid recurring pattern'),
  body('endDate').optional().isISO8601().withMessage('End date must be valid'),
  body('priority').optional().isInt({ min: 1, max: 10 }).withMessage('Priority must be between 1 and 10')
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

    const { faculty, classroom, day, startTime, endTime, purpose, startDate, description, isRecurring, recurringPattern, endDate, priority } = req.body;

    // Validate time
    const start = new Date(`2000-01-01T${startTime}:00`);
    const end = new Date(`2000-01-01T${endTime}:00`);
    
    if (start >= end) {
      return res.status(400).json({
        status: 'error',
        message: 'Start time must be before end time'
      });
    }

    // Verify faculty and classroom exist
    const [facultyExists, classroomExists] = await Promise.all([
      Faculty.findById(faculty),
      Classroom.findById(classroom)
    ]);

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
    const conflicts = await checkFixedSlotConflicts({
      faculty,
      classroom,
      day,
      startTime,
      endTime,
      excludeId: null
    });

    const fixedSlot = new FixedSlot({
      faculty,
      classroom,
      day,
      startTime,
      endTime,
      purpose,
      startDate: new Date(startDate),
      description,
      isRecurring: isRecurring || true,
      recurringPattern: recurringPattern || 'weekly',
      endDate: endDate ? new Date(endDate) : null,
      priority: priority || 5,
      createdBy: req.user._id
    });

    await fixedSlot.save();

    // Populate the created fixed slot
    await fixedSlot.populate('faculty', 'name email employeeId department');
    await fixedSlot.populate('classroom', 'name capacity type building floor');
    await fixedSlot.populate('createdBy', 'name email role');

    res.status(201).json({
      status: 'success',
      message: 'Fixed slot created successfully',
      data: {
        fixedSlot: fixedSlot.fullInfo
      }
    });

  } catch (error) {
    console.error('Create fixed slot error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create fixed slot',
      error: error.message
    });
  }
});

// @route   PUT /api/fixed-slots/:id
// @desc    Update fixed slot
// @access  Private (Admin/Faculty)
router.put('/:id', [
  authenticateToken,
  requireFaculty,
  body('faculty').optional().isMongoId().withMessage('Invalid faculty ID'),
  body('classroom').optional().isMongoId().withMessage('Invalid classroom ID'),
  body('day').optional().isIn(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']).withMessage('Invalid day'),
  body('startTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:MM format'),
  body('endTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:MM format'),
  body('purpose').optional().isIn(['office_hours', 'research', 'meeting', 'consultation', 'other']).withMessage('Invalid purpose'),
  body('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
  body('status').optional().isIn(['pending', 'approved', 'rejected', 'active', 'inactive']).withMessage('Invalid status'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
  body('priority').optional().isInt({ min: 1, max: 10 }).withMessage('Priority must be between 1 and 10')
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

    const fixedSlot = await FixedSlot.findById(req.params.id);
    if (!fixedSlot) {
      return res.status(404).json({
        status: 'error',
        message: 'Fixed slot not found'
      });
    }

    // Check for conflicts if time/classroom/faculty is being changed
    if (req.body.startTime || req.body.endTime || req.body.faculty || req.body.classroom || req.body.day) {
      const conflicts = await checkFixedSlotConflicts({
        faculty: req.body.faculty || fixedSlot.faculty,
        classroom: req.body.classroom || fixedSlot.classroom,
        day: req.body.day || fixedSlot.day,
        startTime: req.body.startTime || fixedSlot.startTime,
        endTime: req.body.endTime || fixedSlot.endTime,
        excludeId: fixedSlot._id
      });

      if (conflicts.length > 0) {
        return res.status(400).json({
          status: 'error',
          message: 'Time slot conflicts with existing fixed slots',
          conflicts
        });
      }
    }

    const updatedFixedSlot = await FixedSlot.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('faculty', 'name email employeeId department')
     .populate('classroom', 'name capacity type building floor')
     .populate('createdBy', 'name email role')
     .populate('approvedBy', 'name email role');

    res.json({
      status: 'success',
      message: 'Fixed slot updated successfully',
      data: {
        fixedSlot: updatedFixedSlot.fullInfo
      }
    });

  } catch (error) {
    console.error('Update fixed slot error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update fixed slot',
      error: error.message
    });
  }
});

// @route   DELETE /api/fixed-slots/:id
// @desc    Delete fixed slot
// @access  Private (Admin only)
router.delete('/:id', [
  authenticateToken,
  requireAdmin
], async (req, res) => {
  try {
    const fixedSlot = await FixedSlot.findById(req.params.id);
    if (!fixedSlot) {
      return res.status(404).json({
        status: 'error',
        message: 'Fixed slot not found'
      });
    }

    await FixedSlot.findByIdAndDelete(req.params.id);

    res.json({
      status: 'success',
      message: 'Fixed slot deleted successfully'
    });

  } catch (error) {
    console.error('Delete fixed slot error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete fixed slot',
      error: error.message
    });
  }
});

// @route   POST /api/fixed-slots/:id/approve
// @desc    Approve fixed slot
// @access  Private (Admin/Faculty)
router.post('/:id/approve', authenticateToken, requireFaculty, async (req, res) => {
  try {
    const fixedSlot = await FixedSlot.findById(req.params.id);
    if (!fixedSlot) {
      return res.status(404).json({
        status: 'error',
        message: 'Fixed slot not found'
      });
    }

    if (fixedSlot.status !== 'pending') {
      return res.status(400).json({
        status: 'error',
        message: 'Only pending fixed slots can be approved'
      });
    }

    fixedSlot.status = 'approved';
    fixedSlot.approvedBy = req.user._id;
    fixedSlot.approvedAt = new Date();

    await fixedSlot.save();

    // Populate the updated fixed slot
    await fixedSlot.populate('faculty', 'name email employeeId department');
    await fixedSlot.populate('classroom', 'name capacity type building floor');
    await fixedSlot.populate('createdBy', 'name email role');
    await fixedSlot.populate('approvedBy', 'name email role');

    res.json({
      status: 'success',
      message: 'Fixed slot approved successfully',
      data: {
        fixedSlot: fixedSlot.fullInfo
      }
    });

  } catch (error) {
    console.error('Approve fixed slot error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to approve fixed slot',
      error: error.message
    });
  }
});

// @route   POST /api/fixed-slots/:id/reject
// @desc    Reject fixed slot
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

    const fixedSlot = await FixedSlot.findById(req.params.id);
    if (!fixedSlot) {
      return res.status(404).json({
        status: 'error',
        message: 'Fixed slot not found'
      });
    }

    if (fixedSlot.status !== 'pending') {
      return res.status(400).json({
        status: 'error',
        message: 'Only pending fixed slots can be rejected'
      });
    }

    fixedSlot.status = 'rejected';
    fixedSlot.approvedBy = req.user._id;
    fixedSlot.approvedAt = new Date();

    await fixedSlot.save();

    // Populate the updated fixed slot
    await fixedSlot.populate('faculty', 'name email employeeId department');
    await fixedSlot.populate('classroom', 'name capacity type building floor');
    await fixedSlot.populate('createdBy', 'name email role');
    await fixedSlot.populate('approvedBy', 'name email role');

    res.json({
      status: 'success',
      message: 'Fixed slot rejected successfully',
      data: {
        fixedSlot: fixedSlot.fullInfo
      }
    });

  } catch (error) {
    console.error('Reject fixed slot error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to reject fixed slot',
      error: error.message
    });
  }
});

// Helper function to check for conflicts
async function checkFixedSlotConflicts({ faculty, classroom, day, startTime, endTime, excludeId }) {
  const conflicts = [];

  // Check faculty conflicts
  const facultyConflicts = await FixedSlot.find({
    faculty,
    day,
    isActive: true,
    status: { $in: ['approved', 'active'] },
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
      fixedSlotId: conflict._id,
      conflictType: 'faculty',
      description: `Faculty has another fixed slot at ${conflict.startTime}-${conflict.endTime}`
    });
  });

  // Check classroom conflicts
  const classroomConflicts = await FixedSlot.find({
    classroom,
    day,
    isActive: true,
    status: { $in: ['approved', 'active'] },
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
      fixedSlotId: conflict._id,
      conflictType: 'classroom',
      description: `Classroom is occupied by another fixed slot at ${conflict.startTime}-${conflict.endTime}`
    });
  });

  return conflicts;
}

module.exports = router;
