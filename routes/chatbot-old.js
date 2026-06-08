const express = require('express');
const router = express.Router();
const AIServiceIntegration = require('../ai-services/ai-integration');

// Initialize AI service integration
const aiService = new AIServiceIntegration();

/**
 * AI Chatbot Routes
 * Provides intelligent conversation capabilities with ChatGPT and Gemini
 */

// Chat endpoint
router.post('/chat', async (req, res) => {
  try {
    const { message, context } = req.body;
    
    if (!message) {
      return res.status(400).json({
        status: 'error',
        message: 'Message is required'
      });
    }

    console.log('🤖 Chat request:', { message: message.substring(0, 100), context });

    // Get AI response from integrated services
    const aiResponse = await aiService.getAIResponse(message, context);
    
    res.json({
      status: 'success',
      data: {
        response: aiResponse.response,
        service: aiResponse.service,
        model: aiResponse.model,
        usage: aiResponse.usage,
        timestamp: new Date().toISOString(),
        context: context
      }
    });
  } catch (error) {
    console.error('❌ Chatbot error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to process chat message',
      details: error.message
    });
  }
});

// Get chatbot suggestions
router.get('/suggestions', async (req, res) => {
  try {
    const suggestions = [
      "Help me create a new timetable",
      "How do I assign faculty to classes?",
      "Check classroom availability",
      "Show me AI recommendations",
      "How to resolve scheduling conflicts?",
      "What are the system features?",
      "Help with batch management",
      "How to add new subjects?"
    ];
    
    res.json({
      status: 'success',
      data: {
        suggestions: suggestions
      }
    });
  } catch (error) {
    console.error('Suggestions error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to get suggestions'
    });
  }
});

// Get chatbot status
router.get('/status', (req, res) => {
  const serviceStatus = aiService.getServiceStatus();
  
  res.json({
    status: 'success',
    data: {
      online: true,
      version: '2.0.0',
      features: [
        'Timetable Management',
        'Class Scheduling',
        'Faculty Management',
        'Resource Optimization',
        'AI Recommendations',
        'Conflict Resolution',
        'ChatGPT Integration',
        'Gemini Integration'
      ],
      aiServices: serviceStatus
    }
  });
});

// Test AI services
router.get('/test-services', async (req, res) => {
  try {
    console.log('🧪 Testing AI services...');
    const testResults = await aiService.testServices();
    
    res.json({
      status: 'success',
      data: {
        testResults,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('❌ AI service test error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to test AI services',
      details: error.message
    });
  }
});

// Get AI service configuration
router.get('/config', (req, res) => {
  const serviceStatus = aiService.getServiceStatus();
  
  res.json({
    status: 'success',
    data: {
      configured: serviceStatus.configured,
      services: serviceStatus.services,
      rateLimit: serviceStatus.rateLimit
    }
  });
});

// AI response generation is now handled by AIServiceIntegration
// The old generateAIResponse function has been replaced with AI service integration
  const lowerMessage = message.toLowerCase();
  
  // Timetable management responses
  if (lowerMessage.includes('timetable') || lowerMessage.includes('schedule')) {
    return generateTimetableResponse(lowerMessage);
  }
  
  // Class management responses
  if (lowerMessage.includes('class') || lowerMessage.includes('course')) {
    return generateClassResponse(lowerMessage);
  }
  
  // Faculty management responses
  if (lowerMessage.includes('faculty') || lowerMessage.includes('teacher') || lowerMessage.includes('professor')) {
    return generateFacultyResponse(lowerMessage);
  }
  
  // Classroom management responses
  if (lowerMessage.includes('classroom') || lowerMessage.includes('room') || lowerMessage.includes('hall')) {
    return generateClassroomResponse(lowerMessage);
  }
  
  // AI features responses
  if (lowerMessage.includes('ai') || lowerMessage.includes('artificial intelligence') || lowerMessage.includes('recommendation')) {
    return generateAIResponse(lowerMessage);
  }
  
  // System help responses
  if (lowerMessage.includes('help') || lowerMessage.includes('how') || lowerMessage.includes('guide')) {
    return generateHelpResponse(lowerMessage);
  }
  
  // Error/problem responses
  if (lowerMessage.includes('error') || lowerMessage.includes('problem') || lowerMessage.includes('issue') || lowerMessage.includes('bug')) {
    return generateErrorResponse(lowerMessage);
  }
  
  // Batch management responses
  if (lowerMessage.includes('batch') || lowerMessage.includes('student')) {
    return generateBatchResponse(lowerMessage);
  }
  
  // Subject management responses
  if (lowerMessage.includes('subject') || lowerMessage.includes('course')) {
    return generateSubjectResponse(lowerMessage);
  }
  
  // Default response
  return generateDefaultResponse(lowerMessage);
}

function generateTimetableResponse(message) {
  const responses = [
    "I can help you with timetable management! You can create new timetables, view existing ones, modify schedules, or generate optimal timetables using AI. What specific timetable task would you like assistance with?",
    "For timetable management, you have several options: create new schedules, view current timetables, modify existing ones, or use AI to generate optimal timetables. Which option interests you?",
    "Timetable management is one of our core features! I can guide you through creating schedules, managing time slots, assigning classes, or using our AI optimization tools. How can I help you today?"
  ];
  
  if (message.includes('create') || message.includes('new')) {
    return "To create a new timetable, go to the Dashboard tab and use the 'Generate Timetable' form. You'll need to specify the batch, subject, faculty, and number of classes per week. Would you like me to walk you through the process?";
  }
  
  if (message.includes('view') || message.includes('show') || message.includes('display')) {
    return "You can view all timetables in the 'Timetables' tab. There you'll find a comprehensive table with all scheduled classes, and you can filter by batch or faculty. The AI Dashboard also provides visual insights about your schedules.";
  }
  
  if (message.includes('modify') || message.includes('edit') || message.includes('change')) {
    return "To modify timetables, you can edit individual entries in the Timetables tab, or use the AI Dashboard's auto-optimization features to make intelligent adjustments. What specific changes do you need to make?";
  }
  
  return responses[Math.floor(Math.random() * responses.length)];
}

function generateClassResponse(message) {
  const responses = [
    "I can help you with class management! This includes scheduling classes, assigning faculty, managing time slots, and ensuring proper resource allocation. What aspect of class management do you need help with?",
    "Class management involves creating, scheduling, and organizing educational sessions. I can guide you through adding new classes, managing schedules, or resolving conflicts. How can I assist you?",
    "For class management, you can schedule new classes, assign faculty members, select appropriate time slots, and manage classroom assignments. What specific class-related task do you need help with?"
  ];
  
  if (message.includes('schedule') || message.includes('time')) {
    return "To schedule classes, use the main timetable form on the Dashboard. You can specify the batch, subject, faculty, and number of classes per week. The system will automatically assign appropriate time slots and classrooms.";
  }
  
  if (message.includes('assign') || message.includes('faculty')) {
    return "To assign faculty to classes, select the faculty member from the dropdown in the timetable form. You can also manage faculty assignments through the Faculty Management section in the sidebar.";
  }
  
  return responses[Math.floor(Math.random() * responses.length)];
}

function generateFacultyResponse(message) {
  const responses = [
    "I can help you with faculty management! This includes adding new faculty members, managing their information, assigning them to classes, and tracking their schedules. What faculty-related task do you need assistance with?",
    "Faculty management covers adding, editing, and organizing faculty information, as well as managing their teaching assignments and schedules. How can I help you with faculty management today?",
    "For faculty management, you can add new faculty members, update their information, assign them to classes, and view their teaching loads. What specific faculty task do you need help with?"
  ];
  
  if (message.includes('add') || message.includes('new')) {
    return "To add new faculty members, go to the Faculty Management section in the sidebar. Fill out the form with their name, email, department, and designation. The system will automatically make them available for class assignments.";
  }
  
  if (message.includes('assign') || message.includes('schedule')) {
    return "To assign faculty to classes, use the timetable form on the Dashboard. Select the faculty member from the dropdown, and they'll be assigned to the class. You can also view faculty schedules in the Timetables section.";
  }
  
  return responses[Math.floor(Math.random() * responses.length)];
}

function generateClassroomResponse(message) {
  const responses = [
    "I can help you with classroom management! This includes adding new classrooms, checking availability, managing room types, and ensuring optimal resource utilization. What classroom-related task do you need help with?",
    "Classroom management involves adding rooms, tracking availability, managing different room types (lecture halls, labs, seminar rooms), and optimizing space usage. How can I assist you today?",
    "For classroom management, you can add new classrooms, check their availability, manage room types and capacities, and view utilization reports. What specific classroom task do you need help with?"
  ];
  
  if (message.includes('add') || message.includes('new')) {
    return "To add new classrooms, go to the Classroom Management section in the sidebar. Specify the room name, capacity, and type (lecture hall, laboratory, or seminar room). The system will automatically track availability.";
  }
  
  if (message.includes('availability') || message.includes('available')) {
    return "You can check classroom availability in the Timetables section, where you'll see which rooms are occupied and when. The AI Dashboard also provides utilization insights and recommendations for better resource management.";
  }
  
  return responses[Math.floor(Math.random() * responses.length)];
}

function generateAIResponse(message) {
  const responses = [
    "Our AI features can help optimize your timetable, resolve conflicts, and provide intelligent recommendations! You can access these through the AI Dashboard. What specific AI feature interests you?",
    "The AI system offers timetable optimization, conflict resolution, predictive scheduling, and intelligent recommendations. Check out the AI Dashboard for these powerful features. How can I help you with AI capabilities?",
    "AI features include automatic timetable generation, conflict detection and resolution, resource optimization, and smart recommendations. Access these through the AI Dashboard. What AI feature would you like to explore?"
  ];
  
  if (message.includes('optimize') || message.includes('optimization')) {
    return "The AI optimization feature can automatically improve your timetable by resolving conflicts, optimizing resource usage, and improving efficiency. Go to the AI Dashboard and click 'Auto-Optimize' to use this feature.";
  }
  
  if (message.includes('conflict') || message.includes('resolve')) {
    return "The AI conflict resolution feature can automatically detect and resolve scheduling conflicts. Use the 'Auto-Resolve Conflicts' button in the AI Dashboard to let AI handle conflicts intelligently.";
  }
  
  if (message.includes('recommendation') || message.includes('suggest')) {
    return "AI recommendations provide intelligent suggestions for improving your timetable. These appear in the AI Dashboard and can help optimize scheduling, resource usage, and overall efficiency.";
  }
  
  return responses[Math.floor(Math.random() * responses.length)];
}

function generateHelpResponse(message) {
  const responses = [
    "I'm here to help! I can assist with timetable management, class scheduling, faculty assignments, classroom management, and AI features. What specific help do you need?",
    "I can guide you through all aspects of the timetable scheduler system. Whether it's creating schedules, managing resources, or using AI features, I'm ready to assist! What would you like to know?",
    "I'm your AI assistant for the timetable scheduler. I can help with scheduling, faculty management, classroom assignments, batch management, and more. How can I assist you today?"
  ];
  
  if (message.includes('feature') || message.includes('capability')) {
    return "The system includes: Timetable Management (create, view, edit schedules), Faculty Management (add, assign faculty), Classroom Management (room allocation), Batch Management (student groups), Subject Management (course catalog), Leave Management (faculty absences), and AI Features (optimization, recommendations, conflict resolution).";
  }
  
  if (message.includes('start') || message.includes('begin') || message.includes('first')) {
    return "To get started: 1) Add faculty members in Faculty Management, 2) Add classrooms in Classroom Management, 3) Add subjects in Subject Management, 4) Create batches in Batch Management, 5) Generate timetables using the Dashboard form, 6) Use AI Dashboard for optimization.";
  }
  
  return responses[Math.floor(Math.random() * responses.length)];
}

function generateErrorResponse(message) {
  const responses = [
    "I'm sorry to hear you're experiencing an issue. Please describe the problem in detail, and I'll do my best to help you resolve it or guide you to the right solution.",
    "I understand you're having a problem. Please provide more details about the issue, and I'll help you troubleshoot or find the appropriate solution.",
    "I'm here to help with any issues you're facing. Could you please describe the problem more specifically so I can assist you better?"
  ];
  
  if (message.includes('login') || message.includes('access')) {
    return "For login issues, please check your credentials. Use 'admin@university.edu' with password 'admin123' for admin access, or contact your system administrator for user account issues.";
  }
  
  if (message.includes('slow') || message.includes('performance')) {
    return "If the system is running slowly, try refreshing the page or clearing your browser cache. For persistent performance issues, contact the system administrator.";
  }
  
  return responses[Math.floor(Math.random() * responses.length)];
}

function generateBatchResponse(message) {
  const responses = [
    "I can help you with batch management! This includes creating student batches, managing batch information, and organizing students into groups. What batch-related task do you need assistance with?",
    "Batch management involves creating and managing student groups, organizing them by year and department, and tracking their academic progress. How can I help you with batch management today?",
    "For batch management, you can create new batches, assign students to them, organize by academic year and department, and manage batch-specific schedules. What specific batch task do you need help with?"
  ];
  
  if (message.includes('add') || message.includes('create')) {
    return "To add new batches, go to the Batch Management section in the sidebar. Specify the batch name, academic year, and department. The system will automatically track student counts and assignments.";
  }
  
  return responses[Math.floor(Math.random() * responses.length)];
}

function generateSubjectResponse(message) {
  const responses = [
    "I can help you with subject management! This includes adding new subjects, managing course information, organizing by department, and tracking credits. What subject-related task do you need assistance with?",
    "Subject management covers creating and maintaining the course catalog, organizing subjects by department, managing credits and prerequisites, and ensuring proper course scheduling. How can I help you today?",
    "For subject management, you can add new subjects, specify course codes and credits, organize by department, and manage subject-faculty assignments. What specific subject task do you need help with?"
  ];
  
  if (message.includes('add') || message.includes('create')) {
    return "To add new subjects, go to the Subject Management section in the sidebar. Specify the subject name, code, department, and credits. The system will make them available for timetable creation.";
  }
  
  return responses[Math.floor(Math.random() * responses.length)];
}

function generateDefaultResponse(message) {
  const responses = [
    "That's an interesting question! I'm here to help with timetable management and educational administration. Could you provide more details about what you need assistance with?",
    "I understand you're looking for help. I specialize in timetable management, class scheduling, and educational administration. How can I assist you today?",
    "I'm your AI assistant for the timetable scheduler system. I can help with scheduling, faculty management, classroom assignments, and more. What would you like to know?",
    "I'm here to help you with all aspects of timetable management. Whether it's creating schedules, managing resources, or optimizing your system, I'm ready to assist!",
    "I can assist you with timetable management, class scheduling, faculty assignments, classroom management, and AI-powered optimization. What specific help do you need?"
  ];
  
  return responses[Math.floor(Math.random() * responses.length)];
}

module.exports = router;
