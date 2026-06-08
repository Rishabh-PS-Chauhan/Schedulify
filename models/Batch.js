const mongoose = require('mongoose');

const batchSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Batch name is required'],
    unique: true,
    trim: true,
    maxlength: [50, 'Batch name cannot exceed 50 characters']
  },
  year: {
    type: Number,
    required: [true, 'Year is required'],
    min: [2020, 'Year must be 2020 or later'],
    max: [2030, 'Year cannot exceed 2030']
  },
  department: {
    type: String,
    required: [true, 'Department is required'],
    trim: true,
    maxlength: [100, 'Department name cannot exceed 100 characters']
  },
  studentCount: {
    type: Number,
    default: 0,
    min: [0, 'Student count cannot be negative']
  },
  maxCapacity: {
    type: Number,
    required: [true, 'Maximum capacity is required'],
    min: [1, 'Maximum capacity must be at least 1'],
    max: [200, 'Maximum capacity cannot exceed 200']
  },
  classRepresentative: {
    name: {
      type: String,
      trim: true,
      maxlength: [100, 'Class representative name cannot exceed 100 characters']
    },
    studentId: {
      type: String,
      trim: true
    },
    contact: {
      type: String,
      trim: true
    }
  },
  academicYear: {
    start: {
      type: Date,
      required: [true, 'Academic year start date is required']
    },
    end: {
      type: Date,
      required: [true, 'Academic year end date is required']
    }
  },
  isActive: {
    type: Boolean,
    default: true
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
batchSchema.index({ name: 1 });
batchSchema.index({ year: 1 });
batchSchema.index({ department: 1 });
batchSchema.index({ isActive: 1 });

// Virtual for batch status
batchSchema.virtual('status').get(function() {
  return this.isActive ? 'Active' : 'Inactive';
});

// Virtual for capacity utilization
batchSchema.virtual('capacityUtilization').get(function() {
  return Math.round((this.studentCount / this.maxCapacity) * 100);
});

// Virtual for academic year duration
batchSchema.virtual('academicYearDuration').get(function() {
  if (this.academicYear.start && this.academicYear.end) {
    const diffTime = Math.abs(this.academicYear.end - this.academicYear.start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }
  return null;
});

// Virtual for full batch info
batchSchema.virtual('fullInfo').get(function() {
  return {
    id: this._id,
    name: this.name,
    year: this.year,
    department: this.department,
    studentCount: this.studentCount,
    maxCapacity: this.maxCapacity,
    capacityUtilization: this.capacityUtilization,
    classRepresentative: this.classRepresentative,
    academicYear: this.academicYear,
    academicYearDuration: this.academicYearDuration,
    isActive: this.isActive,
    status: this.status,
    description: this.description,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
});

module.exports = mongoose.model('Batch', batchSchema);
