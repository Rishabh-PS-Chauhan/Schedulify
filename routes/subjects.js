const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Subject = require('../models/Subject');
const Faculty = require('../models/Faculty');
const { authenticateToken, requireAdmin, requireFaculty } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/subjects
// @desc    Get all subjects with filtering and pagination
// @access  Private
router.get('/', [
  authenticateToken,
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('department').optional().trim().isLength({ max: 100 }).withMessage('Department name too long'),
  query('semester').optional().isInt({ min: 1, max: 8 }).withMessage('Semester must be between 1 and 8'),
  query('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
  query('isElective').optional().isBoolean().withMessage('isElective must be boolean'),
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
    if (req.query.semester) filter.semester = parseInt(req.query.semester);
    if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
    if (req.query.isElective !== undefined) filter.isElective = req.query.isElective === 'true';
    if (req.query.search) {
      filter.$or = [
        { name: new RegExp(req.query.search, 'i') },
        { code: new RegExp(req.query.search, 'i') },
        { description: new RegExp(req.query.search, 'i') }
      ];
    }

    // Get subjects with pagination and populate faculty
    const subjects = await Subject.find(filter)
      .populate('faculty', 'name email employeeId designation')
      .populate('prerequisites', 'name code')
      .sort({ code: 1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Subject.countDocuments(filter);
    const totalPages = Math.ceil(total / limit);

    res.json({
      status: 'success',
      data: {
        subjects: subjects.map(subject => ({
          ...subject,
          status: subject.isActive ? 'Active' : 'Inactive',
          facultyName: subject.faculty ? subject.faculty.name : 'Unassigned'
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
    console.error('Get subjects error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch subjects',
      error: error.message
    });
  }
});

// @route   GET /api/subjects/:id
// @desc    Get single subject by ID
// @access  Private
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const subject = await Subject.findById(req.params.id)
      .populate('faculty', 'name email employeeId designation department')
      .populate('prerequisites', 'name code description');
    
    if (!subject) {
      return res.status(404).json({
        status: 'error',
        message: 'Subject not found'
      });
    }

    res.json({
      status: 'success',
      data: {
        subject: subject.fullInfo
      }
    });

  } catch (error) {
    console.error('Get subject error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch subject',
      error: error.message
    });
  }
});

// @route   POST /api/subjects
// @desc    Create new subject
// @access  Private (Admin/Faculty)
router.post('/', [
  authenticateToken,
  requireFaculty,
  body('name').trim().isLength({ min: 1, max: 100 }).withMessage('Subject name must be between 1 and 100 characters'),
  body('code').trim().isLength({ min: 1, max: 20 }).withMessage('Subject code must be between 1 and 20 characters'),
  body('department').trim().isLength({ min: 1, max: 100 }).withMessage('Department must be between 1 and 100 characters'),
  body('credits').isInt({ min: 1, max: 6 }).withMessage('Credits must be between 1 and 6'),
  body('faculty').isMongoId().withMessage('Invalid faculty ID'),
  body('semester').isInt({ min: 1, max: 8 }).withMessage('Semester must be between 1 and 8'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters'),
  body('prerequisites').optional().isArray().withMessage('Prerequisites must be an array'),
  body('isElective').optional().isBoolean().withMessage('isElective must be boolean'),
  body('learningOutcomes').optional().isArray().withMessage('Learning outcomes must be an array'),
  body('assessmentCriteria.assignments').optional().isInt({ min: 0, max: 100 }).withMessage('Assignment percentage must be between 0 and 100'),
  body('assessmentCriteria.midterm').optional().isInt({ min: 0, max: 100 }).withMessage('Midterm percentage must be between 0 and 100'),
  body('assessmentCriteria.final').optional().isInt({ min: 0, max: 100 }).withMessage('Final percentage must be between 0 and 100')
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

    const { name, code, department, credits, faculty, semester, description, prerequisites, isElective, learningOutcomes, assessmentCriteria } = req.body;

    // Check if subject code already exists
    const existingSubject = await Subject.findOne({ code });
    if (existingSubject) {
      return res.status(400).json({
        status: 'error',
        message: 'Subject with this code already exists'
      });
    }

    // Verify faculty exists
    const facultyExists = await Faculty.findById(faculty);
    if (!facultyExists) {
      return res.status(400).json({
        status: 'error',
        message: 'Faculty not found'
      });
    }

    // Validate assessment criteria percentages
    if (assessmentCriteria) {
      const total = (assessmentCriteria.assignments || 0) + 
                   (assessmentCriteria.midterm || 0) + 
                   (assessmentCriteria.final || 0);
      if (total !== 100) {
        return res.status(400).json({
          status: 'error',
          message: 'Assessment criteria percentages must total 100%'
        });
      }
    }

    const subject = new Subject({
      name,
      code,
      department,
      credits,
      faculty,
      semester,
      description,
      prerequisites: prerequisites || [],
      isElective: isElective || false,
      learningOutcomes: learningOutcomes || [],
      assessmentCriteria: assessmentCriteria || {
        assignments: 30,
        midterm: 30,
        final: 40
      }
    });

    await subject.save();

    // Populate the created subject
    await subject.populate('faculty', 'name email employeeId designation');
    await subject.populate('prerequisites', 'name code');

    res.status(201).json({
      status: 'success',
      message: 'Subject created successfully',
      data: {
        subject: subject.fullInfo
      }
    });

  } catch (error) {
    console.error('Create subject error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to create subject',
      error: error.message
    });
  }
});

// @route   PUT /api/subjects/:id
// @desc    Update subject
// @access  Private (Admin/Faculty)
router.put('/:id', [
  authenticateToken,
  requireFaculty,
  body('name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Subject name must be between 1 and 100 characters'),
  body('code').optional().trim().isLength({ min: 1, max: 20 }).withMessage('Subject code must be between 1 and 20 characters'),
  body('department').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Department must be between 1 and 100 characters'),
  body('credits').optional().isInt({ min: 1, max: 6 }).withMessage('Credits must be between 1 and 6'),
  body('faculty').optional().isMongoId().withMessage('Invalid faculty ID'),
  body('semester').optional().isInt({ min: 1, max: 8 }).withMessage('Semester must be between 1 and 8'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters'),
  body('prerequisites').optional().isArray().withMessage('Prerequisites must be an array'),
  body('isElective').optional().isBoolean().withMessage('isElective must be boolean'),
  body('isActive').optional().isBoolean().withMessage('isActive must be boolean'),
  body('learningOutcomes').optional().isArray().withMessage('Learning outcomes must be an array'),
  body('assessmentCriteria.assignments').optional().isInt({ min: 0, max: 100 }).withMessage('Assignment percentage must be between 0 and 100'),
  body('assessmentCriteria.midterm').optional().isInt({ min: 0, max: 100 }).withMessage('Midterm percentage must be between 0 and 100'),
  body('assessmentCriteria.final').optional().isInt({ min: 0, max: 100 }).withMessage('Final percentage must be between 0 and 100')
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

    const subject = await Subject.findById(req.params.id);
    if (!subject) {
      return res.status(404).json({
        status: 'error',
        message: 'Subject not found'
      });
    }

    // Check if new code conflicts with existing subject
    if (req.body.code && req.body.code !== subject.code) {
      const existingSubject = await Subject.findOne({ code: req.body.code });
      if (existingSubject) {
        return res.status(400).json({
          status: 'error',
          message: 'Subject with this code already exists'
        });
      }
    }

    // Verify faculty exists if provided
    if (req.body.faculty) {
      const facultyExists = await Faculty.findById(req.body.faculty);
      if (!facultyExists) {
        return res.status(400).json({
          status: 'error',
          message: 'Faculty not found'
        });
      }
    }

    // Validate assessment criteria percentages if provided
    if (req.body.assessmentCriteria) {
      const total = (req.body.assessmentCriteria.assignments || 0) + 
                   (req.body.assessmentCriteria.midterm || 0) + 
                   (req.body.assessmentCriteria.final || 0);
      if (total !== 100) {
        return res.status(400).json({
          status: 'error',
          message: 'Assessment criteria percentages must total 100%'
        });
      }
    }

    const updatedSubject = await Subject.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('faculty', 'name email employeeId designation')
     .populate('prerequisites', 'name code');

    res.json({
      status: 'success',
      message: 'Subject updated successfully',
      data: {
        subject: updatedSubject.fullInfo
      }
    });

  } catch (error) {
    console.error('Update subject error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to update subject',
      error: error.message
    });
  }
});

// @route   DELETE /api/subjects/:id
// @desc    Delete subject
// @access  Private (Admin only)
router.delete('/:id', [
  authenticateToken,
  requireAdmin
], async (req, res) => {
  try {
    const subject = await Subject.findById(req.params.id);
    if (!subject) {
      return res.status(404).json({
        status: 'error',
        message: 'Subject not found'
      });
    }

    // TODO: Check if subject is being used in timetables
    // const timetables = await Timetable.find({ subject: req.params.id });
    // if (timetables.length > 0) {
    //   return res.status(400).json({
    //     status: 'error',
    //     message: 'Cannot delete subject that is being used in timetables'
    //   });
    // }

    await Subject.findByIdAndDelete(req.params.id);

    res.json({
      status: 'success',
      message: 'Subject deleted successfully'
    });

  } catch (error) {
    console.error('Delete subject error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete subject',
      error: error.message
    });
  }
});

module.exports = router;
