<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Student Course Selection & Scheduling Platform</title>
    
    <!-- Tailwind CSS for styling -->
    <script src="https://cdn.tailwindcss.com"></script>
    
    <!-- React and ReactDOM -->
    <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
    
    <!-- Babel for JSX transformation -->
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    
    <!-- Font Awesome for icons -->
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css">
    
    <!-- Google Fonts -->
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    
    <style>
        body {
            font-family: 'Inter', sans-serif;
        }
        
        .schedule-grid {
            display: grid;
            grid-template-columns: 80px repeat(5, 1fr);
            gap: 1px;
            background-color: #e5e7eb;
        }
        
        .time-slot {
            background: white;
            padding: 8px;
            text-align: center;
            font-size: 12px;
            border: 1px solid #e5e7eb;
        }
        
        .course-block {
            background: linear-gradient(135deg, #3b82f6, #1d4ed8);
            color: white;
            padding: 8px;
            border-radius: 4px;
            margin: 2px;
            font-size: 11px;
            position: relative;
        }
        
        .course-block.conflict {
            background: linear-gradient(135deg, #ef4444, #dc2626);
        }
        
        .day-header {
            background: #f3f4f6;
            padding: 12px 8px;
            font-weight: 600;
            text-align: center;
            border: 1px solid #e5e7eb;
        }
        
        .loading-spinner {
            border: 4px solid #f3f3f4;
            border-top: 4px solid #3498db;
            border-radius: 50%;
            width: 30px;
            height: 30px;
            animation: spin 2s linear infinite;
        }
        
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
        
        .modal-overlay {
            background-color: rgba(0, 0, 0, 0.5);
            backdrop-filter: blur(4px);
        }
        
        .card-hover {
            transition: all 0.2s ease-in-out;
        }
        
        .card-hover:hover {
            transform: translateY(-2px);
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.1);
        }
    </style>
</head>
<body class="bg-gray-50">
    <div id="root"></div>

    <script type="text/babel">
        const { useState, useEffect, useCallback } = React;

        // API utility functions
        const api = {
            async get(endpoint) {
                const response = await fetch(`tables/${endpoint}`);
                if (!response.ok) throw new Error('Network response was not ok');
                return response.json();
            },
            
            async post(endpoint, data) {
                const response = await fetch(`tables/${endpoint}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                if (!response.ok) throw new Error('Network response was not ok');
                return response.json();
            },
            
            async put(endpoint, data) {
                const response = await fetch(`tables/${endpoint}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                if (!response.ok) throw new Error('Network response was not ok');
                return response.json();
            },
            
            async delete(endpoint) {
                const response = await fetch(`tables/${endpoint}`, {
                    method: 'DELETE'
                });
                if (!response.ok) throw new Error('Network response was not ok');
                return response.status === 204 ? null : response.json();
            }
        };

        // Time utility functions
        const timeUtils = {
            timeToMinutes(time) {
                const [hours, minutes] = time.split(':').map(Number);
                return hours * 60 + minutes;
            },
            
            minutesToTime(minutes) {
                const hours = Math.floor(minutes / 60);
                const mins = minutes % 60;
                return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
            },
            
            getTimeSlots() {
                const slots = [];
                for (let hour = 8; hour <= 18; hour++) {
                    slots.push(`${hour.toString().padStart(2, '0')}:00`);
                    if (hour < 18) {
                        slots.push(`${hour.toString().padStart(2, '0')}:30`);
                    }
                }
                return slots;
            },
            
            checkTimeConflict(course1, course2) {
                const days1 = course1.schedule_days;
                const days2 = course2.schedule_days;
                
                // Check if they have common days
                const commonDays = days1.filter(day => days2.includes(day));
                if (commonDays.length === 0) return false;
                
                const start1 = this.timeToMinutes(course1.start_time);
                const end1 = this.timeToMinutes(course1.end_time);
                const start2 = this.timeToMinutes(course2.start_time);
                const end2 = this.timeToMinutes(course2.end_time);
                
                // Check for time overlap
                return (start1 < end2 && start2 < end1);
            }
        };

        // Loading Component
        const Loading = () => (
            <div className="flex justify-center items-center p-8">
                <div className="loading-spinner"></div>
                <span className="ml-3">Loading...</span>
            </div>
        );

        // Navigation Component
        const Navigation = ({ currentView, setCurrentView, userRole, setUserRole }) => (
            <nav className="bg-white shadow-lg border-b border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between h-16">
                        <div className="flex items-center">
                            <i className="fas fa-graduation-cap text-2xl text-blue-600 mr-3"></i>
                            <h1 className="text-xl font-bold text-gray-900">Course Registration System</h1>
                        </div>
                        
                        <div className="flex items-center space-x-4">
                            <select 
                                value={userRole} 
                                onChange={(e) => setUserRole(e.target.value)}
                                className="px-3 py-1 border border-gray-300 rounded-md text-sm"
                            >
                                <option value="student">Student</option>
                                <option value="admin">Admin</option>
                            </select>
                            
                            {userRole === 'admin' ? (
                                <>
                                    <button 
                                        onClick={() => setCurrentView('admin-courses')}
                                        className={`px-4 py-2 rounded-md text-sm font-medium ${
                                            currentView === 'admin-courses' 
                                                ? 'bg-blue-600 text-white' 
                                                : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                    >
                                        Manage Courses
                                    </button>
                                    <button 
                                        onClick={() => setCurrentView('admin-registrations')}
                                        className={`px-4 py-2 rounded-md text-sm font-medium ${
                                            currentView === 'admin-registrations' 
                                                ? 'bg-blue-600 text-white' 
                                                : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                    >
                                        Registrations
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button 
                                        onClick={() => setCurrentView('course-catalog')}
                                        className={`px-4 py-2 rounded-md text-sm font-medium ${
                                            currentView === 'course-catalog' 
                                                ? 'bg-blue-600 text-white' 
                                                : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                    >
                                        Course Catalog
                                    </button>
                                    <button 
                                        onClick={() => setCurrentView('my-schedule')}
                                        className={`px-4 py-2 rounded-md text-sm font-medium ${
                                            currentView === 'my-schedule' 
                                                ? 'bg-blue-600 text-white' 
                                                : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                    >
                                        My Schedule
                                    </button>
                                    <button 
                                        onClick={() => setCurrentView('my-registrations')}
                                        className={`px-4 py-2 rounded-md text-sm font-medium ${
                                            currentView === 'my-registrations' 
                                                ? 'bg-blue-600 text-white' 
                                                : 'text-gray-600 hover:text-gray-900'
                                        }`}
                                    >
                                        My Registrations
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </nav>
        );

        // Course Card Component
        const CourseCard = ({ course, onRegister, onEdit, onDelete, isAdmin = false, isRegistered = false, hasConflict = false }) => (
            <div className={`bg-white rounded-lg shadow-md p-6 card-hover ${hasConflict ? 'border-2 border-red-300' : ''}`}>
                <div className="flex justify-between items-start mb-4">
                    <div>
                        <h3 className="text-lg font-semibold text-gray-900">{course.course_code}</h3>
                        <p className="text-gray-600 font-medium">{course.course_name}</p>
                    </div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                        course.status === 'active' ? 'bg-green-100 text-green-800' :
                        course.status === 'full' ? 'bg-red-100 text-red-800' :
                        course.status === 'waitlist' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                    }`}>
                        {course.status}
                    </span>
                </div>
                
                <div className="space-y-2 text-sm text-gray-600 mb-4">
                    <p><i className="fas fa-user-tie w-4"></i> Instructor: {course.instructor}</p>
                    <p><i className="fas fa-building w-4"></i> Location: {course.location}</p>
                    <p><i className="fas fa-clock w-4"></i> {course.schedule_days.join(', ')} {course.start_time} - {course.end_time}</p>
                    <p><i className="fas fa-graduation-cap w-4"></i> Credits: {course.credits}</p>
                    <p><i className="fas fa-users w-4"></i> Enrollment: {course.current_enrollment}/{course.max_enrollment}</p>
                </div>
                
                {hasConflict && (
                    <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded text-red-700 text-sm">
                        <i className="fas fa-exclamation-triangle mr-2"></i>
                        Schedule conflict detected!
                    </div>
                )}
                
                <div className="flex justify-between items-center">
                    <div className="flex space-x-2">
                        {isAdmin ? (
                            <>
                                <button 
                                    onClick={() => onEdit(course)}
                                    className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700"
                                >
                                    <i className="fas fa-edit mr-1"></i>Edit
                                </button>
                                <button 
                                    onClick={() => onDelete(course.id)}
                                    className="px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700"
                                >
                                    <i className="fas fa-trash mr-1"></i>Delete
                                </button>
                            </>
                        ) : (
                            !isRegistered && (
                                <button 
                                    onClick={() => onRegister(course)}
                                    disabled={course.status === 'full'}
                                    className={`px-4 py-2 rounded text-sm font-medium ${
                                        course.status === 'full' 
                                            ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                            : hasConflict
                                                ? 'bg-red-600 text-white hover:bg-red-700'
                                                : 'bg-blue-600 text-white hover:bg-blue-700'
                                    }`}
                                >
                                    <i className="fas fa-plus mr-1"></i>
                                    {course.status === 'full' ? 'Full' : hasConflict ? 'Register (Conflict)' : 'Register'}
                                </button>
                            )
                        )}
                    </div>
                    
                    {course.prerequisites && course.prerequisites.length > 0 && (
                        <div className="text-xs text-gray-500">
                            Prerequisites: {course.prerequisites.join(', ')}
                        </div>
                    )}
                </div>
            </div>
        );

        // Schedule Grid Component
        const ScheduleGrid = ({ registeredCourses }) => {
            const timeSlots = timeUtils.getTimeSlots();
            const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
            
            const getCourseForTimeSlot = (day, time) => {
                return registeredCourses.find(course => {
                    if (!course.schedule_days.includes(day)) return false;
                    const courseStart = timeUtils.timeToMinutes(course.start_time);
                    const courseEnd = timeUtils.timeToMinutes(course.end_time);
                    const slotTime = timeUtils.timeToMinutes(time);
                    return slotTime >= courseStart && slotTime < courseEnd;
                });
            };
            
            const conflicts = [];
            for (let i = 0; i < registeredCourses.length; i++) {
                for (let j = i + 1; j < registeredCourses.length; j++) {
                    if (timeUtils.checkTimeConflict(registeredCourses[i], registeredCourses[j])) {
                        conflicts.push(registeredCourses[i].id, registeredCourses[j].id);
                    }
                }
            }
            
            return (
                <div className="bg-white rounded-lg shadow-lg p-6">
                    <h3 className="text-lg font-semibold mb-4">Weekly Schedule</h3>
                    <div className="schedule-grid">
                        {/* Header */}
                        <div className="day-header">Time</div>
                        {days.map(day => (
                            <div key={day} className="day-header">{day}</div>
                        ))}
                        
                        {/* Time slots */}
                        {timeSlots.map(time => (
                            <React.Fragment key={time}>
                                <div className="time-slot font-medium">{time}</div>
                                {days.map(day => {
                                    const course = getCourseForTimeSlot(day, time);
                                    return (
                                        <div key={`${day}-${time}`} className="time-slot">
                                            {course && (
                                                <div className={`course-block ${conflicts.includes(course.id) ? 'conflict' : ''}`}>
                                                    <div className="font-medium">{course.course_code}</div>
                                                    <div className="text-xs">{course.location}</div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </React.Fragment>
                        ))}
                    </div>
                    
                    {conflicts.length > 0 && (
                        <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded">
                            <p className="text-red-700 font-medium">
                                <i className="fas fa-exclamation-triangle mr-2"></i>
                                Schedule conflicts detected! Please review your course selections.
                            </p>
                        </div>
                    )}
                </div>
            );
        };

        // Modal Component
        const Modal = ({ isOpen, onClose, title, children }) => {
            if (!isOpen) return null;
            
            return (
                <div className="fixed inset-0 z-50 overflow-y-auto">
                    <div className="flex items-center justify-center min-h-screen px-4">
                        <div className="modal-overlay fixed inset-0" onClick={onClose}></div>
                        <div className="bg-white rounded-lg shadow-xl max-w-lg w-full p-6 relative z-10">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-lg font-semibold">{title}</h3>
                                <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                                    <i className="fas fa-times"></i>
                                </button>
                            </div>
                            {children}
                        </div>
                    </div>
                </div>
            );
        };

        // Course Form Component (for Admin)
        const CourseForm = ({ course, onSave, onCancel }) => {
            const [formData, setFormData] = useState({
                course_code: '',
                course_name: '',
                department: '',
                instructor: '',
                credits: 3,
                max_enrollment: 30,
                semester: 'Fall',
                year: 2024,
                schedule_days: [],
                start_time: '09:00',
                end_time: '10:30',
                location: '',
                prerequisites: [],
                description: '',
                status: 'active',
                ...course
            });
            
            const handleSubmit = (e) => {
                e.preventDefault();
                onSave({
                    ...formData,
                    current_enrollment: course ? formData.current_enrollment : 0
                });
            };
            
            const handleDayToggle = (day) => {
                const days = formData.schedule_days.includes(day)
                    ? formData.schedule_days.filter(d => d !== day)
                    : [...formData.schedule_days, day];
                setFormData({...formData, schedule_days: days});
            };
            
            return (
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Course Code</label>
                            <input
                                type="text"
                                value={formData.course_code}
                                onChange={(e) => setFormData({...formData, course_code: e.target.value})}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                            <input
                                type="text"
                                value={formData.department}
                                onChange={(e) => setFormData({...formData, department: e.target.value})}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                required
                            />
                        </div>
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Course Name</label>
                        <input
                            type="text"
                            value={formData.course_name}
                            onChange={(e) => setFormData({...formData, course_name: e.target.value})}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            required
                        />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Instructor</label>
                            <input
                                type="text"
                                value={formData.instructor}
                                onChange={(e) => setFormData({...formData, instructor: e.target.value})}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                            <input
                                type="text"
                                value={formData.location}
                                onChange={(e) => setFormData({...formData, location: e.target.value})}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                required
                            />
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Credits</label>
                            <input
                                type="number"
                                min="1"
                                max="6"
                                value={formData.credits}
                                onChange={(e) => setFormData({...formData, credits: parseInt(e.target.value)})}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Max Enrollment</label>
                            <input
                                type="number"
                                min="1"
                                value={formData.max_enrollment}
                                onChange={(e) => setFormData({...formData, max_enrollment: parseInt(e.target.value)})}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                            <select
                                value={formData.status}
                                onChange={(e) => setFormData({...formData, status: e.target.value})}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            >
                                <option value="active">Active</option>
                                <option value="cancelled">Cancelled</option>
                                <option value="full">Full</option>
                                <option value="waitlist">Waitlist</option>
                            </select>
                        </div>
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Schedule Days</label>
                        <div className="flex space-x-3">
                            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(day => (
                                <label key={day} className="flex items-center">
                                    <input
                                        type="checkbox"
                                        checked={formData.schedule_days.includes(day)}
                                        onChange={() => handleDayToggle(day)}
                                        className="mr-2"
                                    />
                                    {day}
                                </label>
                            ))}
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                            <input
                                type="time"
                                value={formData.start_time}
                                onChange={(e) => setFormData({...formData, start_time: e.target.value})}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                            <input
                                type="time"
                                value={formData.end_time}
                                onChange={(e) => setFormData({...formData, end_time: e.target.value})}
                                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                required
                            />
                        </div>
                    </div>
                    
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                        <textarea
                            value={formData.description}
                            onChange={(e) => setFormData({...formData, description: e.target.value})}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            rows="3"
                        ></textarea>
                    </div>
                    
                    <div className="flex justify-end space-x-3 pt-4">
                        <button
                            type="button"
                            onClick={onCancel}
                            className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                        >
                            {course ? 'Update Course' : 'Create Course'}
                        </button>
                    </div>
                </form>
            );
        };
        
        // Main App Component
        const App = () => {
            const [currentView, setCurrentView] = useState('course-catalog');
            const [userRole, setUserRole] = useState('student');
            const [courses, setCourses] = useState([]);
            const [students, setStudents] = useState([]);
            const [registrations, setRegistrations] = useState([]);
            const [loading, setLoading] = useState(true);
            const [selectedStudent, setSelectedStudent] = useState('S2023001'); // Default student
            const [showCourseModal, setShowCourseModal] = useState(false);
            const [editingCourse, setEditingCourse] = useState(null);
            
            // Load data on component mount
            useEffect(() => {
                loadData();
            }, []);
            
            const loadData = async () => {
                try {
                    setLoading(true);
                    const [coursesData, studentsData, registrationsData] = await Promise.all([
                        api.get('courses'),
                        api.get('students'),
                        api.get('registrations')
                    ]);
                    
                    setCourses(coursesData.data || []);
                    setStudents(studentsData.data || []);
                    setRegistrations(registrationsData.data || []);
                } catch (error) {
                    console.error('Error loading data:', error);
                } finally {
                    setLoading(false);
                }
            };
            
            // Get current student's registrations
            const studentRegistrations = registrations.filter(reg => 
                reg.student_id === selectedStudent && reg.status === 'registered'
            );
            
            const registeredCourseIds = studentRegistrations.map(reg => reg.course_id);
            const registeredCourses = courses.filter(course => registeredCourseIds.includes(course.id));
            
            // Check for conflicts when registering
            const getCoursesWithConflicts = () => {
                return courses.map(course => ({
                    ...course,
                    hasConflict: registeredCourses.some(regCourse => 
                        timeUtils.checkTimeConflict(course, regCourse)
                    )
                }));
            };
            
            // Handle course registration
            const handleRegister = async (course) => {
                try {
                    const registrationData = {
                        student_id: selectedStudent,
                        course_id: course.id,
                        registration_date: Date.now(),
                        status: 'registered'
                    };
                    
                    await api.post('registrations', registrationData);
                    
                    // Update course enrollment
                    const updatedCourse = {
                        ...course,
                        current_enrollment: course.current_enrollment + 1,
                        status: course.current_enrollment + 1 >= course.max_enrollment ? 'full' : course.status
                    };
                    
                    await api.put(`courses/${course.id}`, updatedCourse);
                    
                    await loadData();
                } catch (error) {
                    console.error('Error registering for course:', error);
                    alert('Error registering for course. Please try again.');
                }
            };
            
            // Handle course drop
            const handleDrop = async (courseId) => {
                try {
                    const registration = registrations.find(reg => 
                        reg.student_id === selectedStudent && 
                        reg.course_id === courseId && 
                        reg.status === 'registered'
                    );
                    
                    if (registration) {
                        await api.put(`registrations/${registration.id}`, {
                            ...registration,
                            status: 'dropped',
                            drop_date: Date.now()
                        });
                        
                        // Update course enrollment
                        const course = courses.find(c => c.id === courseId);
                        if (course) {
                            const updatedCourse = {
                                ...course,
                                current_enrollment: Math.max(0, course.current_enrollment - 1),
                                status: course.status === 'full' ? 'active' : course.status
                            };
                            
                            await api.put(`courses/${courseId}`, updatedCourse);
                        }
                        
                        await loadData();
                    }
                } catch (error) {
                    console.error('Error dropping course:', error);
                    alert('Error dropping course. Please try again.');
                }
            };
            
            // Admin functions
            const handleSaveCourse = async (courseData) => {
                try {
                    if (editingCourse) {
                        await api.put(`courses/${editingCourse.id}`, courseData);
                    } else {
                        await api.post('courses', courseData);
                    }
                    
                    setShowCourseModal(false);
                    setEditingCourse(null);
                    await loadData();
                } catch (error) {
                    console.error('Error saving course:', error);
                    alert('Error saving course. Please try again.');
                }
            };
            
            const handleDeleteCourse = async (courseId) => {
                if (confirm('Are you sure you want to delete this course?')) {
                    try {
                        await api.delete(`courses/${courseId}`);
                        await loadData();
                    } catch (error) {
                        console.error('Error deleting course:', error);
                        alert('Error deleting course. Please try again.');
                    }
                }
            };
            
            if (loading) {
                return <Loading />;
            }
            
            return (
                <div className="min-h-screen bg-gray-50">
                    <Navigation 
                        currentView={currentView} 
                        setCurrentView={setCurrentView}
                        userRole={userRole}
                        setUserRole={setUserRole}
                    />
                    
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                        {/* Student Views */}
                        {userRole === 'student' && (
                            <>
                                {/* Student selector for demo purposes */}
                                <div className="mb-6 bg-white p-4 rounded-lg shadow">
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        Select Student (Demo):
                                    </label>
                                    <select 
                                        value={selectedStudent} 
                                        onChange={(e) => setSelectedStudent(e.target.value)}
                                        className="px-3 py-2 border border-gray-300 rounded-md"
                                    >
                                        {students.map(student => (
                                            <option key={student.id} value={student.student_id}>
                                                {student.first_name} {student.last_name} ({student.student_id})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                
                                {currentView === 'course-catalog' && (
                                    <div>
                                        <div className="flex justify-between items-center mb-6">
                                            <h2 className="text-2xl font-bold text-gray-900">Course Catalog</h2>
                                            <div className="text-sm text-gray-600">
                                                Registered for {registeredCourses.length} courses
                                            </div>
                                        </div>
                                        
                                        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                                            {getCoursesWithConflicts().map(course => (
                                                <CourseCard
                                                    key={course.id}
                                                    course={course}
                                                    onRegister={handleRegister}
                                                    isRegistered={registeredCourseIds.includes(course.id)}
                                                    hasConflict={course.hasConflict}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}
                                
                                {currentView === 'my-schedule' && (
                                    <div>
                                        <h2 className="text-2xl font-bold text-gray-900 mb-6">My Schedule</h2>
                                        <ScheduleGrid registeredCourses={registeredCourses} />
                                        
                                        {registeredCourses.length === 0 && (
                                            <div className="text-center py-12">
                                                <i className="fas fa-calendar-alt text-4xl text-gray-300 mb-4"></i>
                                                <p className="text-gray-500">No courses registered yet.</p>
                                                <button 
                                                    onClick={() => setCurrentView('course-catalog')}
                                                    className="mt-4 px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                                                >
                                                    Browse Courses
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                                
                                {currentView === 'my-registrations' && (
                                    <div>
                                        <h2 className="text-2xl font-bold text-gray-900 mb-6">My Registrations</h2>
                                        
                                        <div className="bg-white rounded-lg shadow overflow-hidden">
                                            <table className="min-w-full divide-y divide-gray-200">
                                                <thead className="bg-gray-50">
                                                    <tr>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Course</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Credits</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Schedule</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="bg-white divide-y divide-gray-200">
                                                    {studentRegistrations.map(registration => {
                                                        const course = courses.find(c => c.id === registration.course_id);
                                                        if (!course) return null;
                                                        
                                                        return (
                                                            <tr key={registration.id}>
                                                                <td className="px-6 py-4 whitespace-nowrap">
                                                                    <div>
                                                                        <div className="text-sm font-medium text-gray-900">{course.course_code}</div>
                                                                        <div className="text-sm text-gray-500">{course.course_name}</div>
                                                                    </div>
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap">
                                                                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                                                        registration.status === 'registered' ? 'bg-green-100 text-green-800' :
                                                                        registration.status === 'waitlisted' ? 'bg-yellow-100 text-yellow-800' :
                                                                        'bg-gray-100 text-gray-800'
                                                                    }`}>
                                                                        {registration.status}
                                                                    </span>
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                                    {course.credits}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                                    {course.schedule_days.join(', ')} {course.start_time}-{course.end_time}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                                                    {registration.status === 'registered' && (
                                                                        <button 
                                                                            onClick={() => handleDrop(course.id)}
                                                                            className="text-red-600 hover:text-red-900"
                                                                        >
                                                                            Drop
                                                                        </button>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                            
                                            {studentRegistrations.length === 0 && (
                                                <div className="text-center py-12">
                                                    <i className="fas fa-clipboard-list text-4xl text-gray-300 mb-4"></i>
                                                    <p className="text-gray-500">No registrations found.</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                        
                        {/* Admin Views */}
                        {userRole === 'admin' && (
                            <>
                                {currentView === 'admin-courses' && (
                                    <div>
                                        <div className="flex justify-between items-center mb-6">
                                            <h2 className="text-2xl font-bold text-gray-900">Manage Courses</h2>
                                            <button 
                                                onClick={() => {
                                                    setEditingCourse(null);
                                                    setShowCourseModal(true);
                                                }}
                                                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                                            >
                                                <i className="fas fa-plus mr-2"></i>Add Course
                                            </button>
                                        </div>
                                        
                                        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                                            {courses.map(course => (
                                                <CourseCard
                                                    key={course.id}
                                                    course={course}
                                                    onEdit={(course) => {
                                                        setEditingCourse(course);
                                                        setShowCourseModal(true);
                                                    }}
                                                    onDelete={handleDeleteCourse}
                                                    isAdmin={true}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}
                                
                                {currentView === 'admin-registrations' && (
                                    <div>
                                        <h2 className="text-2xl font-bold text-gray-900 mb-6">Registration Management</h2>
                                        
                                        <div className="bg-white rounded-lg shadow overflow-hidden">
                                            <table className="min-w-full divide-y divide-gray-200">
                                                <thead className="bg-gray-50">
                                                    <tr>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Student</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Course</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Registration Date</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="bg-white divide-y divide-gray-200">
                                                    {registrations.map(registration => {
                                                        const student = students.find(s => s.student_id === registration.student_id);
                                                        const course = courses.find(c => c.id === registration.course_id);
                                                        if (!student || !course) return null;
                                                        
                                                        return (
                                                            <tr key={registration.id}>
                                                                <td className="px-6 py-4 whitespace-nowrap">
                                                                    <div>
                                                                        <div className="text-sm font-medium text-gray-900">
                                                                            {student.first_name} {student.last_name}
                                                                        </div>
                                                                        <div className="text-sm text-gray-500">{student.student_id}</div>
                                                                    </div>
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap">
                                                                    <div>
                                                                        <div className="text-sm font-medium text-gray-900">{course.course_code}</div>
                                                                        <div className="text-sm text-gray-500">{course.course_name}</div>
                                                                    </div>
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap">
                                                                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                                                        registration.status === 'registered' ? 'bg-green-100 text-green-800' :
                                                                        registration.status === 'waitlisted' ? 'bg-yellow-100 text-yellow-800' :
                                                                        registration.status === 'dropped' ? 'bg-red-100 text-red-800' :
                                                                        'bg-gray-100 text-gray-800'
                                                                    }`}>
                                                                        {registration.status}
                                                                    </span>
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                                    {new Date(registration.registration_date).toLocaleDateString()}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                    
                    {/* Course Modal */}
                    <Modal 
                        isOpen={showCourseModal} 
                        onClose={() => {
                            setShowCourseModal(false);
                            setEditingCourse(null);
                        }}
                        title={editingCourse ? 'Edit Course' : 'Add New Course'}
                    >
                        <CourseForm 
                            course={editingCourse}
                            onSave={handleSaveCourse}
                            onCancel={() => {
                                setShowCourseModal(false);
                                setEditingCourse(null);
                            }}
                        />
                    </Modal>
                </div>
            );
        };

        // Render the app
        ReactDOM.render(<App />, document.getElementById('root'));
    </script>
</body>
</html>