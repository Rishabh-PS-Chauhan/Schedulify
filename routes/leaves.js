const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Leave = require('../models/Leave');
const Faculty = require('../models/Faculty');
const User = require('../models/User');
const { authenticateToken, requireAdmin, requireFaculty } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/leaves
// @desc    Get all leaves with filtering and pagination
// @access  Private
router.get('/', [
  authenticateToken,
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('status').optional().isIn(['pending', 'approved', 'rejected', 'cancelled']).withMessage('Invalid status'),
  query('leaveType').optional().isIn(['sick', 'personal', 'vacation', 'emergency', 'maternity', 'paternity', 'study', 'conference']).withMessage('Invalid leave type'),
  query('faculty').optional().isMongoId().withMessage('Invalid faculty ID'),
  query('student').optional().isMongoId().withMessage('Invalid student ID'),
  query('startDate').optional().isISO8601().withMessage('Start date must be valid'),
  query('endDate').optional().isISO8601().withMessage('End date must be valid')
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
    if (req.query.leaveType) filter.leaveType = req.query.leaveType;
    if (req.query.faculty) filter.faculty = req.query.faculty;
    if (req.query.student) filter.student = req.query.student;
    
    // Date range filtering
    if (req.query.startDate || req.query.endDate) {
      filter.startDate = {};
      if (req.query.startDate) {
        filter.startDate.$gte = new Date(req.query.startDate);
      }
      if (req.query.endDate) {
        filter.startDate.$lte = new Date(req.query.endDate);
      }
    }

    // Get leaves with pagination and populate references
    const leaves = await Leave.find(filter)
      .populate('faculty', 'name email employeeId department')
      .populate('student', 'name email studentId department')
      .populate('approvedBy', 'name email role')
      .populate('substituteFaculty', 'name email employeeId department')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Leave.countDocuments(filter);
    const totalPages = Math.ceil(total / limit);

    res.json({
      status: 'success',
      data: {
        leaves: leaves.map(leave => ({
          ...leave,
          statusDisplay: leave.statusDisplay,
          leaveTypeDisplay: leave.leaveTypeDisplay,
          durationDisplay: leave.durationDisplay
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
    console.error('Get leaves error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch leaves',
      error: error.message
    });
  }
});

// @route   GET /api/leaves/:id
// @desc    Get single leave by ID
// @access  Private
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id)
      .populate('faculty', 'name email employeeId department')
      .populate('student', 'name email studentId department')
      .populate('approvedBy', 'name email role')
      .populate('substituteFaculty', 'name email employeeId department')
      .populate('comments.user', 'name email role');
    
    if (!leave) {
      return res.status(404).json({
        status: 'error',
        message: 'Leave not found'
      });
    }

    res.json({
      status: 'success',
      data: {
        leave: leave.fullInfo
      }
    });

  } catch (error) {
    console.error('Get leave error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch leave',
      error: error.message
    });
  }
});

// @route   POST /api/leaves
// @desc    Create new leave
// @access  Private
router.post('/', [
  authenticateToken,
  body('leaveType').isIn(['sick', 'personal', 'vacation', 'emergency', 'maternity', 'paternity', 'study', 'conference']).withMessage('Invalid leave type'),
  body('startDate').isISO8601().withMessage('Start date must be valid'),
  body('endDate').isISO8601().withMessage('End date must be valid'),
  body('reason').trim().isLength({ min: 10, max: 1000 }).withMessage('Reason must be between 10 and 1000 characters'),
  body('isEmergency').optional().isBoolean().withMessage('isEmergency must be boolean'),
  body('isHalfDay').optional().isBoolean().withMessage('isHalfDay must be boolean'),
  body('halfDayType').optional().isIn(['first_half', 'second_half']).withMessage('halfDayType must be first_half or second_half'),
  body('substituteFaculty').optional().isMongoId().withMessage('Invalid substitute faculty ID')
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

    const { leaveType, startDate, endDate, reason, isEmergency, isHalfDay, halfDayType, substituteFaculty } = req.body;

    // Validate dates
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (start >= end) {
      return res.status(400).json({
        status: 'error',
        message: 'Start date must be before end date'
      });
    }

    if (start < new Date()) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot apply for leave in the past'
      });
    }

    // Determine if it's a faculty or student leave
    let facultyId = null;
    let studentId = null;

    if (req.user.role === 'faculty' || req.user.role === 'admin') {
      // Find faculty by user ID
      const faculty = await Faculty.findOne({ email: req.user.email });
      if (!faculty) {
        return res.status(400).json({
          status: 'error',
          message: 'Faculty profile not found'
        });
      }
      facultyId = faculty._id;
    } else if (req.user.role === 'student') {
      studentId = req.user._id;
    }

    // Check for overlapping leaves
    const overlappingLeave = await Leave.findOne({
      $or: [
        { faculty: facultyId },
        { student: studentId }
      ],
      status: { $in: ['pending', 'approved'] },
      $or: [
        {
          startDate: { $lte: end },
          endDate: { $gte: start }
        }
      ]
    });

    if (overlappingLeave) {
      return res.status(400).json({
        status: 'error',
        message: 'You already have a leave application for this period'
      });
    }

    const leave = new Leave({
      faculty: facultyId,
      student: studentId,
      leaveType,
      startDate: start,
      endDate: end,
      reason,
      isEmergency: isEmergency || false,
      isHalfDay: isHalfDay || false,
      halfDayType: isHalfDay ? halfDayType : null,
      substituteFaculty: substituteFaculty || null
    });

    await leave.save();

    // Populate the created leave
    await leave.populate('faculty', 'name email employeeId department');
    await leave.populate('student', 'name email studentId department');
    if (substituteFaculty) {
      await leave.populate('substituteFaculty', 'name email employeeId department');
    }

    res.status(201).json({
      status: 'success',
      message: 'Leave application submitted successfully',
      data: {
        leave: leave.fullInfo
      }
    });

  } catch (error) {
    console.error('Create leave error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create leave',
      error: error.message
    });
  }
});

// @route   PUT /api/leaves/:id
// @desc    Update leave
// @access  Private
router.put('/:id', [
  authenticateToken,
  body('leaveType').optional().isIn(['sick', 'personal', 'vacation', 'emergency', 'maternity', 'paternity', 'study', 'conference']).withMessage('Invalid leave type'),
  body('startDate').optional().isISO8601().withMessage('Start date must be valid'),
  body('endDate').optional().isISO8601().withMessage('End date must be valid'),
  body('reason').optional().trim().isLength({ min: 10, max: 1000 }).withMessage('Reason must be between 10 and 1000 characters'),
  body('isEmergency').optional().isBoolean().withMessage('isEmergency must be boolean'),
  body('isHalfDay').optional().isBoolean().withMessage('isHalfDay must be boolean'),
  body('halfDayType').optional().isIn(['first_half', 'second_half']).withMessage('halfDayType must be first_half or second_half'),
  body('substituteFaculty').optional().isMongoId().withMessage('Invalid substitute faculty ID')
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

    const leave = await Leave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({
        status: 'error',
        message: 'Leave not found'
      });
    }

    // Check if user can update this leave
    const canUpdate = req.user.role === 'admin' || 
                     (req.user.role === 'faculty' && leave.faculty && leave.faculty.toString() === req.user._id.toString()) ||
                     (req.user.role === 'student' && leave.student && leave.student.toString() === req.user._id.toString());

    if (!canUpdate) {
      return res.status(403).json({
        status: 'error',
        message: 'You can only update your own leave applications'
      });
    }

    // Check if leave can be updated (not approved or rejected)
    if (leave.status === 'approved' || leave.status === 'rejected') {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot update approved or rejected leave applications'
      });
    }

    const updatedLeave = await Leave.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('faculty', 'name email employeeId department')
     .populate('student', 'name email studentId department')
     .populate('substituteFaculty', 'name email employeeId department');

    res.json({
      status: 'success',
      message: 'Leave updated successfully',
      data: {
        leave: updatedLeave.fullInfo
      }
    });

  } catch (error) {
    console.error('Update leave error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update leave',
      error: error.message
    });
  }
});

// @route   DELETE /api/leaves/:id
// @desc    Delete leave
// @access  Private
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const leave = await Leave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({
        status: 'error',
        message: 'Leave not found'
      });
    }

    // Check if user can delete this leave
    const canDelete = req.user.role === 'admin' || 
                     (req.user.role === 'faculty' && leave.faculty && leave.faculty.toString() === req.user._id.toString()) ||
                     (req.user.role === 'student' && leave.student && leave.student.toString() === req.user._id.toString());

    if (!canDelete) {
      return res.status(403).json({
        status: 'error',
        message: 'You can only delete your own leave applications'
      });
    }

    await Leave.findByIdAndDelete(req.params.id);

    res.json({
      status: 'success',
      message: 'Leave deleted successfully'
    });

  } catch (error) {
    console.error('Delete leave error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete leave',
      error: error.message
    });
  }
});

// @route   POST /api/leaves/:id/approve
// @desc    Approve leave
// @access  Private (Admin/Faculty)
router.post('/:id/approve', [
  authenticateToken,
  requireFaculty,
  body('substituteFaculty').optional().isMongoId().withMessage('Invalid substitute faculty ID')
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

    const leave = await Leave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({
        status: 'error',
        message: 'Leave not found'
      });
    }

    if (leave.status !== 'pending') {
      return res.status(400).json({
        status: 'error',
        message: 'Only pending leaves can be approved'
      });
    }

    leave.status = 'approved';
    leave.approvedBy = req.user._id;
    leave.approvedAt = new Date();
    
    if (req.body.substituteFaculty) {
      leave.substituteFaculty = req.body.substituteFaculty;
    }

    await leave.save();

    // Populate the updated leave
    await leave.populate('faculty', 'name email employeeId department');
    await leave.populate('student', 'name email studentId department');
    await leave.populate('approvedBy', 'name email role');
    if (leave.substituteFaculty) {
      await leave.populate('substituteFaculty', 'name email employeeId department');
    }

    res.json({
      status: 'success',
      message: 'Leave approved successfully',
      data: {
        leave: leave.fullInfo
      }
    });

  } catch (error) {
    console.error('Approve leave error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to approve leave',
      error: error.message
    });
  }
});

// @route   POST /api/leaves/:id/reject
// @desc    Reject leave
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

    const leave = await Leave.findById(req.params.id);
    if (!leave) {
      return res.status(404).json({
        status: 'error',
        message: 'Leave not found'
      });
    }

    if (leave.status !== 'pending') {
      return res.status(400).json({
        status: 'error',
        message: 'Only pending leaves can be rejected'
      });
    }

    leave.status = 'rejected';
    leave.approvedBy = req.user._id;
    leave.approvedAt = new Date();
    leave.rejectionReason = req.body.rejectionReason;

    await leave.save();

    // Populate the updated leave
    await leave.populate('faculty', 'name email employeeId department');
    await leave.populate('student', 'name email studentId department');
    await leave.populate('approvedBy', 'name email role');

    res.json({
      status: 'success',
      message: 'Leave rejected successfully',
      data: {
        leave: leave.fullInfo
      }
    });

  } catch (error) {
    console.error('Reject leave error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to reject leave',
      error: error.message
    });
  }
});

module.exports = router;
