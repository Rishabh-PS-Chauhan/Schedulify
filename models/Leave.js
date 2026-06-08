const mongoose = require('mongoose');

const leaveSchema = new mongoose.Schema({
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Faculty',
    required: [true, 'Faculty is required']
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false // Optional for student leaves
  },
  leaveType: {
    type: String,
    required: [true, 'Leave type is required'],
    enum: ['sick', 'personal', 'vacation', 'emergency', 'maternity', 'paternity', 'study', 'conference'],
    default: 'personal'
  },
  startDate: {
    type: Date,
    required: [true, 'Start date is required']
  },
  endDate: {
    type: Date,
    required: [true, 'End date is required']
  },
  reason: {
    type: String,
    required: [true, 'Reason is required'],
    trim: true,
    maxlength: [1000, 'Reason cannot exceed 1000 characters']
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected', 'cancelled'],
    default: 'pending'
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
  totalDays: {
    type: Number,
    min: [0, 'Total days cannot be negative'],
    default: 0
  },
  isEmergency: {
    type: Boolean,
    default: false
  },
  attachments: [{
    filename: String,
    originalName: String,
    path: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  comments: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    comment: {
      type: String,
      required: true,
      trim: true,
      maxlength: [500, 'Comment cannot exceed 500 characters']
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  substituteFaculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Faculty',
    default: null
  },
  isHalfDay: {
    type: Boolean,
    default: false
  },
  halfDayType: {
    type: String,
    enum: ['first_half', 'second_half'],
    default: null
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
leaveSchema.index({ faculty: 1 });
leaveSchema.index({ student: 1 });
leaveSchema.index({ status: 1 });
leaveSchema.index({ startDate: 1, endDate: 1 });
leaveSchema.index({ leaveType: 1 });
leaveSchema.index({ createdAt: -1 });

// Calculate total days before saving
leaveSchema.pre('save', function(next) {
  if (this.startDate && this.endDate) {
    const diffTime = Math.abs(this.endDate - this.startDate);
    this.totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // +1 to include both start and end dates
    
    // If it's half day, reduce by 0.5
    if (this.isHalfDay) {
      this.totalDays -= 0.5;
    }
  }
  next();
});

// Virtual for leave status display
leaveSchema.virtual('statusDisplay').get(function() {
  const statusMap = {
    'pending': 'Pending',
    'approved': 'Approved',
    'rejected': 'Rejected',
    'cancelled': 'Cancelled'
  };
  return statusMap[this.status] || this.status;
});

// Virtual for leave type display
leaveSchema.virtual('leaveTypeDisplay').get(function() {
  const typeMap = {
    'sick': 'Sick Leave',
    'personal': 'Personal Leave',
    'vacation': 'Vacation',
    'emergency': 'Emergency Leave',
    'maternity': 'Maternity Leave',
    'paternity': 'Paternity Leave',
    'study': 'Study Leave',
    'conference': 'Conference Leave'
  };
  return typeMap[this.leaveType] || this.leaveType;
});

// Virtual for duration display
leaveSchema.virtual('durationDisplay').get(function() {
  if (this.isHalfDay) {
    return `${this.totalDays} day(s) (${this.halfDayType === 'first_half' ? 'First Half' : 'Second Half'})`;
  }
  return `${this.totalDays} day(s)`;
});

// Virtual for full leave info
leaveSchema.virtual('fullInfo').get(function() {
  return {
    id: this._id,
    faculty: this.faculty,
    student: this.student,
    leaveType: this.leaveType,
    leaveTypeDisplay: this.leaveTypeDisplay,
    startDate: this.startDate,
    endDate: this.endDate,
    reason: this.reason,
    status: this.status,
    statusDisplay: this.statusDisplay,
    approvedBy: this.approvedBy,
    approvedAt: this.approvedAt,
    rejectionReason: this.rejectionReason,
    totalDays: this.totalDays,
    durationDisplay: this.durationDisplay,
    isEmergency: this.isEmergency,
    attachments: this.attachments,
    comments: this.comments,
    substituteFaculty: this.substituteFaculty,
    isHalfDay: this.isHalfDay,
    halfDayType: this.halfDayType,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
});

module.exports = mongoose.model('Leave', leaveSchema);
