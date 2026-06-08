const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Batch = require('../models/Batch');
const User = require('../models/User');
const { authenticateToken, requireAdmin, requireFaculty } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/batches
// @desc    Get all batches with filtering and pagination
// @access  Private
router.get('/', [
  authenticateToken,
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('year').optional().isInt({ min: 2020, max: 2030 }).withMessage('Year must be between 2020 and 2030'),
  query('department').optional().trim().isLength({ max: 100 }).withMessage('Department name too long'),
  query('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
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
    if (req.query.year) filter.year = parseInt(req.query.year);
    if (req.query.department) filter.department = new RegExp(req.query.department, 'i');
    if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
    if (req.query.search) {
      filter.$or = [
        { name: new RegExp(req.query.search, 'i') },
        { description: new RegExp(req.query.search, 'i') }
      ];
    }

    // Get batches with pagination
    const batches = await Batch.find(filter)
      .sort({ year: -1, name: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Batch.countDocuments(filter);
    const totalPages = Math.ceil(total / limit);

    res.json({
      status: 'success',
      data: {
        batches: batches.map(batch => ({
          ...batch,
          status: batch.isActive ? 'Active' : 'Inactive',
          capacityUtilization: Math.round((batch.studentCount / batch.maxCapacity) * 100)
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
    console.error('Get batches error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch batches',
      error: error.message
    });
  }
});

// @route   GET /api/batches/:id
// @desc    Get single batch by ID
// @access  Private
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const batch = await Batch.findById(req.params.id);
    
    if (!batch) {
      return res.status(404).json({
        status: 'error',
        message: 'Batch not found'
      });
    }

    res.json({
      status: 'success',
      data: {
        batch: batch.fullInfo
      }
    });

  } catch (error) {
    console.error('Get batch error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch batch',
      error: error.message
    });
  }
});

// @route   POST /api/batches
// @desc    Create new batch
// @access  Private (Admin/Faculty)
router.post('/', [
  authenticateToken,
  requireFaculty,
  body('name').trim().isLength({ min: 1, max: 50 }).withMessage('Batch name must be between 1 and 50 characters'),
  body('year').isInt({ min: 2020, max: 2030 }).withMessage('Year must be between 2020 and 2030'),
  body('department').trim().isLength({ min: 1, max: 100 }).withMessage('Department must be between 1 and 100 characters'),
  body('maxCapacity').isInt({ min: 1, max: 200 }).withMessage('Maximum capacity must be between 1 and 200'),
  body('academicYear.start').isISO8601().withMessage('Academic year start date must be valid'),
  body('academicYear.end').isISO8601().withMessage('Academic year end date must be valid'),
  body('classRepresentative.name').optional().trim().isLength({ max: 100 }).withMessage('Class representative name cannot exceed 100 characters'),
  body('classRepresentative.studentId').optional().trim().isLength({ max: 20 }).withMessage('Student ID cannot exceed 20 characters'),
  body('classRepresentative.contact').optional().trim().isLength({ max: 20 }).withMessage('Contact cannot exceed 20 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters')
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

    const { name, year, department, maxCapacity, academicYear, classRepresentative, description } = req.body;

    // Check if batch name already exists
    const existingBatch = await Batch.findOne({ name });
    if (existingBatch) {
      return res.status(400).json({
        status: 'error',
        message: 'Batch with this name already exists'
      });
    }

    // Validate academic year dates
    const startDate = new Date(academicYear.start);
    const endDate = new Date(academicYear.end);
    if (startDate >= endDate) {
      return res.status(400).json({
        status: 'error',
        message: 'Academic year start date must be before end date'
      });
    }

    const batch = new Batch({
      name,
      year,
      department,
      maxCapacity,
      academicYear: {
        start: startDate,
        end: endDate
      },
      classRepresentative: classRepresentative || {},
      description
    });

    await batch.save();

    res.status(201).json({
      status: 'success',
      message: 'Batch created successfully',
      data: {
        batch: batch.fullInfo
      }
    });

  } catch (error) {
    console.error('Create batch error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create batch',
      error: error.message
    });
  }
});

// @route   PUT /api/batches/:id
// @desc    Update batch
// @access  Private (Admin/Faculty)
router.put('/:id', [
  authenticateToken,
  requireFaculty,
  body('name').optional().trim().isLength({ min: 1, max: 50 }).withMessage('Batch name must be between 1 and 50 characters'),
  body('year').optional().isInt({ min: 2020, max: 2030 }).withMessage('Year must be between 2020 and 2030'),
  body('department').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Department must be between 1 and 100 characters'),
  body('maxCapacity').optional().isInt({ min: 1, max: 200 }).withMessage('Maximum capacity must be between 1 and 200'),
  body('academicYear.start').optional().isISO8601().withMessage('Academic year start date must be valid'),
  body('academicYear.end').optional().isISO8601().withMessage('Academic year end date must be valid'),
  body('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
  body('classRepresentative.name').optional().trim().isLength({ max: 100 }).withMessage('Class representative name cannot exceed 100 characters'),
  body('classRepresentative.studentId').optional().trim().isLength({ max: 20 }).withMessage('Student ID cannot exceed 20 characters'),
  body('classRepresentative.contact').optional().trim().isLength({ max: 20 }).withMessage('Contact cannot exceed 20 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters')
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

    const batch = await Batch.findById(req.params.id);
    if (!batch) {
      return res.status(404).json({
        status: 'error',
        message: 'Batch not found'
      });
    }

    // Check if new name conflicts with existing batch
    if (req.body.name && req.body.name !== batch.name) {
      const existingBatch = await Batch.findOne({ name: req.body.name });
      if (existingBatch) {
        return res.status(400).json({
          status: 'error',
          message: 'Batch with this name already exists'
        });
      }
    }

    // Validate academic year dates if provided
    if (req.body.academicYear) {
      const startDate = new Date(req.body.academicYear.start);
      const endDate = new Date(req.body.academicYear.end);
      if (startDate >= endDate) {
        return res.status(400).json({
          status: 'error',
          message: 'Academic year start date must be before end date'
        });
      }
    }

    const updatedBatch = await Batch.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    res.json({
      status: 'success',
      message: 'Batch updated successfully',
      data: {
        batch: updatedBatch.fullInfo
      }
    });

  } catch (error) {
    console.error('Update batch error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update batch',
      error: error.message
    });
  }
});

// @route   DELETE /api/batches/:id
// @desc    Delete batch
// @access  Private (Admin only)
router.delete('/:id', [
  authenticateToken,
  requireAdmin
], async (req, res) => {
  try {
    const batch = await Batch.findById(req.params.id);
    if (!batch) {
      return res.status(404).json({
        status: 'error',
        message: 'Batch not found'
      });
    }

    // Check if batch has students
    if (batch.studentCount > 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Cannot delete batch that has students assigned'
      });
    }

    // TODO: Check if batch is being used in timetables
    // const timetables = await Timetable.find({ batch: req.params.id });
    // if (timetables.length > 0) {
    //   return res.status(400).json({
    //     status: 'error',
    //     message: 'Cannot delete batch that is being used in timetables'
    //   });
    // }

    await Batch.findByIdAndDelete(req.params.id);

    res.json({
      status: 'success',
      message: 'Batch deleted successfully'
    });

  } catch (error) {
    console.error('Delete batch error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete batch',
      error: error.message
    });
  }
});

// @route   GET /api/batches/:id/students
// @desc    Get students in a batch
// @access  Private
router.get('/:id/students', authenticateToken, async (req, res) => {
  try {
    const batch = await Batch.findById(req.params.id);
    if (!batch) {
      return res.status(404).json({
        status: 'error',
        message: 'Batch not found'
      });
    }

    const students = await User.find({ batch: req.params.id, role: 'student' })
      .select('name email studentId department isActive lastLogin')
      .sort({ name: 1 })
      .lean();

    res.json({
      status: 'success',
      data: {
        batch: {
          id: batch._id,
          name: batch.name,
          year: batch.year,
          department: batch.department
        },
        students: students.map(student => ({
          id: student._id,
          name: student.name,
          email: student.email,
          studentId: student.studentId,
          department: student.department,
          isActive: student.isActive,
          lastLogin: student.lastLogin
        })),
        totalStudents: students.length,
        maxCapacity: batch.maxCapacity,
        capacityUtilization: Math.round((students.length / batch.maxCapacity) * 100)
      }
    });

  } catch (error) {
    console.error('Get batch students error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch batch students',
      error: error.message
    });
  }
});

// @route   POST /api/batches/:id/students
// @desc    Add student to batch
// @access  Private (Admin/Faculty)
router.post('/:id/students', [
  authenticateToken,
  requireFaculty,
  body('studentId').notEmpty().withMessage('Student ID is required')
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

    const batch = await Batch.findById(req.params.id);
    if (!batch) {
      return res.status(404).json({
        status: 'error',
        message: 'Batch not found'
      });
    }

    const student = await User.findOne({ studentId: req.body.studentId, role: 'student' });
    if (!student) {
      return res.status(404).json({
        status: 'error',
        message: 'Student not found'
      });
    }

    // Check if batch is at capacity
    if (batch.studentCount >= batch.maxCapacity) {
      return res.status(400).json({
        status: 'error',
        message: 'Batch is at maximum capacity'
      });
    }

    // Update student's batch
    student.batch = batch._id;
    await student.save();

    // Update batch student count
    batch.studentCount += 1;
    await batch.save();

    res.json({
      status: 'success',
      message: 'Student added to batch successfully',
      data: {
        student: {
          id: student._id,
          name: student.name,
          email: student.email,
          studentId: student.studentId
        },
        batch: {
          id: batch._id,
          name: batch.name,
          studentCount: batch.studentCount,
          maxCapacity: batch.maxCapacity
        }
      }
    });

  } catch (error) {
    console.error('Add student to batch error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to add student to batch',
      error: error.message
    });
  }
});

module.exports = router;
