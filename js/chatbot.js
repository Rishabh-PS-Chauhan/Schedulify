/**
 * AI Chatbot for Timetable Scheduler
 * Provides intelligent assistance and support
 */

class AIChatbot {
  constructor() {
    this.isOpen = false;
    this.isTyping = false;
    this.messageHistory = [];
    this.apiService = null;
    this.quickActions = [
      "Help with timetable",
      "Schedule a class",
      "Check availability",
      "Report an issue",
      "AI recommendations",
      "How to use the system"
    ];
    
    // Auto-initialize when the DOM is ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.init());
    } else {
      this.init();
    }
  }

  /**
   * Initialize the chatbot
   */
  init() {
    console.log('🤖 Initializing AI Chatbot...');
    try {
      this.createChatbotHTML();
      this.attachEventListeners();
      this.initializeApiService();
      this.loadWelcomeMessage();
      console.log('✅ AI Chatbot initialized successfully');
    } catch (error) {
      console.error('❌ Error initializing chatbot:', error);
    }
  }

  /**
   * Create chatbot HTML structure
   */
  createChatbotHTML() {
    console.log('🔧 Creating chatbot HTML structure...');
    
    // Create toggle button
    const toggleButton = document.createElement('button');
    toggleButton.className = 'chatbot-toggle';
    toggleButton.innerHTML = '💬';
    toggleButton.id = 'chatbot-toggle';
    document.body.appendChild(toggleButton);
    console.log('✅ Toggle button created and added to DOM');

    // Create chatbot container
    const chatbotContainer = document.createElement('div');
    chatbotContainer.className = 'chatbot-container';
    chatbotContainer.id = 'chatbot-container';
    chatbotContainer.innerHTML = `
      <div class="chatbot-header">
        <div class="chatbot-title">AI Assistant</div>
        <div class="chatbot-status">
          <div class="status-dot"></div>
          <span>Online</span>
        </div>
        <button class="chatbot-close" id="chatbot-close" title="Close Chat">×</button>
      </div>
      
      <div class="chatbot-messages" id="chatbot-messages">
        <div class="chatbot-welcome">
          <h3>👋 Hello! I'm your AI Assistant</h3>
          <p>I can help you with timetable management, scheduling, and answer any questions you might have. How can I assist you today?</p>
        </div>
      </div>
      
      <div class="chatbot-quick-actions" id="chatbot-quick-actions">
        ${this.quickActions.map(action => 
          `<button class="quick-action" data-action="${action}">${action}</button>`
        ).join('')}
      </div>
      
      <div class="chatbot-input-container">
        <div class="chatbot-input-wrapper">
          <textarea 
            class="chatbot-input" 
            id="chatbot-input" 
            placeholder="Type your message here..."
            rows="1"
          ></textarea>
          <button class="chatbot-send" id="chatbot-send">
            <span>➤</span>
          </button>
        </div>
      </div>
    `;
    
    document.body.appendChild(chatbotContainer);
    console.log('✅ Chatbot container created and added to DOM');
  }

  /**
   * Attach event listeners
   */
  attachEventListeners() {
    // Toggle chatbot
    document.getElementById('chatbot-toggle').addEventListener('click', () => {
      this.toggleChatbot();
    });

    // Close chatbot
    document.getElementById('chatbot-close').addEventListener('click', () => {
      this.closeChatbot();
    });

    // Send message
    document.getElementById('chatbot-send').addEventListener('click', () => {
      this.sendMessage();
    });

    // Input handling
    const input = document.getElementById('chatbot-input');
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });

    // Auto-resize textarea
    input.addEventListener('input', () => {
      this.autoResizeTextarea(input);
    });

    // Quick actions
    document.querySelectorAll('.quick-action').forEach(button => {
      button.addEventListener('click', (e) => {
        const action = e.target.dataset.action;
        this.handleQuickAction(action);
      });
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
      if (this.isOpen && 
          !e.target.closest('#chatbot-container') && 
          !e.target.closest('#chatbot-toggle')) {
        this.closeChatbot();
      }
    });
  }

  /**
   * Initialize API service
   */
  initializeApiService() {
    if (window.apiService) {
      this.apiService = window.apiService;
    } else {
      // Fallback API service
      this.apiService = {
        request: async (endpoint, options = {}) => {
          const base =
            (window.APP_CONFIG && window.APP_CONFIG.apiBaseUrl) ||
            'http://localhost:3000/api';
          const url = `${base}${endpoint}`;
          const headers = {
            'Content-Type': 'application/json',
            ...options.headers
          };
          
          const token = localStorage.getItem('authToken');
          if (token) {
            headers['Authorization'] = `Bearer ${token}`;
          }
          
          const response = await fetch(url, {
            ...options,
            headers
          });
          
          if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
          }
          
          return await response.json();
        }
      };
    }
  }

  /**
   * Toggle chatbot visibility
   */
  toggleChatbot() {
    console.log('🔄 Toggling chatbot, current state:', this.isOpen);
    const container = document.getElementById('chatbot-container');
    const toggle = document.getElementById('chatbot-toggle');
    
    if (this.isOpen) {
      this.closeChatbot();
    } else {
      this.openChatbot();
    }
  }

  /**
   * Open chatbot
   */
  openChatbot() {
    console.log('📖 Opening chatbot...');
    const container = document.getElementById('chatbot-container');
    const toggle = document.getElementById('chatbot-toggle');
    
    if (!container) {
      console.error('❌ Chatbot container not found!');
      return;
    }
    
    container.classList.add('open');
    toggle.style.display = 'none';
    this.isOpen = true;
    
    console.log('✅ Chatbot opened successfully');
    
    // Focus on input
    setTimeout(() => {
      const input = document.getElementById('chatbot-input');
      if (input) input.focus();
    }, 300);
  }

  /**
   * Close chatbot
   */
  closeChatbot() {
    console.log('📖 Closing chatbot...');
    const container = document.getElementById('chatbot-container');
    const toggle = document.getElementById('chatbot-toggle');
    
    container.classList.remove('open');
    toggle.style.display = 'flex';
    this.isOpen = false;
    
    console.log('✅ Chatbot closed successfully');
  }

  /**
   * Auto-resize textarea
   */
  autoResizeTextarea(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 100) + 'px';
  }

  /**
   * Send message
   */
  async sendMessage() {
    const input = document.getElementById('chatbot-input');
    const message = input.value.trim();
    
    if (!message || this.isTyping) return;
    
    // Add user message
    this.addMessage(message, 'user');
    input.value = '';
    this.autoResizeTextarea(input);
    
    // Show typing indicator
    this.showTypingIndicator();
    
    try {
      // Get AI response from backend
      const response = await this.getAIResponse(message);
      this.hideTypingIndicator();
      
      // Add service info if available
      const serviceInfo = response.service ? ` (Powered by ${response.service})` : '';
      this.addMessage(response.response + serviceInfo, 'bot');
    } catch (error) {
      console.error('Chatbot error:', error);
      this.hideTypingIndicator();
      this.addMessage("I'm sorry, I'm having trouble connecting right now. Please try again later.", 'bot');
    }
  }

  /**
   * Get AI response
   */
  async getAIResponse(message) {
    try {
      // Try to get response from backend
      const response = await this.apiService.request('/chatbot/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: message,
          context: this.getContext()
        })
      });
      
      if (response.status === 'success') {
        return response.data;
      } else {
        throw new Error(response.message);
      }
    } catch (error) {
      // Fallback to local responses
      return { response: this.getLocalResponse(message), service: 'Local' };
    }
  }

  /**
   * Get local response (fallback)
   */
  getLocalResponse(message) {
    const lowerMessage = message.toLowerCase();
    
    // Timetable related responses
    if (lowerMessage.includes('timetable') || lowerMessage.includes('schedule')) {
      return "I can help you with timetable management! You can create new schedules, view existing ones, or modify them. Would you like me to guide you through any specific timetable task?";
    }
    
    if (lowerMessage.includes('class') || lowerMessage.includes('course')) {
      return "For class management, you can add new classes, assign faculty, or check classroom availability. What specific class-related task do you need help with?";
    }
    
    if (lowerMessage.includes('faculty') || lowerMessage.includes('teacher')) {
      return "I can help you manage faculty information, assign them to classes, or check their availability. What would you like to know about faculty management?";
    }
    
    if (lowerMessage.includes('classroom') || lowerMessage.includes('room')) {
      return "Classroom management includes adding new rooms, checking availability, or managing room types. How can I assist you with classroom-related tasks?";
    }
    
    if (lowerMessage.includes('ai') || lowerMessage.includes('recommendation')) {
      return "Our AI features can help optimize your timetable, resolve conflicts, and provide intelligent recommendations. You can access these through the AI Dashboard!";
    }
    
    if (lowerMessage.includes('help') || lowerMessage.includes('how')) {
      return "I'm here to help! I can assist with timetable management, class scheduling, faculty assignments, and answer questions about the system. What specific help do you need?";
    }
    
    if (lowerMessage.includes('issue') || lowerMessage.includes('problem') || lowerMessage.includes('error')) {
      return "I'm sorry to hear you're experiencing an issue. Please describe the problem in detail, and I'll do my best to help you resolve it or guide you to the right solution.";
    }
    
    // Default responses
    const defaultResponses = [
      "That's an interesting question! I'm here to help with timetable management and scheduling. Could you provide more details about what you need assistance with?",
      "I understand you're looking for help. I specialize in timetable management, class scheduling, and educational administration. How can I assist you today?",
      "I'm your AI assistant for the timetable scheduler system. I can help with scheduling, faculty management, classroom assignments, and more. What would you like to know?",
      "I'm here to help you with all aspects of timetable management. Whether it's creating schedules, managing resources, or optimizing your system, I'm ready to assist!"
    ];
    
    return defaultResponses[Math.floor(Math.random() * defaultResponses.length)];
  }

  /**
   * Get current context
   */
  getContext() {
    return {
      currentPage: window.location.pathname,
      userRole: this.getUserRole(),
      timestamp: new Date().toISOString()
    };
  }

  /**
   * Get user role
   */
  getUserRole() {
    try {
      const user = JSON.parse(localStorage.getItem('currentUser') || '{}');
      return user.role || 'guest';
    } catch {
      return 'guest';
    }
  }

  /**
   * Add message to chat
   */
  addMessage(content, sender) {
    const messagesContainer = document.getElementById('chatbot-messages');
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;
    
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    messageDiv.innerHTML = `
      <div class="message-avatar">
        ${sender === 'bot' ? '🤖' : '👤'}
      </div>
      <div class="message-content">
        ${this.formatMessage(content)}
        <div class="message-time">${time}</div>
      </div>
    `;
    
    messagesContainer.appendChild(messageDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    // Store in history
    this.messageHistory.push({ content, sender, timestamp: new Date() });
  }

  /**
   * Format message content
   */
  formatMessage(content) {
    // Convert URLs to links
    content = content.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank">$1</a>');
    
    // Convert line breaks
    content = content.replace(/\n/g, '<br>');
    
    return content;
  }

  /**
   * Show typing indicator
   */
  showTypingIndicator() {
    this.isTyping = true;
    const messagesContainer = document.getElementById('chatbot-messages');
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message bot typing-indicator';
    typingDiv.id = 'typing-indicator';
    
    typingDiv.innerHTML = `
      <div class="message-avatar">🤖</div>
      <div class="message-content">
        <div class="typing-dots">
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
          <div class="typing-dot"></div>
        </div>
      </div>
    `;
    
    messagesContainer.appendChild(typingDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  /**
   * Hide typing indicator
   */
  hideTypingIndicator() {
    this.isTyping = false;
    const typingIndicator = document.getElementById('typing-indicator');
    if (typingIndicator) {
      typingIndicator.remove();
    }
  }

  /**
   * Handle quick actions
   */
  handleQuickAction(action) {
    const input = document.getElementById('chatbot-input');
    input.value = action;
    this.autoResizeTextarea(input);
    input.focus();
  }

  /**
   * Load welcome message
   */
  loadWelcomeMessage() {
    // Welcome message is already in HTML
  }

  /**
   * Show notification
   */
  showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: ${type === 'error' ? '#ef4444' : type === 'success' ? '#10b981' : '#3b82f6'};
      color: white;
      padding: 12px 20px;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      z-index: 1002;
      animation: slideIn 0.3s ease-out;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 5000);
  }
}

// Initialize chatbot when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  // Only initialize on pages other than login
  if (!window.location.pathname.includes('login.html')) {
    window.aiChatbot = new AIChatbot();
  }
});

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AIChatbot;
}
