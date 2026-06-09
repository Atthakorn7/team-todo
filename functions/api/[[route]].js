import { Hono } from 'hono';
import { handle } from 'hono/cloudflare-pages';

const app = new Hono().basePath('/api');

// Handle errors globally
app.onError((err, c) => {
  console.error('API Error:', err);
  return c.json({ error: err.message || 'Internal Server Error' }, 500);
});

// 1. Get all users
app.get('/users', async (c) => {
  const db = c.env.DB;
  const { results } = await db.prepare('SELECT * FROM users').all();
  return c.json(results);
});

// 2. Add a new user
app.post('/users', async (c) => {
  const db = c.env.DB;
  const { name, role } = await c.req.json();
  
  if (!name || !role) {
    return c.json({ error: 'Name and role are required' }, 400);
  }

  const info = await db
    .prepare('INSERT INTO users (name, role) VALUES (?, ?)')
    .bind(name, role)
    .run();
    
  return c.json({ id: info.meta.last_row_id || null, name, role }, 201);
});

// 3. Get all tasks (with assigned user names)
app.get('/tasks', async (c) => {
  const db = c.env.DB;
  const { results } = await db
    .prepare(`
      SELECT t.*, u.name as assigned_user_name 
      FROM tasks t 
      LEFT JOIN users u ON t.assigned_user_id = u.id
    `)
    .all();
    
  return c.json(results);
});

// 4. Create a task
app.post('/tasks', async (c) => {
  const db = c.env.DB;
  const { title, description, deadline, assigned_user_id, priority } = await c.req.json();
  
  if (!title || !deadline) {
    return c.json({ error: 'Title and deadline are required' }, 400);
  }

  const createdDate = new Date().toISOString().split('T')[0];
  const status = 'todo';
  const userId = assigned_user_id ? Number(assigned_user_id) : null;
  const prio = priority || 'medium';

  const info = await db
    .prepare(`
      INSERT INTO tasks (title, description, created_date, deadline, status, assigned_user_id, priority)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `)
    .bind(title, description || null, createdDate, deadline, status, userId, prio)
    .run();

  return c.json({
    id: info.meta.last_row_id,
    title,
    description,
    created_date: createdDate,
    deadline,
    status,
    assigned_user_id: userId,
    priority: prio
  }, 201);
});

// 5. Update a task
app.put('/tasks/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const body = await c.req.json();
  
  const allowedKeys = ['title', 'description', 'deadline', 'status', 'assigned_user_id', 'priority'];
  const keys = Object.keys(body).filter(k => allowedKeys.includes(k));
  
  if (keys.length === 0) {
    return c.json({ error: 'No fields to update' }, 400);
  }

  const setClause = keys.map(k => `${k} = ?`).join(', ');
  const params = keys.map(k => {
    if (k === 'assigned_user_id') return body[k] ? Number(body[k]) : null;
    return body[k];
  });
  params.push(Number(id));

  await db
    .prepare(`UPDATE tasks SET ${setClause} WHERE id = ?`)
    .bind(...params)
    .run();
    
  // Fetch and return the updated task
  const updatedTask = await db
    .prepare('SELECT * FROM tasks WHERE id = ?')
    .bind(Number(id))
    .first();
    
  if (!updatedTask) {
    return c.json({ error: 'Task not found' }, 404);
  }

  return c.json(updatedTask);
});

// 6. Delete a task
app.delete('/tasks/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  
  // Start transactional batch or individual runs
  // Comments delete is cascaded or run manually
  await db.batch([
    db.prepare('DELETE FROM comments WHERE task_id = ?').bind(Number(id)),
    db.prepare('DELETE FROM tasks WHERE id = ?').bind(Number(id))
  ]);

  return c.json({ success: true, message: 'Task and comments deleted successfully' });
});

// 7. Get comments by task ID
app.get('/tasks/:id/comments', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  
  const { results } = await db
    .prepare('SELECT * FROM comments WHERE task_id = ? ORDER BY created_at ASC')
    .bind(Number(id))
    .all();
    
  return c.json(results);
});

// 8. Add a comment
app.post('/tasks/:id/comments', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const { userId, userName, comment } = await c.req.json();
  
  if (!userId || !userName || !comment) {
    return c.json({ error: 'userId, userName, and comment are required' }, 400);
  }

  const createdAt = new Date().toISOString();

  const info = await db
    .prepare(`
      INSERT INTO comments (task_id, user_id, user_name, comment, created_at)
      VALUES (?, ?, ?, ?, ?)
    `)
    .bind(Number(id), Number(userId), userName, comment, createdAt)
    .run();

  return c.json({
    id: info.meta.last_row_id,
    task_id: Number(id),
    user_id: Number(userId),
    user_name: userName,
    comment,
    created_at: createdAt
  }, 201);
});

export const onRequest = handle(app);
