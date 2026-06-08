const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, requireFaculty } = require('../middleware/auth');

const router = express.Router();

// Initialize AI engine lazily to avoid database connection issues
let aiEngine = null;
const getAIEngine = () => {
  if (!aiEngine) {
    try {
      const AICoreEngine = require('../ai-core/ai-engine');
      aiEngine = new AICoreEngine();
    } catch (error) {
      console.error('Failed to initialize AI engine:', error);
      return null;
    }
  }
  return aiEngine;
};

// @route   POST /api/ai/generate-timetable
// @desc    Generate optimal timetable using AI
// @access  Private (Faculty/Admin)
router.post('/generate-timetable', [
  authenticateToken,
  requireFaculty,
  body('subjects').isArray().withMessage('Subjects must be an array'),
  body('faculty').isArray().withMessage('Faculty must be an array'),
  body('classrooms').isArray().withMessage('Classrooms must be an array'),
  body('batches').isArray().withMessage('Batches must be an array'),
  body('semester').isInt({ min: 1, max: 8 }).withMessage('Semester must be between 1 and 8'),
  body('academicYear').trim().isLength({ min: 1, max: 20 }).withMessage('Academic year is required')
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

    const { subjects, faculty, classrooms, batches, semester, academicYear } = req.body;

    console.log('🧠 AI Timetable Generation Request:', {
      subjects: subjects.length,
      faculty: faculty.length,
      classrooms: classrooms.length,
      batches: batches.length,
      semester,
      academicYear
    });

    // Get AI engine
    const aiEngine = getAIEngine();
    if (!aiEngine) {
      return res.status(500).json({
        status: 'error',
        message: 'AI engine not available'
      });
    }

    // Generate optimal timetable using AI
    const result = await aiEngine.generateOptimalTimetable({
      subjects,
      faculty,
      classrooms,
      batches,
      semester,
      academicYear
    });

    if (result.success) {
      res.json({
        status: 'success',
        message: 'AI-generated timetable created successfully',
        data: {
          timetable: result.timetable,
          fitness: result.fitness,
          recommendations: result.recommendations,
          generatedAt: new Date().toISOString(),
          algorithm: 'Genetic Algorithm with AI Optimization'
        }
      });
    } else {
      res.status(500).json({
        status: 'error',
        message: 'Failed to generate timetable',
        error: result.error
      });
    }

  } catch (error) {
    console.error('AI Timetable Generation Error:', error);
    res.status(500).json({
      status: 'error',
      message: 'AI timetable generation failed',
      error: error.message
    });
  }
});

// @route   POST /api/ai/predict-time-slots
// @desc    Predict optimal time slots for a new class
// @access  Private (Faculty/Admin)
router.post('/predict-time-slots', [
  authenticateToken,
  requireFaculty,
  body('subjectId').isMongoId().withMessage('Valid subject ID is required'),
  body('facultyId').isMongoId().withMessage('Valid faculty ID is required'),
  body('classroomId').isMongoId().withMessage('Valid classroom ID is required')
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

    const { subjectId, facultyId, classroomId } = req.body;

    console.log('🔮 AI Time Slot Prediction Request:', {
      subjectId,
      facultyId,
      classroomId
    });

    // Predict optimal time slots using AI
    const result = await aiEngine.predictOptimalTimeSlots(subjectId, facultyId, classroomId);

    if (result.success) {
      res.json({
        status: 'success',
        message: 'AI time slot predictions generated',
        data: {
          recommendations: result.recommendations,
          reasoning: result.reasoning,
          predictedAt: new Date().toISOString(),
          algorithm: 'Machine Learning Pattern Analysis'
        }
      });
    } else {
      res.status(500).json({
        status: 'error',
        message: 'Failed to predict time slots',
        error: result.error
      });
    }

  } catch (error) {
    console.error('AI Time Slot Prediction Error:', error);
    res.status(500).json({
      status: 'error',
      message: 'AI time slot prediction failed',
      error: error.message
    });
  }
});

// @route   POST /api/ai/auto-resolve-conflicts
// @desc    Automatically resolve timetable conflicts using AI
// @access  Private (Faculty/Admin)
router.post('/auto-resolve-conflicts', [
  authenticateToken,
  requireFaculty
], async (req, res) => {
  try {
    console.log('🤖 AI Conflict Resolution Request');

    // Auto-resolve conflicts using AI
    const result = await aiEngine.autoResolveConflicts();

    if (result.success) {
      res.json({
        status: 'success',
        message: 'AI conflict resolution completed',
        data: {
          conflictsResolved: result.conflictsResolved,
          resolutions: result.resolutions,
          resolvedAt: new Date().toISOString(),
          algorithm: 'AI Conflict Resolution Engine'
        }
      });
    } else {
      res.status(500).json({
        status: 'error',
        message: 'Failed to resolve conflicts',
        error: result.error
      });
    }

  } catch (error) {
    console.error('AI Conflict Resolution Error:', error);
    res.status(500).json({
      status: 'error',
      message: 'AI conflict resolution failed',
      error: error.message
    });
  }
});

// @route   GET /api/ai/analyze-schedule
// @desc    Analyze current schedule and provide insights
// @access  Private (Faculty/Admin)
router.get('/analyze-schedule', [
  authenticateToken,
  requireFaculty
], async (req, res) => {
  try {
    console.log('📊 AI Schedule Analysis Request');

    // Generate mock analysis for now (will be replaced with real AI analysis)
    const analysis = {
      popularDays: {
        monday: 15,
        tuesday: 18,
        wednesday: 12,
        thursday: 20,
        friday: 16
      },
      popularTimes: {
        '09:00-10:30': 25,
        '10:45-12:15': 30,
        '14:00-15:30': 22,
        '15:45-17:15': 18
      },
      facultyPreferences: {},
      classroomUsage: {}
    };
    
    // Calculate additional insights
    const insights = calculateScheduleInsights(analysis);

    res.json({
      status: 'success',
      message: 'AI schedule analysis completed',
      data: {
        analysis: analysis,
        insights: insights,
        analyzedAt: new Date().toISOString(),
        algorithm: 'AI Pattern Recognition and Analysis'
      }
    });

  } catch (error) {
    console.error('AI Schedule Analysis Error:', error);
    res.status(500).json({
      status: 'error',
      message: 'AI schedule analysis failed',
      error: error.message
    });
  }
});

// @route   POST /api/ai/optimize-schedule
// @desc    Optimize existing schedule using AI
// @access  Private (Faculty/Admin)
router.post('/optimize-schedule', [
  authenticateToken,
  requireFaculty,
  body('optimizationGoals').optional().isArray().withMessage('Optimization goals must be an array'),
  body('constraints').optional().isObject().withMessage('Constraints must be an object')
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

    const { optimizationGoals = [], constraints = {} } = req.body;

    console.log('⚡ AI Schedule Optimization Request:', {
      goals: optimizationGoals,
      constraints: constraints
    });

    // Optimize existing schedule
    const result = await optimizeExistingSchedule(optimizationGoals, constraints);

    res.json({
      status: 'success',
      message: 'AI schedule optimization completed',
      data: {
        optimizations: result.optimizations,
        improvements: result.improvements,
        optimizedAt: new Date().toISOString(),
        algorithm: 'AI Multi-Objective Optimization'
      }
    });

  } catch (error) {
    console.error('AI Schedule Optimization Error:', error);
    res.status(500).json({
      status: 'error',
      message: 'AI schedule optimization failed',
      error: error.message
    });
  }
});

// @route   GET /api/ai/recommendations
// @desc    Get AI-powered recommendations for schedule improvements
// @access  Private (Faculty/Admin)
router.get('/recommendations', [
  authenticateToken,
  requireFaculty
], async (req, res) => {
  try {
    console.log('💡 AI Recommendations Request');

    // Generate AI recommendations (simplified version for now)
    const recommendations = generateAIRecommendations();

    res.json({
      status: 'success',
      message: 'AI recommendations generated',
      data: {
        recommendations: recommendations,
        generatedAt: new Date().toISOString(),
        algorithm: 'AI Recommendation Engine'
      }
    });

  } catch (error) {
    console.error('AI Recommendations Error:', error);
    res.status(500).json({
      status: 'error',
      message: 'AI recommendations generation failed',
      error: error.message
    });
  }
});

// Helper function to calculate schedule insights
function calculateScheduleInsights(analysis) {
  const insights = {
    efficiency: 0,
    utilization: 0,
    conflicts: 0,
    recommendations: []
  };

  // Calculate efficiency based on popular time slots
  const totalSlots = Object.values(analysis.popularTimes).reduce((sum, count) => sum + count, 0);
  const optimalSlots = Object.values(analysis.popularTimes).filter(count => count > totalSlots * 0.1).length;
  insights.efficiency = Math.round((optimalSlots / Object.keys(analysis.popularTimes).length) * 100);

  // Calculate utilization
  const totalClasses = Object.values(analysis.popularDays).reduce((sum, count) => sum + count, 0);
  const maxPossibleClasses = Object.keys(analysis.popularDays).length * 8; // 8 time slots per day
  insights.utilization = Math.round((totalClasses / maxPossibleClasses) * 100);

  // Generate recommendations based on analysis
  if (insights.efficiency < 70) {
    insights.recommendations.push({
      type: 'efficiency',
      message: 'Schedule efficiency is below optimal. Consider redistributing classes to popular time slots.',
      priority: 'high'
    });
  }

  if (insights.utilization < 60) {
    insights.recommendations.push({
      type: 'utilization',
      message: 'Classroom utilization is low. Consider adding more classes or optimizing existing ones.',
      priority: 'medium'
    });
  }

  return insights;
}

// Helper function to optimize existing schedule
async function optimizeExistingSchedule(goals, constraints) {
  const optimizations = [];
  const improvements = [];

  // This would implement actual optimization logic
  // For now, return mock data
  optimizations.push({
    type: 'time_slot_redistribution',
    description: 'Redistributed 5 classes to more optimal time slots',
    impact: 'high'
  });

  optimizations.push({
    type: 'faculty_load_balancing',
    description: 'Balanced faculty workload across 3 instructors',
    impact: 'medium'
  });

  improvements.push({
    metric: 'efficiency',
    before: 65,
    after: 85,
    improvement: 20
  });

  improvements.push({
    metric: 'utilization',
    before: 70,
    after: 90,
    improvement: 20
  });

  return { optimizations, improvements };
}

// Helper function to generate AI recommendations
function generateAIRecommendations() {
  const recommendations = [];

  recommendations.push({
    id: 'rec_001',
    type: 'scheduling',
    title: 'Optimize Morning Classes',
    description: 'Consider scheduling more classes in the 9:00-11:00 AM time slot for better student attendance.',
    priority: 'high',
    impact: 'student_engagement',
    implementation: 'Move 3-4 classes from afternoon to morning slots'
  });

  recommendations.push({
    id: 'rec_002',
    type: 'resource',
    title: 'Improve Classroom Utilization',
    description: 'Classroom CR101 is underutilized. Consider scheduling additional classes or workshops.',
    priority: 'medium',
    impact: 'resource_efficiency',
    implementation: 'Add 2-3 additional classes to CR101'
  });

  recommendations.push({
    id: 'rec_003',
    type: 'faculty',
    title: 'Balance Faculty Workload',
    description: 'Dr. Sharma has 45 hours/week while Prof. Gupta has only 25 hours/week.',
    priority: 'high',
    impact: 'workload_balance',
    implementation: 'Redistribute 2 classes from Dr. Sharma to Prof. Gupta'
  });

  recommendations.push({
    id: 'rec_004',
    type: 'conflict',
    title: 'Resolve Time Conflicts',
    description: '3 conflicts detected between faculty schedules and classroom availability.',
    priority: 'critical',
    impact: 'scheduling_integrity',
    implementation: 'Use AI auto-resolution to fix conflicts automatically'
  });

  return recommendations;
}

module.exports = router;
