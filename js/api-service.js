// API Service for Timetable Scheduler Frontend
class ApiService {
  constructor() {
    this.baseURL =
      (window.APP_CONFIG && window.APP_CONFIG.apiBaseUrl) ||
      'http://localhost:3000/api';
    this.token = localStorage.getItem('authToken');
  }

  // Set authentication token
  setToken(token) {
    this.token = token;
    if (token) {
      localStorage.setItem('authToken', token);
    } else {
      localStorage.removeItem('authToken');
    }
  }

  // Get headers with authentication
  getHeaders() {
    const headers = {
      'Content-Type': 'application/json',
    };
    
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    
    return headers;
  }

  // Make API request
  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const config = {
      headers: this.getHeaders(),
      ...options
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `HTTP error! status: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Authentication methods
  async login(email, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    
    if (data.data.token) {
      this.setToken(data.data.token);
    }
    
    return data;
  }

  async register(userData) {
    const data = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
    
    if (data.data.token) {
      this.setToken(data.data.token);
    }
    
    return data;
  }

  async logout() {
    try {
      await this.request('/auth/logout', { method: 'POST' });
    } finally {
      this.setToken(null);
    }
  }

  async getCurrentUser() {
    return await this.request('/auth/me');
  }

  // Classroom methods
  async getClassrooms(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/classrooms${queryString ? `?${queryString}` : ''}`);
  }

  async getClassroom(id) {
    return await this.request(`/classrooms/${id}`);
  }

  async createClassroom(classroomData) {
    return await this.request('/classrooms', {
      method: 'POST',
      body: JSON.stringify(classroomData)
    });
  }

  async updateClassroom(id, classroomData) {
    return await this.request(`/classrooms/${id}`, {
      method: 'PUT',
      body: JSON.stringify(classroomData)
    });
  }

  async deleteClassroom(id) {
    return await this.request(`/classrooms/${id}`, {
      method: 'DELETE'
    });
  }

  async getAvailableClassrooms(day, startTime, endTime) {
    return await this.request(`/classrooms/available/${day}/${startTime}/${endTime}`);
  }

  // Batch methods
  async getBatches(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/batches${queryString ? `?${queryString}` : ''}`);
  }

  async getBatch(id) {
    return await this.request(`/batches/${id}`);
  }

  async createBatch(batchData) {
    return await this.request('/batches', {
      method: 'POST',
      body: JSON.stringify(batchData)
    });
  }

  async updateBatch(id, batchData) {
    return await this.request(`/batches/${id}`, {
      method: 'PUT',
      body: JSON.stringify(batchData)
    });
  }

  async deleteBatch(id) {
    return await this.request(`/batches/${id}`, {
      method: 'DELETE'
    });
  }

  async getBatchStudents(id) {
    return await this.request(`/batches/${id}/students`);
  }

  async addStudentToBatch(batchId, studentId) {
    return await this.request(`/batches/${batchId}/students`, {
      method: 'POST',
      body: JSON.stringify({ studentId })
    });
  }

  // Subject methods
  async getSubjects(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/subjects${queryString ? `?${queryString}` : ''}`);
  }

  async getSubject(id) {
    return await this.request(`/subjects/${id}`);
  }

  async createSubject(subjectData) {
    return await this.request('/subjects', {
      method: 'POST',
      body: JSON.stringify(subjectData)
    });
  }

  async updateSubject(id, subjectData) {
    return await this.request(`/subjects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(subjectData)
    });
  }

  async deleteSubject(id) {
    return await this.request(`/subjects/${id}`, {
      method: 'DELETE'
    });
  }

  // Faculty methods
  async getFaculties(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/faculties${queryString ? `?${queryString}` : ''}`);
  }

  async getFaculty(id) {
    return await this.request(`/faculties/${id}`);
  }

  async createFaculty(facultyData) {
    return await this.request('/faculties', {
      method: 'POST',
      body: JSON.stringify(facultyData)
    });
  }

  async updateFaculty(id, facultyData) {
    return await this.request(`/faculties/${id}`, {
      method: 'PUT',
      body: JSON.stringify(facultyData)
    });
  }

  async deleteFaculty(id) {
    return await this.request(`/faculties/${id}`, {
      method: 'DELETE'
    });
  }

  // Leave methods
  async getLeaves(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/leaves${queryString ? `?${queryString}` : ''}`);
  }

  async getLeave(id) {
    return await this.request(`/leaves/${id}`);
  }

  async createLeave(leaveData) {
    return await this.request('/leaves', {
      method: 'POST',
      body: JSON.stringify(leaveData)
    });
  }

  async updateLeave(id, leaveData) {
    return await this.request(`/leaves/${id}`, {
      method: 'PUT',
      body: JSON.stringify(leaveData)
    });
  }

  async deleteLeave(id) {
    return await this.request(`/leaves/${id}`, {
      method: 'DELETE'
    });
  }

  async approveLeave(id) {
    return await this.request(`/leaves/${id}/approve`, {
      method: 'POST'
    });
  }

  async rejectLeave(id, reason) {
    return await this.request(`/leaves/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  }

  // Timetable methods
  async getTimetables(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/timetables${queryString ? `?${queryString}` : ''}`);
  }

  async getTimetable(id) {
    return await this.request(`/timetables/${id}`);
  }

  async createTimetable(timetableData) {
    return await this.request('/timetables', {
      method: 'POST',
      body: JSON.stringify(timetableData)
    });
  }

  async updateTimetable(id, timetableData) {
    return await this.request(`/timetables/${id}`, {
      method: 'PUT',
      body: JSON.stringify(timetableData)
    });
  }

  async deleteTimetable(id) {
    return await this.request(`/timetables/${id}`, {
      method: 'DELETE'
    });
  }

  async approveTimetable(id) {
    return await this.request(`/timetables/${id}/approve`, {
      method: 'POST'
    });
  }

  async rejectTimetable(id, reason) {
    return await this.request(`/timetables/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  }

  // Fixed Slots methods
  async getFixedSlots(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/fixed-slots${queryString ? `?${queryString}` : ''}`);
  }

  async getFixedSlot(id) {
    return await this.request(`/fixed-slots/${id}`);
  }

  async createFixedSlot(fixedSlotData) {
    return await this.request('/fixed-slots', {
      method: 'POST',
      body: JSON.stringify(fixedSlotData)
    });
  }

  async updateFixedSlot(id, fixedSlotData) {
    return await this.request(`/fixed-slots/${id}`, {
      method: 'PUT',
      body: JSON.stringify(fixedSlotData)
    });
  }

  async deleteFixedSlot(id) {
    return await this.request(`/fixed-slots/${id}`, {
      method: 'DELETE'
    });
  }

  // Reports methods
  async getReports(params = {}) {
    const queryString = new URLSearchParams(params).toString();
    return await this.request(`/reports${queryString ? `?${queryString}` : ''}`);
  }

  async generateReport(reportData) {
    return await this.request('/reports/generate', {
      method: 'POST',
      body: JSON.stringify(reportData)
    });
  }

  async exportReport(reportId, format = 'csv') {
    return await this.request(`/reports/${reportId}/export?format=${format}`);
  }
}

// Create global API service instance
window.apiService = new ApiService();

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ApiService;
}
