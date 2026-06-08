/**
 * AI Core Engine for Timetable Scheduler
 * Implements intelligent algorithms for timetable management, conflict resolution,
 * optimization, and predictive scheduling
 */

const Timetable = require('../models/Timetable');
const Faculty = require('../models/Faculty');
const Classroom = require('../models/Classroom');
const Batch = require('../models/Batch');
const Subject = require('../models/Subject');
const Leave = require('../models/Leave');
const FixedSlot = require('../models/FixedSlot');

class AICoreEngine {
  constructor() {
    this.weights = {
      facultyPreference: 0.3,
      classroomEfficiency: 0.25,
      studentConvenience: 0.2,
      resourceUtilization: 0.15,
      conflictAvoidance: 0.1
    };
    
    this.constraints = {
      maxFacultyLoad: 40, // hours per week
      minBreakTime: 15, // minutes between classes
      maxDailyClasses: 6,
      preferredTimeSlots: [
        { start: '09:00', end: '10:30' },
        { start: '10:45', end: '12:15' },
        { start: '14:00', end: '15:30' },
        { start: '15:45', end: '17:15' }
      ]
    };
  }

  /**
   * Main AI scheduling algorithm
   * Uses genetic algorithm approach for optimal timetable generation
   */
  async generateOptimalTimetable(requirements) {
    console.log('🧠 AI Core: Generating optimal timetable...');
    
    try {
      // 1. Analyze requirements and constraints
      const analysis = await this.analyzeRequirements(requirements);
      
      // 2. Generate initial population of timetables
      const population = await this.generateInitialPopulation(analysis);
      
      // 3. Evolve the population using genetic algorithm
      const evolvedPopulation = await this.evolvePopulation(population, 50);
      
      // 4. Select the best solution
      const bestSolution = this.selectBestSolution(evolvedPopulation);
      
      // 5. Apply final optimizations
      const optimizedSolution = await this.applyOptimizations(bestSolution);
      
      console.log('✅ AI Core: Optimal timetable generated');
      return {
        success: true,
        timetable: optimizedSolution,
        fitness: this.calculateFitness(optimizedSolution),
        recommendations: await this.generateRecommendations(optimizedSolution)
      };
      
    } catch (error) {
      console.error('❌ AI Core Error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Analyze requirements and extract constraints
   */
  async analyzeRequirements(requirements) {
    const analysis = {
      subjects: [],
      faculty: [],
      classrooms: [],
      batches: [],
      constraints: [],
      preferences: {}
    };

    // Analyze subjects and their requirements
    for (const subjectId of requirements.subjects || []) {
      const subject = await Subject.findById(subjectId)
        .populate('faculty', 'name email employeeId department officeHours');
      if (subject) {
        analysis.subjects.push({
          id: subject._id,
          name: subject.name,
          credits: subject.credits,
          faculty: subject.faculty,
          duration: this.calculateSubjectDuration(subject),
          priority: this.calculateSubjectPriority(subject)
        });
      }
    }

    // Analyze faculty availability and preferences
    for (const facultyId of requirements.faculty || []) {
      const faculty = await Faculty.findById(facultyId);
      if (faculty) {
        analysis.faculty.push({
          id: faculty._id,
          name: faculty.name,
          department: faculty.department,
          officeHours: faculty.officeHours,
          currentLoad: await this.calculateFacultyLoad(facultyId),
          preferences: await this.analyzeFacultyPreferences(facultyId)
        });
      }
    }

    // Analyze classroom availability and suitability
    for (const classroomId of requirements.classrooms || []) {
      const classroom = await Classroom.findById(classroomId);
      if (classroom) {
        analysis.classrooms.push({
          id: classroom._id,
          name: classroom.name,
          capacity: classroom.capacity,
          type: classroom.type,
          equipment: classroom.equipment,
          utilization: await this.calculateClassroomUtilization(classroomId)
        });
      }
    }

    return analysis;
  }

  /**
   * Generate initial population of timetable solutions
   */
  async generateInitialPopulation(analysis) {
    const population = [];
    const populationSize = 20;

    for (let i = 0; i < populationSize; i++) {
      const timetable = await this.generateRandomTimetable(analysis);
      population.push({
        solution: timetable,
        fitness: this.calculateFitness(timetable)
      });
    }

    return population.sort((a, b) => b.fitness - a.fitness);
  }

  /**
   * Generate a random timetable solution
   */
  async generateRandomTimetable(analysis) {
    const timetable = [];
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    const timeSlots = this.constraints.preferredTimeSlots;

    for (const subject of analysis.subjects) {
      const day = days[Math.floor(Math.random() * days.length)];
      const timeSlot = timeSlots[Math.floor(Math.random() * timeSlots.length)];
      const classroom = analysis.classrooms[Math.floor(Math.random() * analysis.classrooms.length)];

      timetable.push({
        subject: subject.id,
        faculty: subject.faculty._id,
        classroom: classroom.id,
        day: day,
        startTime: timeSlot.start,
        endTime: timeSlot.end,
        classesPerWeek: Math.ceil(subject.credits / 2),
        priority: subject.priority
      });
    }

    return timetable;
  }

  /**
   * Evolve population using genetic algorithm
   */
  async evolvePopulation(population, generations) {
    let currentPopulation = [...population];

    for (let gen = 0; gen < generations; gen++) {
      const newPopulation = [];

      // Keep top 20% of solutions (elitism)
      const eliteCount = Math.floor(population.length * 0.2);
      newPopulation.push(...currentPopulation.slice(0, eliteCount));

      // Generate offspring through crossover and mutation
      while (newPopulation.length < population.length) {
        const parent1 = this.tournamentSelection(currentPopulation);
        const parent2 = this.tournamentSelection(currentPopulation);
        
        const offspring = await this.crossover(parent1.solution, parent2.solution);
        const mutatedOffspring = await this.mutate(offspring);
        
        newPopulation.push({
          solution: mutatedOffspring,
          fitness: this.calculateFitness(mutatedOffspring)
        });
      }

      currentPopulation = newPopulation.sort((a, b) => b.fitness - a.fitness);
      
      if (gen % 10 === 0) {
        console.log(`🧬 Generation ${gen}: Best fitness = ${currentPopulation[0].fitness.toFixed(3)}`);
      }
    }

    return currentPopulation;
  }

  /**
   * Tournament selection for genetic algorithm
   */
  tournamentSelection(population, tournamentSize = 3) {
    const tournament = [];
    
    for (let i = 0; i < tournamentSize; i++) {
      const randomIndex = Math.floor(Math.random() * population.length);
      tournament.push(population[randomIndex]);
    }
    
    return tournament.reduce((best, current) => 
      current.fitness > best.fitness ? current : best
    );
  }

  /**
   * Crossover operation for genetic algorithm
   */
  async crossover(parent1, parent2) {
    const offspring = [];
    const crossoverPoint = Math.floor(parent1.length / 2);
    
    // Take first half from parent1, second half from parent2
    offspring.push(...parent1.slice(0, crossoverPoint));
    offspring.push(...parent2.slice(crossoverPoint));
    
    return offspring;
  }

  /**
   * Mutation operation for genetic algorithm
   */
  async mutate(solution) {
    const mutationRate = 0.1;
    const mutated = [...solution];
    
    for (let i = 0; i < mutated.length; i++) {
      if (Math.random() < mutationRate) {
        // Mutate time slot
        const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
        const timeSlots = this.constraints.preferredTimeSlots;
        
        mutated[i].day = days[Math.floor(Math.random() * days.length)];
        const timeSlot = timeSlots[Math.floor(Math.random() * timeSlots.length)];
        mutated[i].startTime = timeSlot.start;
        mutated[i].endTime = timeSlot.end;
      }
    }
    
    return mutated;
  }

  /**
   * Calculate fitness score for a timetable solution
   */
  calculateFitness(solution) {
    let fitness = 0;
    
    // Check for conflicts (penalty)
    const conflicts = this.detectConflicts(solution);
    fitness -= conflicts.length * 10;
    
    // Check faculty load balance
    const facultyLoad = this.calculateFacultyLoadDistribution(solution);
    fitness += this.calculateLoadBalanceScore(facultyLoad);
    
    // Check classroom utilization
    const classroomUtil = this.calculateClassroomUtilizationDistribution(solution);
    fitness += this.calculateUtilizationScore(classroomUtil);
    
    // Check time slot preferences
    const timeSlotScore = this.calculateTimeSlotScore(solution);
    fitness += timeSlotScore;
    
    // Check student convenience (minimize gaps)
    const convenienceScore = this.calculateStudentConvenienceScore(solution);
    fitness += convenienceScore;
    
    return Math.max(0, fitness);
  }

  /**
   * Detect conflicts in timetable solution
   */
  detectConflicts(solution) {
    const conflicts = [];
    
    for (let i = 0; i < solution.length; i++) {
      for (let j = i + 1; j < solution.length; j++) {
        const slot1 = solution[i];
        const slot2 = solution[j];
        
        // Check for faculty conflicts
        if (slot1.faculty === slot2.faculty && 
            slot1.day === slot2.day && 
            this.timeOverlaps(slot1, slot2)) {
          conflicts.push({
            type: 'faculty',
            slots: [i, j],
            faculty: slot1.faculty
          });
        }
        
        // Check for classroom conflicts
        if (slot1.classroom === slot2.classroom && 
            slot1.day === slot2.day && 
            this.timeOverlaps(slot1, slot2)) {
          conflicts.push({
            type: 'classroom',
            slots: [i, j],
            classroom: slot1.classroom
          });
        }
      }
    }
    
    return conflicts;
  }

  /**
   * Check if two time slots overlap
   */
  timeOverlaps(slot1, slot2) {
    const start1 = this.timeToMinutes(slot1.startTime);
    const end1 = this.timeToMinutes(slot1.endTime);
    const start2 = this.timeToMinutes(slot2.startTime);
    const end2 = this.timeToMinutes(slot2.endTime);
    
    return !(end1 <= start2 || end2 <= start1);
  }

  /**
   * Convert time string to minutes
   */
  timeToMinutes(timeString) {
    const [hours, minutes] = timeString.split(':').map(Number);
    return hours * 60 + minutes;
  }

  /**
   * Calculate faculty load distribution
   */
  calculateFacultyLoadDistribution(solution) {
    const facultyLoad = {};
    
    solution.forEach(slot => {
      if (!facultyLoad[slot.faculty]) {
        facultyLoad[slot.faculty] = 0;
      }
      facultyLoad[slot.faculty] += this.calculateSlotDuration(slot);
    });
    
    return facultyLoad;
  }

  /**
   * Calculate load balance score
   */
  calculateLoadBalanceScore(facultyLoad) {
    const loads = Object.values(facultyLoad);
    if (loads.length === 0) return 0;
    
    const avgLoad = loads.reduce((sum, load) => sum + load, 0) / loads.length;
    const variance = loads.reduce((sum, load) => sum + Math.pow(load - avgLoad, 2), 0) / loads.length;
    
    // Lower variance = better balance
    return Math.max(0, 100 - variance);
  }

  /**
   * Calculate classroom utilization distribution
   */
  calculateClassroomUtilizationDistribution(solution) {
    const classroomUtil = {};
    
    solution.forEach(slot => {
      if (!classroomUtil[slot.classroom]) {
        classroomUtil[slot.classroom] = 0;
      }
      classroomUtil[slot.classroom] += this.calculateSlotDuration(slot);
    });
    
    return classroomUtil;
  }

  /**
   * Calculate utilization score
   */
  calculateUtilizationScore(classroomUtil) {
    const utilizations = Object.values(classroomUtil);
    if (utilizations.length === 0) return 0;
    
    const avgUtil = utilizations.reduce((sum, util) => sum + util, 0) / utilizations.length;
    
    // Optimal utilization is around 70-80%
    const optimalUtil = 75;
    const score = 100 - Math.abs(avgUtil - optimalUtil);
    
    return Math.max(0, score);
  }

  /**
   * Calculate time slot preference score
   */
  calculateTimeSlotScore(solution) {
    let score = 0;
    
    solution.forEach(slot => {
      const slotTime = `${slot.startTime}-${slot.endTime}`;
      const isPreferred = this.constraints.preferredTimeSlots.some(
        preferred => preferred.start === slot.startTime && preferred.end === slot.endTime
      );
      
      if (isPreferred) {
        score += 10;
      } else {
        score += 5; // Still give some points for non-preferred slots
      }
    });
    
    return score;
  }

  /**
   * Calculate student convenience score
   */
  calculateStudentConvenienceScore(solution) {
    // Group by batch and day
    const batchSchedule = {};
    
    solution.forEach(slot => {
      if (!batchSchedule[slot.batch]) {
        batchSchedule[slot.batch] = {};
      }
      if (!batchSchedule[slot.batch][slot.day]) {
        batchSchedule[slot.batch][slot.day] = [];
      }
      batchSchedule[slot.batch][slot.day].push(slot);
    });
    
    let convenienceScore = 0;
    
    Object.values(batchSchedule).forEach(daySchedule => {
      Object.values(daySchedule).forEach(daySlots => {
        // Sort by start time
        daySlots.sort((a, b) => this.timeToMinutes(a.startTime) - this.timeToMinutes(b.startTime));
        
        // Calculate gaps between consecutive classes
        for (let i = 0; i < daySlots.length - 1; i++) {
          const gap = this.timeToMinutes(daySlots[i + 1].startTime) - this.timeToMinutes(daySlots[i].endTime);
          
          // Optimal gap is 15-30 minutes
          if (gap >= 15 && gap <= 30) {
            convenienceScore += 10;
          } else if (gap < 15) {
            convenienceScore -= 5; // Penalty for too short gaps
          } else {
            convenienceScore += 5; // Some points for longer gaps
          }
        }
      });
    });
    
    return convenienceScore;
  }

  /**
   * Calculate duration of a time slot
   */
  calculateSlotDuration(slot) {
    const start = this.timeToMinutes(slot.startTime);
    const end = this.timeToMinutes(slot.endTime);
    return (end - start) / 60; // Convert to hours
  }

  /**
   * Calculate subject duration based on credits
   */
  calculateSubjectDuration(subject) {
    // Typically 1 credit = 1 hour per week
    return subject.credits;
  }

  /**
   * Calculate subject priority
   */
  calculateSubjectPriority(subject) {
    // Higher credits = higher priority
    return subject.credits * 10;
  }

  /**
   * Calculate current faculty load
   */
  async calculateFacultyLoad(facultyId) {
    const timetables = await Timetable.find({ 
      faculty: facultyId,
      status: { $in: ['approved', 'active'] }
    });
    
    return timetables.reduce((total, timetable) => {
      const duration = this.calculateSlotDuration(timetable);
      return total + (duration * timetable.classesPerWeek);
    }, 0);
  }

  /**
   * Analyze faculty preferences
   */
  async analyzeFacultyPreferences(facultyId) {
    const faculty = await Faculty.findById(facultyId);
    if (!faculty || !faculty.officeHours) {
      return { preferredDays: [], preferredTimes: [] };
    }
    
    return {
      preferredDays: faculty.officeHours.days || [],
      preferredTimes: {
        start: faculty.officeHours.start,
        end: faculty.officeHours.end
      }
    };
  }

  /**
   * Calculate classroom utilization
   */
  async calculateClassroomUtilization(classroomId) {
    const timetables = await Timetable.find({ 
      classroom: classroomId,
      status: { $in: ['approved', 'active'] }
    });
    
    const totalHours = timetables.reduce((total, timetable) => {
      const duration = this.calculateSlotDuration(timetable);
      return total + (duration * timetable.classesPerWeek);
    }, 0);
    
    // Assuming 40 hours per week maximum utilization
    return (totalHours / 40) * 100;
  }

  /**
   * Select the best solution from population
   */
  selectBestSolution(population) {
    return population[0].solution;
  }

  /**
   * Apply final optimizations to the solution
   */
  async applyOptimizations(solution) {
    // Apply local search optimizations
    let optimized = [...solution];
    
    // Try to resolve conflicts by swapping time slots
    const conflicts = this.detectConflicts(optimized);
    for (const conflict of conflicts) {
      optimized = await this.resolveConflict(optimized, conflict);
    }
    
    return optimized;
  }

  /**
   * Resolve a specific conflict
   */
  async resolveConflict(solution, conflict) {
    const resolved = [...solution];
    
    if (conflict.type === 'faculty') {
      // Try to move one of the conflicting slots to a different time
      const slotIndex = conflict.slots[0];
      const alternativeSlots = await this.findAlternativeSlots(resolved[slotIndex]);
      
      if (alternativeSlots.length > 0) {
        resolved[slotIndex] = alternativeSlots[0];
      }
    }
    
    return resolved;
  }

  /**
   * Find alternative time slots for a given slot
   */
  async findAlternativeSlots(originalSlot) {
    const alternatives = [];
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    const timeSlots = this.constraints.preferredTimeSlots;
    
    for (const day of days) {
      for (const timeSlot of timeSlots) {
        if (day !== originalSlot.day || 
            timeSlot.start !== originalSlot.startTime) {
          alternatives.push({
            ...originalSlot,
            day: day,
            startTime: timeSlot.start,
            endTime: timeSlot.end
          });
        }
      }
    }
    
    return alternatives;
  }

  /**
   * Generate recommendations for the timetable
   */
  async generateRecommendations(solution) {
    const recommendations = [];
    
    // Analyze faculty load
    const facultyLoad = this.calculateFacultyLoadDistribution(solution);
    Object.entries(facultyLoad).forEach(([facultyId, load]) => {
      if (load > this.constraints.maxFacultyLoad) {
        recommendations.push({
          type: 'warning',
          message: `Faculty ${facultyId} is overloaded with ${load.toFixed(1)} hours per week`,
          suggestion: 'Consider redistributing some classes to other faculty members'
        });
      }
    });
    
    // Analyze classroom utilization
    const classroomUtil = this.calculateClassroomUtilizationDistribution(solution);
    Object.entries(classroomUtil).forEach(([classroomId, util]) => {
      if (util < 30) {
        recommendations.push({
          type: 'info',
          message: `Classroom ${classroomId} is underutilized at ${util.toFixed(1)}%`,
          suggestion: 'Consider scheduling more classes in this classroom'
        });
      }
    });
    
    // Check for conflicts
    const conflicts = this.detectConflicts(solution);
    if (conflicts.length > 0) {
      recommendations.push({
        type: 'error',
        message: `${conflicts.length} conflicts detected in the timetable`,
        suggestion: 'Review and resolve conflicts before finalizing the schedule'
      });
    }
    
    return recommendations;
  }

  /**
   * Predict optimal time slots for new classes
   */
  async predictOptimalTimeSlots(subjectId, facultyId, classroomId) {
    console.log('🔮 AI Core: Predicting optimal time slots...');
    
    try {
      const subject = await Subject.findById(subjectId);
      const faculty = await Faculty.findById(facultyId);
      const classroom = await Classroom.findById(classroomId);
      
      if (!subject || !faculty || !classroom) {
        throw new Error('Invalid subject, faculty, or classroom ID');
      }
      
      // Analyze current schedule patterns
      const currentSchedule = await this.analyzeCurrentSchedule();
      
      // Find available time slots
      const availableSlots = await this.findAvailableSlots(facultyId, classroomId);
      
      // Score each available slot
      const scoredSlots = availableSlots.map(slot => ({
        ...slot,
        score: this.scoreTimeSlot(slot, subject, faculty, classroom, currentSchedule)
      }));
      
      // Sort by score (highest first)
      scoredSlots.sort((a, b) => b.score - a.score);
      
      return {
        success: true,
        recommendations: scoredSlots.slice(0, 5), // Top 5 recommendations
        reasoning: this.generateReasoning(scoredSlots[0], subject, faculty, classroom)
      };
      
    } catch (error) {
      console.error('❌ AI Core Prediction Error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Analyze current schedule patterns
   */
  async analyzeCurrentSchedule() {
    const timetables = await Timetable.find({ 
      status: { $in: ['approved', 'active'] }
    });
    
    const patterns = {
      popularDays: {},
      popularTimes: {},
      facultyPreferences: {},
      classroomUsage: {}
    };
    
    timetables.forEach(timetable => {
      // Count popular days
      patterns.popularDays[timetable.day] = (patterns.popularDays[timetable.day] || 0) + 1;
      
      // Count popular time slots
      const timeSlot = `${timetable.startTime}-${timetable.endTime}`;
      patterns.popularTimes[timeSlot] = (patterns.popularTimes[timeSlot] || 0) + 1;
      
      // Track faculty preferences
      if (!patterns.facultyPreferences[timetable.faculty]) {
        patterns.facultyPreferences[timetable.faculty] = {
          days: {},
          times: {}
        };
      }
      patterns.facultyPreferences[timetable.faculty].days[timetable.day] = 
        (patterns.facultyPreferences[timetable.faculty].days[timetable.day] || 0) + 1;
      patterns.facultyPreferences[timetable.faculty].times[timeSlot] = 
        (patterns.facultyPreferences[timetable.faculty].times[timeSlot] || 0) + 1;
    });
    
    return patterns;
  }

  /**
   * Find available time slots
   */
  async findAvailableSlots(facultyId, classroomId) {
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    const timeSlots = this.constraints.preferredTimeSlots;
    const availableSlots = [];
    
    for (const day of days) {
      for (const timeSlot of timeSlots) {
        // Check if faculty is available
        const facultyConflict = await this.checkFacultyAvailability(facultyId, day, timeSlot.start, timeSlot.end);
        
        // Check if classroom is available
        const classroomConflict = await this.checkClassroomAvailability(classroomId, day, timeSlot.start, timeSlot.end);
        
        if (!facultyConflict && !classroomConflict) {
          availableSlots.push({
            day: day,
            startTime: timeSlot.start,
            endTime: timeSlot.end,
            faculty: facultyId,
            classroom: classroomId
          });
        }
      }
    }
    
    return availableSlots;
  }

  /**
   * Check faculty availability
   */
  async checkFacultyAvailability(facultyId, day, startTime, endTime) {
    const conflict = await Timetable.findOne({
      faculty: facultyId,
      day: day,
      status: { $in: ['approved', 'active'] },
      $or: [
        {
          startTime: { $lt: endTime },
          endTime: { $gt: startTime }
        }
      ]
    });
    
    return !!conflict;
  }

  /**
   * Check classroom availability
   */
  async checkClassroomAvailability(classroomId, day, startTime, endTime) {
    const conflict = await Timetable.findOne({
      classroom: classroomId,
      day: day,
      status: { $in: ['approved', 'active'] },
      $or: [
        {
          startTime: { $lt: endTime },
          endTime: { $gt: startTime }
        }
      ]
    });
    
    return !!conflict;
  }

  /**
   * Score a time slot based on various factors
   */
  scoreTimeSlot(slot, subject, faculty, classroom, patterns) {
    let score = 0;
    
    // Base score
    score += 50;
    
    // Faculty preference score
    const facultyPref = patterns.facultyPreferences[faculty._id];
    if (facultyPref) {
      const dayScore = facultyPref.days[slot.day] || 0;
      const timeScore = facultyPref.times[`${slot.startTime}-${slot.endTime}`] || 0;
      score += (dayScore + timeScore) * 2;
    }
    
    // Popular time slot score
    const timeSlot = `${slot.startTime}-${slot.endTime}`;
    const popularity = patterns.popularTimes[timeSlot] || 0;
    score += popularity * 1.5;
    
    // Classroom suitability score
    if (classroom.type === 'lecture' && subject.credits <= 3) {
      score += 10;
    } else if (classroom.type === 'lab' && subject.credits > 3) {
      score += 10;
    }
    
    // Capacity score
    const capacityRatio = subject.credits / classroom.capacity;
    if (capacityRatio > 0.5 && capacityRatio < 1.0) {
      score += 15; // Good capacity utilization
    }
    
    return score;
  }

  /**
   * Generate reasoning for recommendations
   */
  generateReasoning(bestSlot, subject, faculty, classroom) {
    const reasons = [];
    
    reasons.push(`Optimal time slot: ${bestSlot.day} ${bestSlot.startTime}-${bestSlot.endTime}`);
    reasons.push(`Faculty ${faculty.name} is available during this time`);
    reasons.push(`Classroom ${classroom.name} is suitable for ${subject.name}`);
    
    if (classroom.type === 'lecture') {
      reasons.push('Lecture hall is appropriate for this subject');
    } else if (classroom.type === 'lab') {
      reasons.push('Laboratory is suitable for hands-on learning');
    }
    
    return reasons;
  }

  /**
   * Auto-resolve conflicts using AI
   */
  async autoResolveConflicts() {
    console.log('🤖 AI Core: Auto-resolving conflicts...');
    
    try {
      const timetables = await Timetable.find({ 
        status: { $in: ['pending', 'approved', 'active'] }
      });
      
      const conflicts = [];
      
      // Detect all conflicts
      for (let i = 0; i < timetables.length; i++) {
        for (let j = i + 1; j < timetables.length; j++) {
          const conflict = this.detectTimetableConflict(timetables[i], timetables[j]);
          if (conflict) {
            conflicts.push(conflict);
          }
        }
      }
      
      // Resolve conflicts using AI
      const resolutions = [];
      for (const conflict of conflicts) {
        const resolution = await this.resolveTimetableConflict(conflict);
        if (resolution) {
          resolutions.push(resolution);
        }
      }
      
      console.log(`✅ AI Core: Resolved ${resolutions.length} conflicts`);
      return {
        success: true,
        conflictsResolved: resolutions.length,
        resolutions: resolutions
      };
      
    } catch (error) {
      console.error('❌ AI Core Conflict Resolution Error:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Detect conflict between two timetables
   */
  detectTimetableConflict(timetable1, timetable2) {
    // Check if same faculty, classroom, or batch
    const hasFacultyConflict = timetable1.faculty.toString() === timetable2.faculty.toString();
    const hasClassroomConflict = timetable1.classroom.toString() === timetable2.classroom.toString();
    const hasBatchConflict = timetable1.batch.toString() === timetable2.batch.toString();
    
    // Check if same day and overlapping times
    const hasTimeConflict = timetable1.day === timetable2.day && 
                           this.timeOverlaps(timetable1, timetable2);
    
    if ((hasFacultyConflict || hasClassroomConflict || hasBatchConflict) && hasTimeConflict) {
      return {
        type: hasFacultyConflict ? 'faculty' : hasClassroomConflict ? 'classroom' : 'batch',
        timetable1: timetable1._id,
        timetable2: timetable2._id,
        day: timetable1.day,
        time: `${timetable1.startTime}-${timetable1.endTime}`
      };
    }
    
    return null;
  }

  /**
   * Resolve a specific timetable conflict
   */
  async resolveTimetableConflict(conflict) {
    try {
      const timetable1 = await Timetable.findById(conflict.timetable1);
      const timetable2 = await Timetable.findById(conflict.timetable2);
      
      if (!timetable1 || !timetable2) {
        return null;
      }
      
      // Find alternative time slots
      const alternatives1 = await this.findAlternativeTimeSlots(timetable1);
      const alternatives2 = await this.findAlternativeTimeSlots(timetable2);
      
      // Choose the best alternative
      let bestAlternative = null;
      let bestScore = -1;
      
      for (const alt of alternatives1) {
        const score = this.scoreAlternative(alt, timetable2);
        if (score > bestScore) {
          bestScore = score;
          bestAlternative = { timetable: timetable1, alternative: alt };
        }
      }
      
      for (const alt of alternatives2) {
        const score = this.scoreAlternative(alt, timetable1);
        if (score > bestScore) {
          bestScore = score;
          bestAlternative = { timetable: timetable2, alternative: alt };
        }
      }
      
      if (bestAlternative) {
        // Update the timetable
        await Timetable.findByIdAndUpdate(
          bestAlternative.timetable._id,
          {
            day: bestAlternative.alternative.day,
            startTime: bestAlternative.alternative.startTime,
            endTime: bestAlternative.alternative.endTime
          }
        );
        
        return {
          timetableId: bestAlternative.timetable._id,
          oldTime: `${conflict.day} ${conflict.time}`,
          newTime: `${bestAlternative.alternative.day} ${bestAlternative.alternative.startTime}-${bestAlternative.alternative.endTime}`,
          reason: `Moved to resolve ${conflict.type} conflict`
        };
      }
      
      return null;
      
    } catch (error) {
      console.error('Error resolving conflict:', error);
      return null;
    }
  }

  /**
   * Find alternative time slots for a timetable
   */
  async findAlternativeTimeSlots(timetable) {
    const alternatives = [];
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    const timeSlots = this.constraints.preferredTimeSlots;
    
    for (const day of days) {
      for (const timeSlot of timeSlots) {
        // Skip the current time slot
        if (day === timetable.day && 
            timeSlot.start === timetable.startTime && 
            timeSlot.end === timetable.endTime) {
          continue;
        }
        
        // Check if this alternative is available
        const isAvailable = await this.checkTimeSlotAvailability(
          timetable.faculty,
          timetable.classroom,
          timetable.batch,
          day,
          timeSlot.start,
          timeSlot.end
        );
        
        if (isAvailable) {
          alternatives.push({
            day: day,
            startTime: timeSlot.start,
            endTime: timeSlot.end
          });
        }
      }
    }
    
    return alternatives;
  }

  /**
   * Check if a time slot is available for all entities
   */
  async checkTimeSlotAvailability(facultyId, classroomId, batchId, day, startTime, endTime) {
    const conflicts = await Timetable.find({
      $or: [
        { faculty: facultyId },
        { classroom: classroomId },
        { batch: batchId }
      ],
      day: day,
      status: { $in: ['approved', 'active'] },
      $or: [
        {
          startTime: { $lt: endTime },
          endTime: { $gt: startTime }
        }
      ]
    });
    
    return conflicts.length === 0;
  }

  /**
   * Score an alternative time slot
   */
  scoreAlternative(alternative, conflictingTimetable) {
    let score = 0;
    
    // Prefer time slots that don't conflict with the other timetable
    if (alternative.day !== conflictingTimetable.day) {
      score += 50;
    } else {
      const altStart = this.timeToMinutes(alternative.startTime);
      const altEnd = this.timeToMinutes(alternative.endTime);
      const conflictStart = this.timeToMinutes(conflictingTimetable.startTime);
      const conflictEnd = this.timeToMinutes(conflictingTimetable.endTime);
      
      if (altEnd <= conflictStart || altStart >= conflictEnd) {
        score += 50;
      }
    }
    
    // Prefer preferred time slots
    const isPreferred = this.constraints.preferredTimeSlots.some(
      slot => slot.start === alternative.startTime && slot.end === alternative.endTime
    );
    
    if (isPreferred) {
      score += 30;
    }
    
    // Prefer weekdays over weekends
    const weekdays = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    if (weekdays.includes(alternative.day)) {
      score += 20;
    }
    
    return score;
  }
}

module.exports = AICoreEngine;
