const mongoose = require('mongoose');

const timetableSchema = new mongoose.Schema({
  batch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Batch',
    required: [true, 'Batch is required']
  },
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject',
    required: [true, 'Subject is required']
  },
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Faculty',
    required: [true, 'Faculty is required']
  },
  classroom: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Classroom',
    required: [true, 'Classroom is required']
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
  classesPerWeek: {
    type: Number,
    required: [true, 'Classes per week is required'],
    min: [1, 'Classes per week must be at least 1'],
    max: [7, 'Classes per week cannot exceed 7']
  },
  semester: {
    type: Number,
    required: [true, 'Semester is required'],
    min: [1, 'Semester must be at least 1'],
    max: [8, 'Semester cannot exceed 8']
  },
  academicYear: {
    type: String,
    required: [true, 'Academic year is required'],
    trim: true
  },
  status: {
    type: String,
    enum: ['draft', 'pending', 'approved', 'rejected', 'active', 'completed', 'cancelled'],
    default: 'draft'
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
  rejectionReason: {
    type: String,
    trim: true,
    maxlength: [500, 'Rejection reason cannot exceed 500 characters']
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
  endDate: {
    type: Date,
    default: null
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [1000, 'Notes cannot exceed 1000 characters']
  },
  isFixedSlot: {
    type: Boolean,
    default: false
  },
  fixedSlotId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FixedSlot',
    default: null
  },
  conflicts: [{
    timetableId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Timetable'
    },
    conflictType: {
      type: String,
      enum: ['faculty', 'classroom', 'batch']
    },
    description: String
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
timetableSchema.index({ batch: 1 });
timetableSchema.index({ subject: 1 });
timetableSchema.index({ faculty: 1 });
timetableSchema.index({ classroom: 1 });
timetableSchema.index({ day: 1 });
timetableSchema.index({ startTime: 1, endTime: 1 });
timetableSchema.index({ status: 1 });
timetableSchema.index({ academicYear: 1, semester: 1 });
timetableSchema.index({ isFixedSlot: 1 });

// Compound index for conflict detection
timetableSchema.index({ 
  faculty: 1, 
  day: 1, 
  startTime: 1, 
  endTime: 1 
});

timetableSchema.index({ 
  classroom: 1, 
  day: 1, 
  startTime: 1, 
  endTime: 1 
});

timetableSchema.index({ 
  batch: 1, 
  day: 1, 
  startTime: 1, 
  endTime: 1 
});

// Virtual for status display
timetableSchema.virtual('statusDisplay').get(function() {
  const statusMap = {
    'draft': 'Draft',
    'pending': 'Pending Approval',
    'approved': 'Approved',
    'rejected': 'Rejected',
    'active': 'Active',
    'completed': 'Completed',
    'cancelled': 'Cancelled'
  };
  return statusMap[this.status] || this.status;
});

// Virtual for day display
timetableSchema.virtual('dayDisplay').get(function() {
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
timetableSchema.virtual('timeSlotDisplay').get(function() {
  return `${this.startTime} - ${this.endTime}`;
});

// Virtual for duration in minutes
timetableSchema.virtual('durationMinutes').get(function() {
  const start = new Date(`2000-01-01T${this.startTime}:00`);
  const end = new Date(`2000-01-01T${this.endTime}:00`);
  return Math.round((end - start) / (1000 * 60));
});

// Virtual for full timetable info
timetableSchema.virtual('fullInfo').get(function() {
  return {
    id: this._id,
    batch: this.batch,
    subject: this.subject,
    faculty: this.faculty,
    classroom: this.classroom,
    day: this.day,
    dayDisplay: this.dayDisplay,
    startTime: this.startTime,
    endTime: this.endTime,
    timeSlotDisplay: this.timeSlotDisplay,
    durationMinutes: this.durationMinutes,
    classesPerWeek: this.classesPerWeek,
    semester: this.semester,
    academicYear: this.academicYear,
    status: this.status,
    statusDisplay: this.statusDisplay,
    approvedBy: this.approvedBy,
    approvedAt: this.approvedAt,
    rejectionReason: this.rejectionReason,
    isRecurring: this.isRecurring,
    recurringPattern: this.recurringPattern,
    endDate: this.endDate,
    notes: this.notes,
    isFixedSlot: this.isFixedSlot,
    fixedSlotId: this.fixedSlotId,
    conflicts: this.conflicts,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
});

module.exports = mongoose.model('Timetable', timetableSchema);
