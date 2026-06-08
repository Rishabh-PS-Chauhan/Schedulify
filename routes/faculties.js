const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Faculty = require('../models/Faculty');
const { authenticateToken, requireAdmin, requireFaculty } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/faculties
// @desc    Get all faculties with filtering and pagination
// @access  Private
router.get('/', [
  authenticateToken,
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('department').optional().trim().isLength({ max: 100 }).withMessage('Department name too long'),
  query('designation').optional().isIn(['professor', 'associate_professor', 'assistant_professor', 'lecturer', 'visiting_faculty']).withMessage('Invalid designation'),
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
    if (req.query.department) filter.department = new RegExp(req.query.department, 'i');
    if (req.query.designation) filter.designation = req.query.designation;
    if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
    if (req.query.search) {
      filter.$or = [
        { name: new RegExp(req.query.search, 'i') },
        { email: new RegExp(req.query.search, 'i') },
        { employeeId: new RegExp(req.query.search, 'i') },
        { specialization: { $in: [new RegExp(req.query.search, 'i')] } }
      ];
    }

    // Get faculties with pagination
    const faculties = await Faculty.find(filter)
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Faculty.countDocuments(filter);
    const totalPages = Math.ceil(total / limit);

    res.json({
      status: 'success',
      data: {
        faculties: faculties.map(faculty => ({
          ...faculty,
          status: faculty.isActive ? 'Active' : 'Inactive',
          fullNameWithDesignation: faculty.fullNameWithDesignation,
          totalExperience: faculty.totalExperience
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
    console.error('Get faculties error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch faculties',
      error: error.message
    });
  }
});

// @route   GET /api/faculties/:id
// @desc    Get single faculty by ID
// @access  Private
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const faculty = await Faculty.findById(req.params.id);
    
    if (!faculty) {
      return res.status(404).json({
        status: 'error',
        message: 'Faculty not found'
      });
    }

    res.json({
      status: 'success',
      data: {
        faculty: faculty.fullInfo
      }
    });

  } catch (error) {
    console.error('Get faculty error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch faculty',
      error: error.message
    });
  }
});

// @route   POST /api/faculties
// @desc    Create new faculty
// @access  Private (Admin/Faculty)
router.post('/', [
  authenticateToken,
  requireFaculty,
  body('name').trim().isLength({ min: 1, max: 100 }).withMessage('Faculty name must be between 1 and 100 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('employeeId').trim().isLength({ min: 1, max: 20 }).withMessage('Employee ID must be between 1 and 20 characters'),
  body('department').trim().isLength({ min: 1, max: 100 }).withMessage('Department must be between 1 and 100 characters'),
  body('designation').isIn(['professor', 'associate_professor', 'assistant_professor', 'lecturer', 'visiting_faculty']).withMessage('Invalid designation'),
  body('qualification.degree').trim().isLength({ min: 1, max: 50 }).withMessage('Degree must be between 1 and 50 characters'),
  body('qualification.field').trim().isLength({ min: 1, max: 100 }).withMessage('Field of study must be between 1 and 100 characters'),
  body('qualification.university').trim().isLength({ min: 1, max: 100 }).withMessage('University must be between 1 and 100 characters'),
  body('qualification.year').isInt({ min: 1950, max: new Date().getFullYear() }).withMessage('Year must be between 1950 and current year'),
  body('joiningDate').isISO8601().withMessage('Joining date must be valid'),
  body('specialization').optional().isArray().withMessage('Specialization must be an array'),
  body('contact.phone').optional().trim().isLength({ max: 20 }).withMessage('Phone number cannot exceed 20 characters'),
  body('contact.address').optional().trim().isLength({ max: 500 }).withMessage('Address cannot exceed 500 characters'),
  body('officeHours.start').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:MM format'),
  body('officeHours.end').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:MM format'),
  body('officeHours.days').optional().isArray().withMessage('Office hours days must be an array'),
  body('experience.years').optional().isInt({ min: 0 }).withMessage('Experience years must be non-negative')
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

    const { name, email, employeeId, department, designation, qualification, joiningDate, specialization, contact, officeHours, experience } = req.body;

    // Check if email already exists
    const existingFaculty = await Faculty.findOne({ email });
    if (existingFaculty) {
      return res.status(400).json({
        status: 'error',
        message: 'Faculty with this email already exists'
      });
    }

    // Check if employee ID already exists
    const existingEmployee = await Faculty.findOne({ employeeId });
    if (existingEmployee) {
      return res.status(400).json({
        status: 'error',
        message: 'Faculty with this employee ID already exists'
      });
    }

    const faculty = new Faculty({
      name,
      email,
      employeeId,
      department,
      designation,
      qualification,
      joiningDate: new Date(joiningDate),
      specialization: specialization || [],
      contact: contact || {},
      officeHours: officeHours || {},
      experience: experience || { years: 0, previousInstitutions: [] }
    });

    await faculty.save();

    res.status(201).json({
      status: 'success',
      message: 'Faculty created successfully',
      data: {
        faculty: faculty.fullInfo
      }
    });

  } catch (error) {
    console.error('Create faculty error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create faculty',
      error: error.message
    });
  }
});

// @route   PUT /api/faculties/:id
// @desc    Update faculty
// @access  Private (Admin/Faculty)
router.put('/:id', [
  authenticateToken,
  requireFaculty,
  body('name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Faculty name must be between 1 and 100 characters'),
  body('email').optional().isEmail().normalizeEmail().withMessage('Please provide a valid email'),
  body('employeeId').optional().trim().isLength({ min: 1, max: 20 }).withMessage('Employee ID must be between 1 and 20 characters'),
  body('department').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Department must be between 1 and 100 characters'),
  body('designation').optional().isIn(['professor', 'associate_professor', 'assistant_professor', 'lecturer', 'visiting_faculty']).withMessage('Invalid designation'),
  body('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
  body('specialization').optional().isArray().withMessage('Specialization must be an array'),
  body('contact.phone').optional().trim().isLength({ max: 20 }).withMessage('Phone number cannot exceed 20 characters'),
  body('contact.address').optional().trim().isLength({ max: 500 }).withMessage('Address cannot exceed 500 characters'),
  body('officeHours.start').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:MM format'),
  body('officeHours.end').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:MM format'),
  body('officeHours.days').optional().isArray().withMessage('Office hours days must be an array')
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

    const faculty = await Faculty.findById(req.params.id);
    if (!faculty) {
      return res.status(404).json({
        status: 'error',
        message: 'Faculty not found'
      });
    }

    // Check for duplicate email if changing email
    if (req.body.email && req.body.email !== faculty.email) {
      const existingFaculty = await Faculty.findOne({ email: req.body.email });
      if (existingFaculty) {
        return res.status(400).json({
          status: 'error',
          message: 'Faculty with this email already exists'
        });
      }
    }

    // Check for duplicate employee ID if changing employee ID
    if (req.body.employeeId && req.body.employeeId !== faculty.employeeId) {
      const existingEmployee = await Faculty.findOne({ employeeId: req.body.employeeId });
      if (existingEmployee) {
        return res.status(400).json({
          status: 'error',
          message: 'Faculty with this employee ID already exists'
        });
      }
    }

    const updatedFaculty = await Faculty.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    res.json({
      status: 'success',
      message: 'Faculty updated successfully',
      data: {
        faculty: updatedFaculty.fullInfo
      }
    });

  } catch (error) {
    console.error('Update faculty error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update faculty',
      error: error.message
    });
  }
});

// @route   DELETE /api/faculties/:id
// @desc    Delete faculty
// @access  Private (Admin only)
router.delete('/:id', [
  authenticateToken,
  requireAdmin
], async (req, res) => {
  try {
    const faculty = await Faculty.findById(req.params.id);
    if (!faculty) {
      return res.status(404).json({
        status: 'error',
        message: 'Faculty not found'
      });
    }

    // TODO: Check if faculty is being used in subjects or timetables
    // const subjects = await Subject.find({ faculty: req.params.id });
    // if (subjects.length > 0) {
    //   return res.status(400).json({
    //     status: 'error',
    //     message: 'Cannot delete faculty that is assigned to subjects'
    //   });
    // }

    await Faculty.findByIdAndDelete(req.params.id);

    res.json({
      status: 'success',
      message: 'Faculty deleted successfully'
    });

  } catch (error) {
    console.error('Delete faculty error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete faculty',
      error: error.message
    });
  }
});

module.exports = router;
