const mongoose = require('mongoose');

const classroomSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Classroom name is required'],
    unique: true,
    trim: true,
    maxlength: [50, 'Classroom name cannot exceed 50 characters']
  },
  capacity: {
    type: Number,
    required: [true, 'Capacity is required'],
    min: [1, 'Capacity must be at least 1'],
    max: [1000, 'Capacity cannot exceed 1000']
  },
  type: {
    type: String,
    required: [true, 'Classroom type is required'],
    enum: ['lecture', 'lab', 'seminar', 'conference', 'auditorium'],
    default: 'lecture'
  },
  floor: {
    type: Number,
    min: [0, 'Floor cannot be negative'],
    max: [50, 'Floor cannot exceed 50']
  },
  building: {
    type: String,
    trim: true,
    maxlength: [100, 'Building name cannot exceed 100 characters']
  },
  equipment: [{
    type: String,
    trim: true
  }],
  isAvailable: {
    type: Boolean,
    default: true
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  maintenanceNotes: {
    type: String,
    trim: true,
    maxlength: [1000, 'Maintenance notes cannot exceed 1000 characters']
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
classroomSchema.index({ name: 1 });
classroomSchema.index({ type: 1 });
classroomSchema.index({ isAvailable: 1 });
classroomSchema.index({ building: 1, floor: 1 });

// Virtual for classroom status
classroomSchema.virtual('status').get(function() {
  return this.isAvailable ? 'Available' : 'In Use';
});

// Virtual for full classroom info
classroomSchema.virtual('fullInfo').get(function() {
  return {
    id: this._id,
    name: this.name,
    capacity: this.capacity,
    type: this.type,
    floor: this.floor,
    building: this.building,
    equipment: this.equipment,
    isAvailable: this.isAvailable,
    status: this.status,
    description: this.description,
    maintenanceNotes: this.maintenanceNotes,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt
  };
});

module.exports = mongoose.model('Classroom', classroomSchema);
