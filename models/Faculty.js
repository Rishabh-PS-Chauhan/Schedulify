const mongoose = require('mongoose');

const facultySchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Faculty name is required'],
    trim: true,
    maxlength: [100, 'Faculty name cannot exceed 100 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  employeeId: {
    type: String,
    required: [true, 'Employee ID is required'],
    unique: true,
    trim: true,
    uppercase: true
  },
  department: {
    type: String,
    required: [true, 'Department is required'],
    trim: true,
    maxlength: [100, 'Department name cannot exceed 100 characters']
  },
  designation: {
    type: String,
    required: [true, 'Designation is required'],
    enum: ['professor', 'associate_professor', 'assistant_professor', 'lecturer', 'visiting_faculty'],
    default: 'lecturer'
  },
  specialization: [{
    type: String,
    trim: true,
    maxlength: [100, 'Specialization cannot exceed 100 characters']
  }],
  qualification: {
    degree: {
      type: String,
      required: [true, 'Degree is required'],
      trim: true
    },
    field: {
      type: String,
      required: [true, 'Field of study is required'],
      trim: true
    },
    university: {
      type: String,
      required: [true, 'University is required'],
      trim: true
    },
    year: {
      type: Number,
      required: [true, 'Year of completion is required'],
      min: [1950, 'Year must be 1950 or later'],
      max: [new Date().getFullYear(), 'Year cannot be in the future']
    }
  },
  contact: {
    phone: {
      type: String,
      trim: true,
      match: [/^[\+]?[1-9][\d]{0,15}$/, 'Please enter a valid phone number']
    },
    address: {
      type: String,
      trim: true,
      maxlength: [500, 'Address cannot exceed 500 characters']
    }
  },
  officeHours: {
    start: {
      type: String,
      trim: true,
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter valid time format (HH:MM)']
    },
    end: {
      type: String,
      trim: true,
      match: [/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Please enter valid time format (HH:MM)']
    },
    days: [{
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
    }]
  },
  subjects: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Subject'
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  joiningDate: {
    type: Date,
    required: [true, 'Joining date is required']
  },
  experience: {
    years: {
      type: Number,
      min: [0, 'Experience cannot be negative'],
      default: 0
    },
    previousInstitutions: [{
      name: String,
      position: String,
      duration: String
    }]
  },
  profileImage: {
    type: String,
    default: null
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
facultySchema.index({ email: 1 });
facultySchema.index({ employeeId: 1 });
facultySchema.index({ department: 1 });
facultySchema.index({ designation: 1 });
facultySchema.index({ isActive: 1 });

// Virtual for faculty status
facultySchema.virtual('status').get(function() {
  return this.isActive ? 'Active' : 'Inactive';
});

// Virtual for full name with designation
facultySchema.virtual('fullNameWithDesignation').get(function() {
  const designationMap = {
    'professor': 'Prof.',
    'associate_professor': 'Assoc. Prof.',
    'assistant_professor': 'Asst. Prof.',
    'lecturer': 'Lecturer',
    'visiting_faculty': 'Visiting Faculty'
  };
  return `${designationMap[this.designation] || ''} ${this.name}`.trim();
});

// Virtual for total experience
facultySchema.virtual('totalExperience').get(function() {
  if (this.joiningDate) {
    const now = new Date();
    const joining = new Date(this.joiningDate);
    const diffTime = Math.abs(now - joining);
    const diffYears = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 365));
    return this.experience.years + diffYears;
  }
  return this.experience.years;
});

// Virtual for full faculty info
facultySchema.virtual('fullInfo').get(function() {
  return {
    id: this._id,
    name: this.name,
    fullNameWithDesignation: this.fullNameWithDesignation,
    email: this.email,
    employeeId: this.employeeId,
    department: this.department,
    designation: this.designation,
    specialization: this.specialization,
    qualification: this.qualification,
    contact: this.contact,
    officeHours: this.officeHours,
    subjects: this.subjects,
    isActive: this.isActive,
    status: this.status,
    joiningDate: this.joiningDate,
    experience: this.experience,
    totalExperience: this.totalExperience,
    profileImage: this.profileImage,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
});

module.exports = mongoose.model('Faculty', facultySchema);
