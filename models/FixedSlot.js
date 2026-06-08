const mongoose = require('mongoose');

const fixedSlotSchema = new mongoose.Schema({
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Faculty',
    required: [true, 'Faculty is required']
  },
  day: {
    type: String,
    required: [true, 'Day is required'],
    enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
  },
  startTime: {
    type: String,
    required: [true, 'Start time is required'],
    match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter valid time format (HH:MM)']
  },
  endTime: {
    type: String,
    required: [true, 'End time is required'],
    match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter valid time format (HH:MM)']
  },
  classroom: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Classroom',
    required: [true, 'Classroom is required']
  },
  purpose: {
    type: String,
    required: [true, 'Purpose is required'],
    enum: ['office_hours', 'research', 'meeting', 'consultation', 'other'],
    default: 'office_hours'
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  isRecurring: {
    type: Boolean,
    default: true
  },
  recurringPattern: {
    type: String,
    enum: ['weekly', 'biweekly', 'monthly'],
    default: 'weekly'
  },
  startDate: {
    type: Date,
    required: [true, 'Start date is required']
  },
  endDate: {
    type: Date,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  priority: {
    type: Number,
    min: [1, 'Priority must be at least 1'],
    max: [10, 'Priority cannot exceed 10'],
    default: 5
  },
  exceptions: [{
    date: {
      type: Date,
      required: true
    },
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: [200, 'Exception reason cannot exceed 200 characters']
    },
    isCancelled: {
      type: Boolean,
      default: false
    }
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Created by is required']
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  approvedAt: {
    type: Date,
    default: null
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'active', 'inactive'],
    default: 'pending'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
fixedSlotSchema.index({ faculty: 1 });
fixedSlotSchema.index({ day: 1 });
fixedSlotSchema.index({ classroom: 1 });
fixedSlotSchema.index({ isActive: 1 });
fixedSlotSchema.index({ status: 1 });
fixedSlotSchema.index({ startDate: 1, endDate: 1 });

// Compound index for conflict detection
fixedSlotSchema.index({ 
  faculty: 1, 
  day: 1, 
  startTime: 1, 
  endTime: 1 
});

fixedSlotSchema.index({ 
  classroom: 1, 
  day: 1, 
  startTime: 1, 
  endTime: 1 
});

// Virtual for status display
fixedSlotSchema.virtual('statusDisplay').get(function() {
  const statusMap = {
    'pending': 'Pending',
    'approved': 'Approved',
    'rejected': 'Rejected',
    'active': 'Active',
    'inactive': 'Inactive'
  };
  return statusMap[this.status] || this.status;
});

// Virtual for day display
fixedSlotSchema.virtual('dayDisplay').get(function() {
  const dayMap = {
    'monday': 'Monday',
    'tuesday': 'Tuesday',
    'wednesday': 'Wednesday',
    'thursday': 'Thursday',
    'friday': 'Friday',
    'saturday': 'Saturday',
    'sunday': 'Sunday'
  };
  return dayMap[this.day] || this.day;
});

// Virtual for time slot display
fixedSlotSchema.virtual('timeSlotDisplay').get(function() {
  return `${this.startTime} - ${this.endTime}`;
});

// Virtual for purpose display
fixedSlotSchema.virtual('purposeDisplay').get(function() {
  const purposeMap = {
    'office_hours': 'Office Hours',
    'research': 'Research',
    'meeting': 'Meeting',
    'consultation': 'Consultation',
    'other': 'Other'
  };
  return purposeMap[this.purpose] || this.purpose;
});

// Virtual for duration in minutes
fixedSlotSchema.virtual('durationMinutes').get(function() {
  const start = new Date(`2000-01-01T${this.startTime}:00`);
  const end = new Date(`2000-01-01T${this.endTime}:00`);
  return Math.round((end - start) / (1000 * 60));
});

// Virtual for is current active
fixedSlotSchema.virtual('isCurrentlyActive').get(function() {
  if (!this.isActive || this.status !== 'active') return false;
  
  const now = new Date();
  if (this.startDate && now < this.startDate) return false;
  if (this.endDate && now > this.endDate) return false;
  
  return true;
});

// Virtual for full fixed slot info
fixedSlotSchema.virtual('fullInfo').get(function() {
  return {
    id: this._id,
    faculty: this.faculty,
    day: this.day,
    dayDisplay: this.dayDisplay,
    startTime: this.startTime,
    endTime: this.endTime,
    timeSlotDisplay: this.timeSlotDisplay,
    durationMinutes: this.durationMinutes,
    classroom: this.classroom,
    purpose: this.purpose,
    purposeDisplay: this.purposeDisplay,
    description: this.description,
    isRecurring: this.isRecurring,
    recurringPattern: this.recurringPattern,
    startDate: this.startDate,
    endDate: this.endDate,
    isActive: this.isActive,
    isCurrentlyActive: this.isCurrentlyActive,
    priority: this.priority,
    exceptions: this.exceptions,
    createdBy: this.createdBy,
    approvedBy: this.approvedBy,
    approvedAt: this.approvedAt,
    status: this.status,
    statusDisplay: this.statusDisplay,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
});

module.exports = mongoose.model('FixedSlot', fixedSlotSchema);
