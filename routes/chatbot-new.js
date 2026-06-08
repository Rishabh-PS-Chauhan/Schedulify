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
      "Show me available classrooms",
      "How do I schedule a class?",
      "Check my teaching load",
      "View AI recommendations",
      "Help with conflict resolution",
      "How to add a new faculty member?",
      "Show me student batches",
      "Help with leave management",
      "Optimize my schedule"
    ];
    
    res.json({
      status: 'success',
      data: {
        suggestions,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('❌ Suggestions error:', error);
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

module.exports = router;
