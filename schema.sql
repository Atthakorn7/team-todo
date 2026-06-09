-- Drop tables if they exist (clean slate)
DROP TABLE IF EXISTS comments;
DROP TABLE IF EXISTS tasks;
DROP TABLE IF EXISTS users;

-- 1. Create Users Table
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('manager', 'member'))
);

-- 2. Create Tasks Table
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  created_date TEXT NOT NULL,
  deadline TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('todo', 'inprogress', 'review', 'done')),
  assigned_user_id INTEGER,
  priority TEXT NOT NULL CHECK(priority IN ('low', 'medium', 'high')),
  FOREIGN KEY(assigned_user_id) REFERENCES users(id) ON DELETE SET NULL
);

-- 3. Create Comments Table
CREATE TABLE comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  user_name TEXT NOT NULL,
  comment TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY(task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

-- 4. Seed Mock Users
INSERT INTO users (name, role) VALUES ('หัวหน้าสมชาย', 'manager');
INSERT INTO users (name, role) VALUES ('สมยศ (Developer)', 'member');
INSERT INTO users (name, role) VALUES ('สมศรี (Designer)', 'member');
INSERT INTO users (name, role) VALUES ('สมศักดิ์ (QA)', 'member');

-- 5. Seed Mock Tasks
INSERT INTO tasks (title, description, created_date, deadline, status, assigned_user_id, priority)
VALUES ('ออกแบบ UI หน้าแรก', 'ออกแบบ UI สำหรับหน้า Dashboard และหน้า Kanban Board ของทีมงาน', '2026-06-10', '2026-06-15', 'inprogress', 3, 'high');

INSERT INTO tasks (title, description, created_date, deadline, status, assigned_user_id, priority)
VALUES ('เขียน API จัดการงาน', 'เขียนระบบดึงข้อมูล แก้ไข และบันทึกข้อมูลงานด้วย Express และ Hono', '2026-06-10', '2026-06-12', 'todo', 2, 'medium');

INSERT INTO tasks (title, description, created_date, deadline, status, assigned_user_id, priority)
VALUES ('ทดสอบระบบฟังก์ชันลากวาง', 'เขียนแผนการทดสอบและรันแมนนวลการลากวางการ์ด Kanban', '2026-06-10', '2026-06-18', 'todo', 4, 'low');
