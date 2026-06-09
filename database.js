const fs = require('fs');
const path = require('path');

let dbType = 'sqlite';
let dbInstance = null;

// File paths
const SQLITE_FILE = path.join(__dirname, 'todo.db');
const JSON_FILE = path.join(__dirname, 'database.json');

// Initialize database connection
function initDatabase() {
  try {
    const sqlite3 = require('sqlite3').verbose();
    dbInstance = new sqlite3.Database(SQLITE_FILE, (err) => {
      if (err) {
        console.error('Failed to connect to SQLite, falling back to JSON storage:', err.message);
        setupJsonDb();
      } else {
        console.log('Connected to SQLite database.');
        setupSqliteDb();
      }
    });
  } catch (err) {
    console.warn('sqlite3 module not available or failed to load. Falling back to JSON storage:', err.message);
    setupJsonDb();
  }
}

// ==========================================
// SQLITE IMPLEMENTATION
// ==========================================
function setupSqliteDb() {
  dbType = 'sqlite';
  
  // Create tables if not exist
  dbInstance.serialize(() => {
    // Enable foreign keys
    dbInstance.run('PRAGMA foreign_keys = ON');

    // Users table
    dbInstance.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('manager', 'member'))
      )
    `);

    // Tasks table
    dbInstance.run(`
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        created_date TEXT NOT NULL,
        deadline TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('todo', 'inprogress', 'review', 'done')),
        assigned_user_id INTEGER,
        priority TEXT NOT NULL CHECK(priority IN ('low', 'medium', 'high')),
        FOREIGN KEY(assigned_user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Comments table
    dbInstance.run(`
      CREATE TABLE IF NOT EXISTS comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        user_name TEXT NOT NULL,
        comment TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY(task_id) REFERENCES tasks(id) ON DELETE CASCADE
      )
    `);

    // Insert mock data if empty
    dbInstance.get('SELECT COUNT(*) as count FROM users', (err, row) => {
      if (!err && row.count === 0) {
        console.log('Initializing mock users...');
        const stmt = dbInstance.prepare('INSERT INTO users (name, role) VALUES (?, ?)');
        stmt.run('หัวหน้าสมชาย', 'manager');
        stmt.run('สมยศ (Developer)', 'member');
        stmt.run('สมศรี (Designer)', 'member');
        stmt.run('สมศักดิ์ (QA)', 'member');
        stmt.finalize();

        // Add some mock tasks
        dbInstance.serialize(() => {
          dbInstance.run(`
            INSERT INTO tasks (title, description, created_date, deadline, status, assigned_user_id, priority)
            VALUES 
            ('ออกแบบ UI หน้าแรก', 'ออกแบบ UI สำหรับหน้า Dashboard และหน้า Kanban Board ของทีมงาน', '2026-06-10', '2026-06-15', 'inprogress', 3, 'high'),
            ('เขียน API จัดการงาน', 'เขียนระบบดึงข้อมูล แก้ไข และบันทึกข้อมูลงานด้วย Express', '2026-06-10', '2026-06-12', 'todo', 2, 'medium'),
            ('ทดสอบระบบฟังก์ชันลากวาง', 'เขียนแผนการทดสอบและรันแมนนวลการลากวางการ์ด Kanban', '2026-06-10', '2026-06-18', 'todo', 4, 'low')
          `);
        });
      }
    });
  });
}

// Helper query function for SQLite (returns Promise)
function queryAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    dbInstance.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function queryGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    dbInstance.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function queryRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    dbInstance.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

// ==========================================
// JSON FILE DATABASE IMPLEMENTATION (FALLBACK)
// ==========================================
let jsonDbData = {
  users: [],
  tasks: [],
  comments: []
};

function setupJsonDb() {
  dbType = 'json';
  console.log('Using JSON file storage instead of SQLite.');
  
  if (fs.existsSync(JSON_FILE)) {
    try {
      const content = fs.readFileSync(JSON_FILE, 'utf8');
      jsonDbData = JSON.parse(content);
    } catch (e) {
      console.error('Error reading JSON DB, initializing fresh:', e);
      writeJsonDb();
    }
  } else {
    // Initial Seed Data
    jsonDbData = {
      users: [
        { id: 1, name: 'หัวหน้าสมชาย', role: 'manager' },
        { id: 2, name: 'สมยศ (Developer)', role: 'member' },
        { id: 3, name: 'สมศรี (Designer)', role: 'member' },
        { id: 4, name: 'สมศักดิ์ (QA)', role: 'member' }
      ],
      tasks: [
        { id: 1, title: 'ออกแบบ UI หน้าแรก', description: 'ออกแบบ UI สำหรับหน้า Dashboard และหน้า Kanban Board ของทีมงาน', created_date: '2026-06-10', deadline: '2026-06-15', status: 'inprogress', assigned_user_id: 3, priority: 'high' },
        { id: 2, title: 'เขียน API จัดการงาน', description: 'เขียนระบบดึงข้อมูล แก้ไข และบันทึกข้อมูลงานด้วย Express', created_date: '2026-06-10', deadline: '2026-06-12', status: 'todo', assigned_user_id: 2, priority: 'medium' },
        { id: 3, title: 'ทดสอบระบบฟังก์ชันลากวาง', description: 'เขียนแผนการทดสอบและรันแมนนวลการลากวางการ์ด Kanban', created_date: '2026-06-10', deadline: '2026-06-18', status: 'todo', assigned_user_id: 4, priority: 'low' }
      ],
      comments: []
    };
    writeJsonDb();
  }
}

function writeJsonDb() {
  try {
    fs.writeFileSync(JSON_FILE, JSON.stringify(jsonDbData, null, 2), 'utf8');
  } catch (err) {
    console.error('Error saving JSON database file:', err);
  }
}

// Initialize on require
initDatabase();

// ==========================================
// UNIFIED DATABASE INTERFACE (PROMISE-BASED)
// ==========================================
module.exports = {
  getDbType: () => dbType,

  // --- Users Operations ---
  getUsers: async () => {
    if (dbType === 'sqlite') {
      return queryAll('SELECT * FROM users');
    } else {
      return jsonDbData.users;
    }
  },

  addUser: async (name, role) => {
    if (!name || !role) throw new Error('Name and role are required');
    if (dbType === 'sqlite') {
      const result = await queryRun('INSERT INTO users (name, role) VALUES (?, ?)', [name, role]);
      return { id: result.id, name, role };
    } else {
      const nextId = jsonDbData.users.reduce((max, u) => Math.max(max, u.id), 0) + 1;
      const newUser = { id: nextId, name, role };
      jsonDbData.users.push(newUser);
      writeJsonDb();
      return newUser;
    }
  },

  // --- Tasks Operations ---
  getTasks: async () => {
    if (dbType === 'sqlite') {
      // Return tasks with assigned user name
      return queryAll(`
        SELECT t.*, u.name as assigned_user_name 
        FROM tasks t 
        LEFT JOIN users u ON t.assigned_user_id = u.id
      `);
    } else {
      return jsonDbData.tasks.map(t => {
        const user = jsonDbData.users.find(u => u.id === Number(t.assigned_user_id));
        return {
          ...t,
          assigned_user_name: user ? user.name : null
        };
      });
    }
  },

  createTask: async ({ title, description, deadline, assigned_user_id, priority }) => {
    const createdDate = new Date().toISOString().split('T')[0];
    const status = 'todo';
    
    if (dbType === 'sqlite') {
      const result = await queryRun(`
        INSERT INTO tasks (title, description, created_date, deadline, status, assigned_user_id, priority)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `, [title, description, createdDate, deadline, status, assigned_user_id || null, priority || 'medium']);
      return { id: result.id, title, description, created_date: createdDate, deadline, status, assigned_user_id, priority };
    } else {
      const nextId = jsonDbData.tasks.reduce((max, t) => Math.max(max, t.id), 0) + 1;
      const newTask = {
        id: nextId,
        title,
        description,
        created_date: createdDate,
        deadline,
        status,
        assigned_user_id: assigned_user_id ? Number(assigned_user_id) : null,
        priority: priority || 'medium'
      };
      jsonDbData.tasks.push(newTask);
      writeJsonDb();
      return newTask;
    }
  },

  updateTask: async (id, updates) => {
    // Filter updates to make query builder
    const allowedKeys = ['title', 'description', 'deadline', 'status', 'assigned_user_id', 'priority'];
    const keys = Object.keys(updates).filter(k => allowedKeys.includes(k));
    
    if (keys.length === 0) return null;

    if (dbType === 'sqlite') {
      const setClause = keys.map(k => `${k} = ?`).join(', ');
      const params = keys.map(k => updates[k]);
      params.push(id);
      
      await queryRun(`UPDATE tasks SET ${setClause} WHERE id = ?`, params);
      return queryGet('SELECT * FROM tasks WHERE id = ?', [id]);
    } else {
      const taskIndex = jsonDbData.tasks.findIndex(t => t.id === Number(id));
      if (taskIndex === -1) return null;

      const updatedTask = { ...jsonDbData.tasks[taskIndex] };
      keys.forEach(k => {
        if (k === 'assigned_user_id') {
          updatedTask[k] = updates[k] ? Number(updates[k]) : null;
        } else {
          updatedTask[k] = updates[k];
        }
      });

      jsonDbData.tasks[taskIndex] = updatedTask;
      writeJsonDb();
      return updatedTask;
    }
  },

  deleteTask: async (id) => {
    if (dbType === 'sqlite') {
      await queryRun('DELETE FROM tasks WHERE id = ?', [id]);
      await queryRun('DELETE FROM comments WHERE task_id = ?', [id]);
      return true;
    } else {
      const initialLength = jsonDbData.tasks.length;
      jsonDbData.tasks = jsonDbData.tasks.filter(t => t.id !== Number(id));
      jsonDbData.comments = jsonDbData.comments.filter(c => c.task_id !== Number(id));
      
      const deleted = jsonDbData.tasks.length < initialLength;
      if (deleted) writeJsonDb();
      return deleted;
    }
  },

  // --- Comments Operations ---
  getCommentsByTaskId: async (taskId) => {
    if (dbType === 'sqlite') {
      return queryAll('SELECT * FROM comments WHERE task_id = ? ORDER BY created_at ASC', [taskId]);
    } else {
      return jsonDbData.comments
        .filter(c => c.task_id === Number(taskId))
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    }
  },

  addComment: async (taskId, userId, userName, comment) => {
    const createdAt = new Date().toISOString();
    
    if (dbType === 'sqlite') {
      const result = await queryRun(`
        INSERT INTO comments (task_id, user_id, user_name, comment, created_at)
        VALUES (?, ?, ?, ?, ?)
      `, [taskId, userId, userName, comment, createdAt]);
      return { id: result.id, task_id: taskId, user_id: userId, user_name: userName, comment, created_at: createdAt };
    } else {
      const nextId = jsonDbData.comments.reduce((max, c) => Math.max(max, c.id), 0) + 1;
      const newComment = {
        id: nextId,
        task_id: Number(taskId),
        user_id: Number(userId),
        user_name: userName,
        comment,
        created_at: createdAt
      };
      jsonDbData.comments.push(newComment);
      writeJsonDb();
      return newComment;
    }
  }
};
