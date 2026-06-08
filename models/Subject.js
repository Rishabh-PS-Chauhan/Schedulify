const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Subject name is required'],
    trim: true,
    maxlength: [100, 'Subject name cannot exceed 100 characters']
  },
  code: {
    type: String,
    required: [true, 'Subject code is required'],
    unique: true,
    trim: true,
    uppercase: true,
    maxlength: [20, 'Subject code cannot exceed 20 characters']
  },
  department: {
    type: String,
    required: [true, 'Department is required'],
    trim: true,
    maxlength: [100, 'Department name cannot exceed 100 characters']
  },
  credits: {
    type: Number,
    required: [true, 'Credits are required'],
    min: [1, 'Credits must be at least 1'],
    max: [6, 'Credits cannot exceed 6']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  prerequisites: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject'
  }],
  faculty: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Faculty',
    required: [true, 'Faculty assignment is required']
  },
  semester: {
    type: Number,
    required: [true, 'Semester is required'],
    min: [1, 'Semester must be at least 1'],
    max: [8, 'Semester cannot exceed 8']
  },
  isElective: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  learningOutcomes: [{
    type: String,
    trim: true,
    maxlength: [200, 'Learning outcome cannot exceed 200 characters']
  }],
  assessmentCriteria: {
    assignments: {
      type: Number,
      min: [0, 'Assignment percentage cannot be negative'],
      max: [100, 'Assignment percentage cannot exceed 100'],
      default: 30
    },
    midterm: {
      type: Number,
      min: [0, 'Midterm percentage cannot be negative'],
      max: [100, 'Midterm percentage cannot exceed 100'],
      default: 30
    },
    final: {
      type: Number,
      min: [0, 'Final percentage cannot be negative'],
      max: [100, 'Final percentage cannot exceed 100'],
      default: 40
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
subjectSchema.index({ code: 1 });
subjectSchema.index({ department: 1 });
subjectSchema.index({ faculty: 1 });
subjectSchema.index({ semester: 1 });
subjectSchema.index({ isActive: 1 });

// Virtual for subject status
subjectSchema.virtual('status').get(function() {
  return this.isActive ? 'Active' : 'Inactive';
});

// Virtual for total assessment percentage
subjectSchema.virtual('totalAssessmentPercentage').get(function() {
  return this.assessmentCriteria.assignments + 
         this.assessmentCriteria.midterm + 
         this.assessmentCriteria.final;
});

// Virtual for full subject info
subjectSchema.virtual('fullInfo').get(function() {
  return {
    id: this._id,
    name: this.name,
    code: this.code,
    department: this.department,
    credits: this.credits,
    description: this.description,
    prerequisites: this.prerequisites,
    faculty: this.faculty,
    semester: this.semester,
    isElective: this.isElective,
    isActive: this.isActive,
    status: this.status,
    learningOutcomes: this.learningOutcomes,
    assessmentCriteria: this.assessmentCriteria,
    totalAssessmentPercentage: this.totalAssessmentPercentage,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
});

module.exports = mongoose.model('Subject', subjectSchema);
