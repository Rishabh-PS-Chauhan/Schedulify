/**
 * AI Dashboard for Timetable Scheduler
 * Provides intelligent insights, recommendations, and automated management
 */

class AIDashboard {
  constructor() {
    this.apiService = null;
    this.insights = null;
    this.recommendations = [];
    this.isAnalyzing = false;
  }

  /**
   * Initialize AI Dashboard
   */
  async init() {
    console.log('🧠 AI Dashboard: Initializing...');
    
    try {
      // Initialize API service
      this.initializeApiService();
      
      // Load AI insights
      await this.loadInsights();
      
      // Load recommendations
      await this.loadRecommendations();
      
      // Set up real-time updates
      this.setupRealTimeUpdates();
      
      console.log('✅ AI Dashboard: Initialized successfully');
      console.log('📊 Final recommendations count:', this.recommendations ? this.recommendations.length : 'undefined');
    } catch (error) {
      console.error('❌ AI Dashboard Error:', error);
    }
  }

  /**
   * Initialize API service
   */
  initializeApiService() {
    if (window.apiService) {
      this.apiService = window.apiService;
      console.log('✅ API Service: Connected');
    } else {
      console.error('❌ API Service: Not available');
      // Create a fallback API service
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
          
          // Get token from localStorage
          const token = localStorage.getItem('authToken');
          if (token) {
            headers['Authorization'] = `Bearer ${token}`;
            console.log('🔑 Using token for API request');
          } else {
            console.warn('⚠️ No authentication token found');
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
    
    // Check if user is authenticated
    const token = localStorage.getItem('authToken');
    const currentUser = localStorage.getItem('currentUser');
    
    if (!token) {
      console.warn('⚠️ No authentication token found. User may not be logged in.');
      console.log('💡 Attempting to auto-login with admin credentials...');
      
      // Try to auto-login with admin credentials (async)
      this.autoLogin();
      return;
    }
    
    if (!currentUser) {
      console.warn('⚠️ No user data found. User may not be logged in.');
      this.showError('Please log in to access AI features');
      return;
    }
    
    console.log('✅ User authenticated:', JSON.parse(currentUser));
  }

  /**
   * Auto-login with admin credentials
   */
  async autoLogin() {
    try {
      const loginResponse = await this.apiService.login('admin@university.edu', 'admin123');
      if (loginResponse.status === 'success') {
        console.log('✅ Auto-login successful');
        localStorage.setItem('currentUser', JSON.stringify(loginResponse.data.user));
        // Reload insights and recommendations after successful login
        await this.loadInsights();
        await this.loadRecommendations();
      }
    } catch (error) {
      console.error('❌ Auto-login failed:', error);
      this.showError('Please log in to access AI features. Go to login page and use admin@university.edu / admin123');
    }
  }

  /**
   * Load AI insights and analytics
   */
  async loadInsights() {
    try {
      console.log('🔄 Loading AI insights...');
      const response = await this.apiService.request('/ai/analyze-schedule');
      console.log('📊 AI insights response:', response);
      
      if (response.status === 'success') {
        this.insights = response.data;
        console.log('✅ AI insights loaded:', this.insights);
        this.renderInsights();
      } else {
        console.error('❌ AI insights failed:', response.message);
        this.showError('Failed to load AI insights: ' + response.message);
      }
    } catch (error) {
      console.error('❌ Failed to load AI insights:', error);
      this.showError('Failed to load AI insights: ' + error.message);
    }
  }

  /**
   * Load AI recommendations
   */
  async loadRecommendations() {
    try {
      console.log('🔄 Loading AI recommendations...');
      const response = await this.apiService.request('/ai/recommendations');
      console.log('📊 AI recommendations response:', response);
      
      if (response.status === 'success') {
        this.recommendations = response.data.recommendations;
        console.log('✅ AI recommendations loaded:', this.recommendations);
        this.renderRecommendations();
      } else {
        console.error('❌ AI recommendations failed:', response.message);
        this.showError('Failed to load AI recommendations: ' + response.message);
      }
    } catch (error) {
      console.error('❌ Failed to load AI recommendations:', error);
      this.showError('Failed to load AI recommendations: ' + error.message);
    }
  }

  /**
   * Render AI insights dashboard
   */
  renderInsights() {
    const insightsContainer = document.getElementById('ai-insights');
    if (!insightsContainer || !this.insights) return;

    const { analysis, insights } = this.insights;

    insightsContainer.innerHTML = `
      <div class="ai-insights-grid">
        <div class="insight-card efficiency">
          <div class="insight-header">
            <h3>📊 Schedule Efficiency</h3>
            <div class="insight-value">${insights.efficiency}%</div>
          </div>
          <div class="insight-progress">
            <div class="progress-bar" style="width: ${insights.efficiency}%"></div>
          </div>
          <p class="insight-description">
            ${insights.efficiency >= 80 ? 'Excellent' : insights.efficiency >= 60 ? 'Good' : 'Needs Improvement'}
          </p>
        </div>

        <div class="insight-card utilization">
          <div class="insight-header">
            <h3>🏢 Resource Utilization</h3>
            <div class="insight-value">${insights.utilization}%</div>
          </div>
          <div class="insight-progress">
            <div class="progress-bar" style="width: ${insights.utilization}%"></div>
          </div>
          <p class="insight-description">
            ${insights.utilization >= 80 ? 'Optimal' : insights.utilization >= 60 ? 'Good' : 'Low'}
          </p>
        </div>

        <div class="insight-card conflicts">
          <div class="insight-header">
            <h3>⚠️ Conflicts</h3>
            <div class="insight-value">${insights.conflicts}</div>
          </div>
          <p class="insight-description">
            ${insights.conflicts === 0 ? 'No conflicts detected' : 'Conflicts need resolution'}
          </p>
        </div>

        <div class="insight-card patterns">
          <div class="insight-header">
            <h3>📈 Popular Time Slots</h3>
          </div>
          <div class="time-slots">
            ${this.renderPopularTimeSlots(analysis.popularTimes)}
          </div>
        </div>
      </div>
    `;
  }

  /**
   * Render popular time slots
   */
  renderPopularTimeSlots(popularTimes) {
    const sortedSlots = Object.entries(popularTimes)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5);

    return sortedSlots.map(([timeSlot, count]) => `
      <div class="time-slot-item">
        <span class="time-slot">${timeSlot}</span>
        <span class="count">${count} classes</span>
      </div>
    `).join('');
  }

  /**
   * Render AI recommendations
   */
  renderRecommendations() {
    console.log('🎨 Rendering recommendations...');
    const recommendationsContainer = document.getElementById('ai-recommendations');
    console.log('📦 Recommendations container:', recommendationsContainer);
    
    if (!recommendationsContainer) {
      console.error('❌ AI recommendations container not found!');
      return;
    }

    console.log('📊 Recommendations to render:', this.recommendations);

    recommendationsContainer.innerHTML = `
      <div class="recommendations-header">
        <h3>💡 AI Recommendations</h3>
        <button class="btn btn-primary" onclick="aiDashboard.autoOptimize()">
          <i class="icon-ai"></i> Auto-Optimize
        </button>
      </div>
      <div class="recommendations-list">
        ${this.recommendations.map(rec => this.renderRecommendation(rec)).join('')}
      </div>
    `;
    
    console.log('✅ Recommendations rendered successfully');
  }

  /**
   * Render individual recommendation
   */
  renderRecommendation(recommendation) {
    const priorityClass = recommendation.priority === 'critical' ? 'critical' : 
                         recommendation.priority === 'high' ? 'high' : 'medium';

    return `
      <div class="recommendation-card ${priorityClass}">
        <div class="recommendation-header">
          <h4>${recommendation.title}</h4>
          <span class="priority-badge ${priorityClass}">${recommendation.priority}</span>
        </div>
        <p class="recommendation-description">${recommendation.description}</p>
        <div class="recommendation-actions">
          <button class="btn btn-sm btn-primary" onclick="aiDashboard.applyRecommendation('${recommendation.id}')">
            Apply
          </button>
          <button class="btn btn-sm btn-secondary" onclick="aiDashboard.dismissRecommendation('${recommendation.id}')">
            Dismiss
          </button>
        </div>
      </div>
    `;
  }

  /**
   * Generate optimal timetable using AI
   */
  async generateOptimalTimetable() {
    if (this.isAnalyzing) {
      this.showError('AI analysis is already in progress');
      return;
    }

    this.isAnalyzing = true;
    this.showLoading('Generating optimal timetable using AI...');

    try {
      // Get current requirements
      const requirements = await this.getCurrentRequirements();
      
      const response = await this.apiService.request('/ai/generate-timetable', {
        method: 'POST',
        body: JSON.stringify(requirements)
      });

      if (response.status === 'success') {
        this.showSuccess('AI-generated timetable created successfully!');
        this.displayTimetableResults(response.data);
      } else {
        this.showError('Failed to generate optimal timetable');
      }
    } catch (error) {
      console.error('AI Timetable Generation Error:', error);
      this.showError('AI timetable generation failed');
    } finally {
      this.isAnalyzing = false;
      this.hideLoading();
    }
  }

  /**
   * Predict optimal time slots
   */
  async predictTimeSlots(subjectId, facultyId, classroomId) {
    try {
      const response = await this.apiService.request('/ai/predict-time-slots', {
        method: 'POST',
        body: JSON.stringify({
          subjectId,
          facultyId,
          classroomId
        })
      });

      if (response.status === 'success') {
        this.displayTimeSlotPredictions(response.data);
      } else {
        this.showError('Failed to predict time slots');
      }
    } catch (error) {
      console.error('AI Time Slot Prediction Error:', error);
      this.showError('AI time slot prediction failed');
    }
  }

  /**
   * Auto-resolve conflicts using AI
   */
  async autoResolveConflicts() {
    if (this.isAnalyzing) {
      this.showError('AI analysis is already in progress');
      return;
    }

    this.isAnalyzing = true;
    this.showLoading('Auto-resolving conflicts using AI...');

    try {
      const response = await this.apiService.request('/ai/auto-resolve-conflicts', {
        method: 'POST'
      });

      if (response.status === 'success') {
        this.showSuccess(`AI resolved ${response.data.conflictsResolved} conflicts!`);
        this.displayConflictResolutions(response.data.resolutions);
        
        // Refresh insights after conflict resolution
        await this.loadInsights();
      } else {
        this.showError('Failed to auto-resolve conflicts');
      }
    } catch (error) {
      console.error('AI Conflict Resolution Error:', error);
      this.showError('AI conflict resolution failed');
    } finally {
      this.isAnalyzing = false;
      this.hideLoading();
    }
  }

  /**
   * Auto-optimize schedule
   */
  async autoOptimize() {
    if (this.isAnalyzing) {
      this.showError('AI analysis is already in progress');
      return;
    }

    this.isAnalyzing = true;
    this.showLoading('Auto-optimizing schedule using AI...');

    try {
      const response = await this.apiService.request('/ai/optimize-schedule', {
        method: 'POST',
        body: JSON.stringify({
          optimizationGoals: ['efficiency', 'utilization', 'conflict_resolution'],
          constraints: {}
        })
      });

      if (response.status === 'success') {
        this.showSuccess('AI optimization completed!');
        this.displayOptimizationResults(response.data);
        
        // Refresh insights after optimization
        await this.loadInsights();
      } else {
        this.showError('Failed to auto-optimize schedule');
      }
    } catch (error) {
      console.error('AI Optimization Error:', error);
      this.showError('AI optimization failed');
    } finally {
      this.isAnalyzing = false;
      this.hideLoading();
    }
  }

  /**
   * Apply a specific recommendation
   */
  async applyRecommendation(recommendationId) {
    const recommendation = this.recommendations.find(rec => rec.id === recommendationId);
    if (!recommendation) return;

    try {
      this.showLoading(`Applying recommendation: ${recommendation.title}...`);

      // Apply the recommendation based on its type
      switch (recommendation.type) {
        case 'scheduling':
          await this.applySchedulingRecommendation(recommendation);
          break;
        case 'resource':
          await this.applyResourceRecommendation(recommendation);
          break;
        case 'faculty':
          await this.applyFacultyRecommendation(recommendation);
          break;
        case 'conflict':
          await this.autoResolveConflicts();
          break;
        default:
          this.showError('Unknown recommendation type');
          return;
      }

      this.showSuccess(`Applied recommendation: ${recommendation.title}`);
      
      // Remove the applied recommendation
      this.recommendations = this.recommendations.filter(rec => rec.id !== recommendationId);
      this.renderRecommendations();
      
      // Refresh insights
      await this.loadInsights();
      
    } catch (error) {
      console.error('Failed to apply recommendation:', error);
      this.showError('Failed to apply recommendation');
    } finally {
      this.hideLoading();
    }
  }

  /**
   * Dismiss a recommendation
   */
  dismissRecommendation(recommendationId) {
    this.recommendations = this.recommendations.filter(rec => rec.id !== recommendationId);
    this.renderRecommendations();
  }

  /**
   * Get current requirements for AI analysis
   */
  async getCurrentRequirements() {
    try {
      // Get current data from the system
      const [subjects, faculty, classrooms, batches] = await Promise.all([
        this.apiService.getSubjects(),
        this.apiService.getFaculties(),
        this.apiService.getClassrooms(),
        this.apiService.getBatches()
      ]);

      return {
        subjects: subjects.data.subjects.map(s => s.id),
        faculty: faculty.data.faculties.map(f => f.id),
        classrooms: classrooms.data.classrooms.map(c => c.id),
        batches: batches.data.batches.map(b => b.id),
        semester: 1, // Current semester
        academicYear: '2024-25' // Current academic year
      };
    } catch (error) {
      console.error('Failed to get current requirements:', error);
      return {
        subjects: [],
        faculty: [],
        classrooms: [],
        batches: [],
        semester: 1,
        academicYear: '2024-25'
      };
    }
  }

  /**
   * Display timetable generation results
   */
  displayTimetableResults(data) {
    const modal = this.createModal('AI-Generated Timetable', `
      <div class="timetable-results">
        <div class="result-summary">
          <h4>Generation Results</h4>
          <p><strong>Fitness Score:</strong> ${data.fitness.toFixed(2)}/100</p>
          <p><strong>Algorithm:</strong> ${data.algorithm}</p>
          <p><strong>Generated:</strong> ${new Date(data.generatedAt).toLocaleString()}</p>
        </div>
        
        <div class="recommendations">
          <h4>AI Recommendations</h4>
          <ul>
            ${data.recommendations.map(rec => `<li class="${rec.type}">${rec.message}</li>`).join('')}
          </ul>
        </div>
        
        <div class="timetable-preview">
          <h4>Generated Timetable Preview</h4>
          <div class="timetable-grid">
            ${this.renderTimetableGrid(data.timetable)}
          </div>
        </div>
      </div>
    `);
    
    document.body.appendChild(modal);
  }

  /**
   * Display time slot predictions
   */
  displayTimeSlotPredictions(data) {
    const modal = this.createModal('AI Time Slot Predictions', `
      <div class="time-slot-predictions">
        <div class="predictions-header">
          <h4>Recommended Time Slots</h4>
          <p><strong>Algorithm:</strong> ${data.algorithm}</p>
        </div>
        
        <div class="predictions-list">
          ${data.recommendations.map((rec, index) => `
            <div class="prediction-item">
              <div class="prediction-rank">#${index + 1}</div>
              <div class="prediction-details">
                <div class="time-slot">${rec.day} ${rec.startTime} - ${rec.endTime}</div>
                <div class="score">Score: ${rec.score.toFixed(1)}/100</div>
              </div>
            </div>
          `).join('')}
        </div>
        
        <div class="reasoning">
          <h4>AI Reasoning</h4>
          <ul>
            ${data.reasoning.map(reason => `<li>${reason}</li>`).join('')}
          </ul>
        </div>
      </div>
    `);
    
    document.body.appendChild(modal);
  }

  /**
   * Display conflict resolutions
   */
  displayConflictResolutions(resolutions) {
    const modal = this.createModal('AI Conflict Resolutions', `
      <div class="conflict-resolutions">
        <h4>Resolved Conflicts</h4>
        <div class="resolutions-list">
          ${resolutions.map(resolution => `
            <div class="resolution-item">
              <div class="resolution-details">
                <strong>Class:</strong> ${resolution.timetableId}<br>
                <strong>Old Time:</strong> ${resolution.oldTime}<br>
                <strong>New Time:</strong> ${resolution.newTime}<br>
                <strong>Reason:</strong> ${resolution.reason}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `);
    
    document.body.appendChild(modal);
  }

  /**
   * Display optimization results
   */
  displayOptimizationResults(data) {
    const modal = this.createModal('AI Optimization Results', `
      <div class="optimization-results">
        <h4>Optimizations Applied</h4>
        <div class="optimizations-list">
          ${data.optimizations.map(opt => `
            <div class="optimization-item">
              <h5>${opt.type.replace('_', ' ').toUpperCase()}</h5>
              <p>${opt.description}</p>
              <span class="impact ${opt.impact}">${opt.impact} impact</span>
            </div>
          `).join('')}
        </div>
        
        <h4>Improvements</h4>
        <div class="improvements-list">
          ${data.improvements.map(imp => `
            <div class="improvement-item">
              <div class="metric">${imp.metric}</div>
              <div class="before-after">
                <span class="before">${imp.before}%</span>
                <span class="arrow">→</span>
                <span class="after">${imp.after}%</span>
              </div>
              <div class="improvement">+${imp.improvement}%</div>
            </div>
          `).join('')}
        </div>
      </div>
    `);
    
    document.body.appendChild(modal);
  }

  /**
   * Render timetable grid
   */
  renderTimetableGrid(timetable) {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
    const timeSlots = ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00'];
    
    let html = '<table class="timetable-grid"><thead><tr><th>Time</th>';
    days.forEach(day => {
      html += `<th>${day}</th>`;
    });
    html += '</tr></thead><tbody>';
    
    timeSlots.forEach(time => {
      html += `<tr><td class="time-slot">${time}</td>`;
      days.forEach(day => {
        const classes = timetable.filter(t => 
          t.day.toLowerCase() === day.toLowerCase() && 
          t.startTime === time
        );
        
        if (classes.length > 0) {
          const cls = classes[0];
          html += `<td class="class-slot">${cls.subject || 'Class'}<br><small>${cls.faculty || 'Faculty'}</small></td>`;
        } else {
          html += '<td class="empty-slot"></td>';
        }
      });
      html += '</tr>';
    });
    
    html += '</tbody></table>';
    return html;
  }

  /**
   * Set up real-time updates
   */
  setupRealTimeUpdates() {
    // Update insights every 5 minutes
    setInterval(() => {
      this.loadInsights();
    }, 5 * 60 * 1000);
    
    // Update recommendations every 10 minutes
    setInterval(() => {
      this.loadRecommendations();
    }, 10 * 60 * 1000);
  }

  /**
   * Show loading state
   */
  showLoading(message) {
    const loadingDiv = document.createElement('div');
    loadingDiv.id = 'ai-loading';
    loadingDiv.className = 'ai-loading-overlay';
    loadingDiv.innerHTML = `
      <div class="loading-content">
        <div class="loading-spinner"></div>
        <p>${message}</p>
      </div>
    `;
    document.body.appendChild(loadingDiv);
  }

  /**
   * Hide loading state
   */
  hideLoading() {
    const loadingDiv = document.getElementById('ai-loading');
    if (loadingDiv) {
      loadingDiv.remove();
    }
  }

  /**
   * Show success message
   */
  showSuccess(message) {
    this.showNotification(message, 'success');
  }

  /**
   * Show error message
   */
  showError(message) {
    this.showNotification(message, 'error');
  }

  /**
   * Show notification
   */
  showNotification(message, type) {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      notification.remove();
    }, 5000);
  }

  /**
   * Create modal dialog
   */
  createModal(title, content) {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-content">
        <div class="modal-header">
          <h3>${title}</h3>
          <button class="modal-close" onclick="this.closest('.modal-overlay').remove()">&times;</button>
        </div>
        <div class="modal-body">
          ${content}
        </div>
        <div class="modal-footer">
          <button class="btn btn-primary" onclick="this.closest('.modal-overlay').remove()">Close</button>
        </div>
      </div>
    `;
    
    return modal;
  }

  /**
   * Apply scheduling recommendation
   */
  async applySchedulingRecommendation(recommendation) {
    // Implementation for applying scheduling recommendations
    console.log('Applying scheduling recommendation:', recommendation);
  }

  /**
   * Apply resource recommendation
   */
  async applyResourceRecommendation(recommendation) {
    // Implementation for applying resource recommendations
    console.log('Applying resource recommendation:', recommendation);
  }

  /**
   * Apply faculty recommendation
   */
  async applyFacultyRecommendation(recommendation) {
    // Implementation for applying faculty recommendations
    console.log('Applying faculty recommendation:', recommendation);
  }
}

// Initialize AI Dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.aiDashboard = new AIDashboard();
  window.aiDashboard.init();
});

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
  module.exports = AIDashboard;
}
