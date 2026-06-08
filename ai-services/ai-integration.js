/**
 * AI Service Integration Module
 * Integrates ChatGPT and Gemini APIs for intelligent chatbot responses
 */

const axios = require('axios');

class AIServiceIntegration {
  constructor() {
    this.openaiApiKey = process.env.OPENAI_API_KEY;
    this.geminiApiKey = process.env.GEMINI_API_KEY;
    this.openaiBaseUrl = 'https://api.openai.com/v1';
    this.geminiBaseUrl = 'https://generativelanguage.googleapis.com/v1beta';
    
    // Rate limiting and fallback configuration
    this.serviceStatus = {
      openai: { available: true, lastError: null, requestCount: 0 },
      gemini: { available: true, lastError: null, requestCount: 0 }
    };
    
    this.maxRequestsPerMinute = 60;
    this.requestHistory = [];
  }

  /**
   * Get AI response from available services
   */
  async getAIResponse(message, context = {}) {
    try {
      console.log('🤖 AI Integration: Processing message:', message.substring(0, 50) + '...');
      
      // Clean up old requests from history
      this.cleanupRequestHistory();
      
      // Check rate limits
      if (this.isRateLimited()) {
        console.log('⚠️ AI Integration: Rate limited, using fallback');
        return this.getFallbackResponse(message, context);
      }

      // Try services in order of preference
      const services = this.getAvailableServices();
      console.log('🔧 AI Integration: Available services:', services);
      
      for (const service of services) {
        try {
          console.log(`🚀 AI Integration: Trying ${service}...`);
          const response = await this.callAIService(service, message, context);
          if (response) {
            console.log(`✅ AI Integration: ${service} responded successfully`);
            this.updateServiceStatus(service, true);
            return response;
          }
        } catch (error) {
          console.error(`❌ AI Integration: ${service} service error:`, error.message);
          this.updateServiceStatus(service, false, error.message);
        }
      }

      // If all services fail, return fallback
      console.log('⚠️ AI Integration: All services failed, using fallback');
      return this.getFallbackResponse(message, context);
      
    } catch (error) {
      console.error('❌ AI Integration: General error:', error);
      return this.getFallbackResponse(message, context);
    }
  }

  /**
   * Call specific AI service
   */
  async callAIService(service, message, context) {
    this.recordRequest();
    
    switch (service) {
      case 'openai':
        return await this.callOpenAI(message, context);
      case 'gemini':
        return await this.callGemini(message, context);
      default:
        throw new Error(`Unknown service: ${service}`);
    }
  }

  /**
   * Call OpenAI ChatGPT API
   */
  async callOpenAI(message, context) {
    if (!this.openaiApiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const systemPrompt = this.buildSystemPrompt(context);
    
    const response = await axios.post(
      `${this.openaiBaseUrl}/chat/completions`,
      {
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message }
        ],
        max_tokens: 500,
        temperature: 0.7,
        top_p: 1,
        frequency_penalty: 0,
        presence_penalty: 0
      },
      {
        headers: {
          'Authorization': `Bearer ${this.openaiApiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      }
    );

    return {
      response: response.data.choices[0].message.content,
      service: 'ChatGPT',
      model: 'gpt-3.5-turbo',
      usage: response.data.usage
    };
  }

  /**
   * Call Google Gemini API
   */
  async callGemini(message, context) {
    if (!this.geminiApiKey) {
      throw new Error('Gemini API key not configured');
    }

    const systemPrompt = this.buildSystemPrompt(context);
    const fullPrompt = `${systemPrompt}\n\nUser: ${message}\n\nAssistant:`;

    const response = await axios.post(
      `${this.geminiBaseUrl}/models/gemini-1.5-flash:generateContent?key=${this.geminiApiKey}`,
      {
        contents: [{
          parts: [{
            text: fullPrompt
          }]
        }],
        generationConfig: {
          temperature: 0.7,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 500,
        },
        safetySettings: [
          {
            category: "HARM_CATEGORY_HARASSMENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_HATE_SPEECH",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          },
          {
            category: "HARM_CATEGORY_DANGEROUS_CONTENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE"
          }
        ]
      },
      {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000
      }
    );

    return {
      response: response.data.candidates[0].content.parts[0].text,
      service: 'Gemini',
      model: 'gemini-1.5-flash',
      usage: response.data.usageMetadata
    };
  }

  /**
   * Build system prompt based on context
   */
  buildSystemPrompt(context) {
    const basePrompt = `You are an AI assistant for a college timetable scheduling system called "Schedulify". You help users with:

1. Timetable management and scheduling
2. Classroom and resource allocation
3. Faculty and student queries
4. Conflict resolution
5. Academic planning and optimization

Current context:
- User role: ${context.userRole || 'Unknown'}
- Current page: ${context.currentPage || 'Unknown'}
- System status: ${context.systemStatus || 'Active'}

Guidelines:
- Be helpful, professional, and concise
- Provide specific, actionable advice
- Use emojis appropriately to make responses engaging
- If asked about technical issues, provide step-by-step solutions
- Always maintain a positive and supportive tone
- If you don't know something, admit it and suggest alternatives

Respond in a friendly, helpful manner that's appropriate for an educational institution.`;

    return basePrompt;
  }

  /**
   * Get fallback response when AI services are unavailable
   */
  getFallbackResponse(message, context) {
    const fallbackResponses = [
      "I'm currently experiencing some technical difficulties with my AI services. Let me help you with some common timetable management tasks:",
      "I'm having trouble connecting to my AI services right now, but I can still assist you with basic timetable operations:",
      "My AI services are temporarily unavailable, but here are some helpful options for you:"
    ];

    const suggestions = [
      "📅 Check your current timetable",
      "🏫 View available classrooms",
      "👥 Contact faculty members",
      "📝 Submit a leave application",
      "⚙️ Access system settings",
      "📊 View analytics and reports"
    ];

    const randomFallback = fallbackResponses[Math.floor(Math.random() * fallbackResponses.length)];
    
    return {
      response: `${randomFallback}\n\n${suggestions.map(s => `• ${s}`).join('\n')}\n\nPlease try again in a few moments, or contact support if the issue persists.`,
      service: 'Fallback',
      model: 'Local',
      usage: null
    };
  }

  /**
   * Get available services based on configuration and status
   */
  getAvailableServices() {
    const services = [];
    
    console.log('🔍 AI Integration: Checking service availability...');
    console.log('🔍 OpenAI API Key:', this.openaiApiKey ? 'Set' : 'Not set');
    console.log('🔍 Gemini API Key:', this.geminiApiKey ? 'Set' : 'Not set');
    console.log('🔍 Service Status:', this.serviceStatus);
    
    if (this.openaiApiKey && this.serviceStatus.openai.available) {
      services.push('openai');
    }
    
    if (this.geminiApiKey && this.serviceStatus.gemini.available) {
      services.push('gemini');
    }
    
    console.log('🔍 Available services:', services);
    return services;
  }

  /**
   * Update service status
   */
  updateServiceStatus(service, success, error = null) {
    this.serviceStatus[service].available = success;
    this.serviceStatus[service].lastError = error;
    if (success) {
      this.serviceStatus[service].requestCount++;
    }
  }

  /**
   * Record request for rate limiting
   */
  recordRequest() {
    this.requestHistory.push(Date.now());
  }

  /**
   * Clean up old requests from history
   */
  cleanupRequestHistory() {
    const oneMinuteAgo = Date.now() - 60000;
    this.requestHistory = this.requestHistory.filter(time => time > oneMinuteAgo);
  }

  /**
   * Check if rate limited
   */
  isRateLimited() {
    return this.requestHistory.length >= this.maxRequestsPerMinute;
  }

  /**
   * Get service status
   */
  getServiceStatus() {
    return {
      services: this.serviceStatus,
      rateLimit: {
        current: this.requestHistory.length,
        max: this.maxRequestsPerMinute,
        limited: this.isRateLimited()
      },
      configured: {
        openai: !!this.openaiApiKey,
        gemini: !!this.geminiApiKey
      }
    };
  }

  /**
   * Test AI service connectivity
   */
  async testServices() {
    const results = {};
    
    // Test OpenAI
    if (this.openaiApiKey) {
      try {
        await this.callOpenAI("Hello, this is a test message.", {});
        results.openai = { status: 'success', message: 'OpenAI service is working' };
      } catch (error) {
        results.openai = { status: 'error', message: error.message };
      }
    } else {
      results.openai = { status: 'not_configured', message: 'OpenAI API key not set' };
    }

    // Test Gemini
    if (this.geminiApiKey) {
      try {
        await this.callGemini("Hello, this is a test message.", {});
        results.gemini = { status: 'success', message: 'Gemini service is working' };
      } catch (error) {
        results.gemini = { status: 'error', message: error.message };
      }
    } else {
      results.gemini = { status: 'not_configured', message: 'Gemini API key not set' };
    }

    return results;
  }
}

module.exports = AIServiceIntegration;
