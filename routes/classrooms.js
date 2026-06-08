const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Classroom = require('../models/Classroom');
const { authenticateToken, requireAdmin, requireFaculty } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/classrooms
// @desc    Get all classrooms with filtering and pagination
// @access  Private
router.get('/', [
  authenticateToken,
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('type').optional().isIn(['lecture', 'lab', 'seminar', 'conference', 'auditorium']).withMessage('Invalid classroom type'),
  query('isAvailable').optional().isBoolean().withMessage('isAvailable must be boolean'),
  query('building').optional().trim().isLength({ max: 100 }).withMessage('Building name too long'),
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
    if (req.query.type) filter.type = req.query.type;
    if (req.query.isAvailable !== undefined) filter.isAvailable = req.query.isAvailable === 'true';
    if (req.query.building) filter.building = new RegExp(req.query.building, 'i');
    if (req.query.search) {
      filter.$or = [
        { name: new RegExp(req.query.search, 'i') },
        { description: new RegExp(req.query.search, 'i') }
      ];
    }

    // Get classrooms with pagination
    const classrooms = await Classroom.find(filter)
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Classroom.countDocuments(filter);
    const totalPages = Math.ceil(total / limit);

    res.json({
      status: 'success',
      data: {
        classrooms: classrooms.map(classroom => ({
          ...classroom,
          status: classroom.isAvailable ? 'Available' : 'In Use'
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
    console.error('Get classrooms error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch classrooms',
      error: error.message
    });
  }
});

// @route   GET /api/classrooms/:id
// @desc    Get single classroom by ID
// @access  Private
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const classroom = await Classroom.findById(req.params.id);
    
    if (!classroom) {
      return res.status(404).json({
        status: 'error',
        message: 'Classroom not found'
      });
    }

    res.json({
      status: 'success',
      data: {
        classroom: classroom.fullInfo
      }
    });

  } catch (error) {
    console.error('Get classroom error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch classroom',
      error: error.message
    });
  }
});

// @route   POST /api/classrooms
// @desc    Create new classroom
// @access  Private (Admin/Faculty)
router.post('/', [
  authenticateToken,
  requireFaculty,
  body('name').trim().isLength({ min: 1, max: 50 }).withMessage('Classroom name must be between 1 and 50 characters'),
  body('capacity').isInt({ min: 1, max: 1000 }).withMessage('Capacity must be between 1 and 1000'),
  body('type').isIn(['lecture', 'lab', 'seminar', 'conference', 'auditorium']).withMessage('Invalid classroom type'),
  body('floor').optional().isInt({ min: 0, max: 50 }).withMessage('Floor must be between 0 and 50'),
  body('building').optional().trim().isLength({ max: 100 }).withMessage('Building name cannot exceed 100 characters'),
  body('equipment').optional().isArray().withMessage('Equipment must be an array'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
  body('maintenanceNotes').optional().trim().isLength({ max: 1000 }).withMessage('Maintenance notes cannot exceed 1000 characters')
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

    const { name, capacity, type, floor, building, equipment, description, maintenanceNotes } = req.body;

    // Check if classroom name already exists
    const existingClassroom = await Classroom.findOne({ name });
    if (existingClassroom) {
      return res.status(400).json({
        status: 'error',
        message: 'Classroom with this name already exists'
      });
    }

    const classroom = new Classroom({
      name,
      capacity,
      type,
      floor,
      building,
      equipment: equipment || [],
      description,
      maintenanceNotes
    });

    await classroom.save();

    res.status(201).json({
      status: 'success',
      message: 'Classroom created successfully',
      data: {
        classroom: classroom.fullInfo
      }
    });

  } catch (error) {
    console.error('Create classroom error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create classroom',
      error: error.message
    });
  }
});

// @route   PUT /api/classrooms/:id
// @desc    Update classroom
// @access  Private (Admin/Faculty)
router.put('/:id', [
  authenticateToken,
  requireFaculty,
  body('name').optional().trim().isLength({ min: 1, max: 50 }).withMessage('Classroom name must be between 1 and 50 characters'),
  body('capacity').optional().isInt({ min: 1, max: 1000 }).withMessage('Capacity must be between 1 and 1000'),
  body('type').optional().isIn(['lecture', 'lab', 'seminar', 'conference', 'auditorium']).withMessage('Invalid classroom type'),
  body('floor').optional().isInt({ min: 0, max: 50 }).withMessage('Floor must be between 0 and 50'),
  body('building').optional().trim().isLength({ max: 100 }).withMessage('Building name cannot exceed 100 characters'),
  body('equipment').optional().isArray().withMessage('Equipment must be an array'),
  body('isAvailable').optional().isBoolean().withMessage('isAvailable must be boolean'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
  body('maintenanceNotes').optional().trim().isLength({ max: 1000 }).withMessage('Maintenance notes cannot exceed 1000 characters')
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

    const classroom = await Classroom.findById(req.params.id);
    if (!classroom) {
      return res.status(404).json({
        status: 'error',
        message: 'Classroom not found'
      });
    }

    // Check if new name conflicts with existing classroom
    if (req.body.name && req.body.name !== classroom.name) {
      const existingClassroom = await Classroom.findOne({ name: req.body.name });
      if (existingClassroom) {
        return res.status(400).json({
          status: 'error',
          message: 'Classroom with this name already exists'
        });
      }
    }

    const updatedClassroom = await Classroom.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    res.json({
      status: 'success',
      message: 'Classroom updated successfully',
      data: {
        classroom: updatedClassroom.fullInfo
      }
    });

  } catch (error) {
    console.error('Update classroom error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update classroom',
      error: error.message
    });
  }
});

// @route   DELETE /api/classrooms/:id
// @desc    Delete classroom
// @access  Private (Admin only)
router.delete('/:id', [
  authenticateToken,
  requireAdmin
], async (req, res) => {
  try {
    const classroom = await Classroom.findById(req.params.id);
    if (!classroom) {
      return res.status(404).json({
        status: 'error',
        message: 'Classroom not found'
      });
    }

    // TODO: Check if classroom is being used in timetables before deletion
    // const timetables = await Timetable.find({ classroom: req.params.id });
    // if (timetables.length > 0) {
    //   return res.status(400).json({
    //     status: 'error',
    //     message: 'Cannot delete classroom that is being used in timetables'
    //   });
    // }

    await Classroom.findByIdAndDelete(req.params.id);

    res.json({
      status: 'success',
      message: 'Classroom deleted successfully'
    });

  } catch (error) {
    console.error('Delete classroom error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete classroom',
      error: error.message
    });
  }
});

// @route   GET /api/classrooms/available/:day/:startTime/:endTime
// @desc    Get available classrooms for specific time slot
// @access  Private
router.get('/available/:day/:startTime/:endTime', authenticateToken, async (req, res) => {
  try {
    const { day, startTime, endTime } = req.params;

    // Validate day
    const validDays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    if (!validDays.includes(day.toLowerCase())) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid day'
      });
    }

    // Validate time format
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid time format. Use HH:MM format'
      });
    }

    // TODO: Check for conflicts with existing timetables
    // For now, return all available classrooms
    const availableClassrooms = await Classroom.find({ isAvailable: true })
      .sort({ name: 1 })
      .lean();

    res.json({
      status: 'success',
      data: {
        classrooms: availableClassrooms.map(classroom => ({
          ...classroom,
          status: 'Available'
        })),
        timeSlot: {
          day: day.toLowerCase(),
          startTime,
          endTime
        }
      }
    });

  } catch (error) {
    console.error('Get available classrooms error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch available classrooms',
      error: error.message
    });
  }
});

module.exports = router;
