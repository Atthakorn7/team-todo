/**
 * TeamSync ToDu - Core Application Logic
 */

// ==========================================
// STATE MANAGEMENT
// ==========================================
let state = {
  users: [],
  tasks: [],
  currentUser: null,
  activeTaskIdForComments: null,
  filters: {
    search: '',
    priority: '',
    time: ''
  }
};

// API Base URL
const API_URL = '';

// ==========================================
// DOM ELEMENTS CACHE
// ==========================================
const DOM = {
  userSelector: document.getElementById('user-selector'),
  btnOpenAddUser: document.getElementById('btn-open-add-user'),
  
  // Views
  viewManager: document.getElementById('view-manager'),
  viewMember: document.getElementById('view-member'),
  memberActiveBadge: document.getElementById('member-active-badge'),
  
  // Stats
  statTotal: document.querySelector('#stat-total .stat-number'),
  statTodo: document.querySelector('#stat-todo .stat-number'),
  statInprogress: document.querySelector('#stat-inprogress .stat-number'),
  statReview: document.querySelector('#stat-review .stat-number'),
  statDone: document.querySelector('#stat-done .stat-number'),
  statOverdue: document.querySelector('#stat-overdue .stat-number'),
  
  // Filters
  searchInput: document.getElementById('search-input'),
  filterPriority: document.getElementById('filter-priority'),
  filterTime: document.getElementById('filter-time'),
  btnClearFilters: document.getElementById('btn-clear-filters'),
  
  // Manager Panel
  managerTaskTableBody: document.getElementById('manager-task-table-body'),
  createTaskForm: document.getElementById('create-task-form'),
  taskAssigneeSelect: document.getElementById('task-assignee'),
  totalTasksBadge: document.getElementById('total-tasks-badge'),
  teamProgressContainer: document.getElementById('team-progress-container'),
  
  // Member Panel (Kanban Columns)
  columns: {
    todo: document.getElementById('cards-todo'),
    inprogress: document.getElementById('cards-inprogress'),
    review: document.getElementById('cards-review'),
    done: document.getElementById('cards-done')
  },
  counts: {
    todo: document.getElementById('count-todo'),
    inprogress: document.getElementById('count-inprogress'),
    review: document.getElementById('count-review'),
    done: document.getElementById('count-done')
  },
  
  // Modals
  modals: {
    addUser: document.getElementById('modal-add-user'),
    taskDetail: document.getElementById('modal-task-detail'),
    editTask: document.getElementById('modal-edit-task')
  },
  
  // Modal Forms & Content
  addUserForm: document.getElementById('add-user-form'),
  commentForm: document.getElementById('comment-form'),
  commentText: document.getElementById('comment-text'),
  commentsContainer: document.getElementById('comments-container'),
  
  // Edit Task Form
  editTaskForm: document.getElementById('edit-task-form'),
  editTaskId: document.getElementById('edit-task-id'),
  editTaskTitle: document.getElementById('edit-task-title'),
  editTaskDesc: document.getElementById('edit-task-desc'),
  editTaskAssignee: document.getElementById('edit-task-assignee'),
  editTaskPriority: document.getElementById('edit-task-priority'),
  editTaskDeadline: document.getElementById('edit-task-deadline'),
  editTaskStatus: document.getElementById('edit-task-status')
};

// ==========================================
// API REQUESTS
// ==========================================
async function apiRequest(endpoint, options = {}) {
  try {
    const res = await fetch(`${API_URL}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
      },
      ...options
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || `HTTP error! Status: ${res.status}`);
    }
    return await res.json();
  } catch (error) {
    console.error(`API Error on ${endpoint}:`, error);
    showNotification(error.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    throw error;
  }
}

// ==========================================
// INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  await refreshData();
});

async function refreshData() {
  try {
    // Fetch users and tasks concurrently
    const [users, tasks] = await Promise.all([
      apiRequest('/api/users'),
      apiRequest('/api/tasks')
    ]);
    
    state.users = users;
    state.tasks = tasks;
    
    // Set default user if none selected
    if (!state.currentUser && users.length > 0) {
      state.currentUser = users[0];
    }
    
    renderUserSelector();
    renderTeamAssigneeDropdowns();
    updateUI();
  } catch (err) {
    console.error('Failed to load initial data:', err);
  }
}

// ==========================================
// RENDERERS
// ==========================================

// Render User Selector Dropdown
function renderUserSelector() {
  const selectedId = state.currentUser ? state.currentUser.id : '';
  DOM.userSelector.innerHTML = state.users.map(u => 
    `<option value="${u.id}" ${u.id == selectedId ? 'selected' : ''}>
      ${u.role === 'manager' ? '👑 [หัวหน้า] ' : '👤 [ทีมงาน] '} ${u.name}
    </option>`
  ).join('');
}

// Render Assignee Select Inputs (both Create and Edit task forms)
function renderTeamAssigneeDropdowns() {
  const membersOnly = state.users.filter(u => u.role === 'member');
  
  const optionsHtml = membersOnly.map(u => 
    `<option value="${u.id}">${u.name}</option>`
  ).join('');
  
  DOM.taskAssigneeSelect.innerHTML = `<option value="" disabled selected>-- เลือกพนักงาน --</option>` + optionsHtml;
  DOM.editTaskAssignee.innerHTML = optionsHtml;
}

// Main UI Update Orchestrator
function updateUI() {
  if (!state.currentUser) return;
  
  // Switch Views
  if (state.currentUser.role === 'manager') {
    DOM.viewManager.classList.add('active');
    DOM.viewMember.classList.remove('active');
  } else {
    DOM.viewManager.classList.remove('active');
    DOM.viewMember.classList.add('active');
    DOM.memberActiveBadge.innerHTML = `<i class="fa-solid fa-user"></i> ${state.currentUser.name}`;
  }
  
  // Process tasks with filters
  const filteredTasks = getFilteredTasks();
  
  // Render views & stats
  renderStats(filteredTasks);
  
  if (state.currentUser.role === 'manager') {
    renderManagerView(filteredTasks);
  } else {
    renderMemberKanban(filteredTasks);
  }
}

// Get filtered tasks depending on current role and filter settings
function getFilteredTasks() {
  let result = [...state.tasks];
  
  // If Member, only see their own tasks
  if (state.currentUser.role === 'member') {
    result = result.filter(t => Number(t.assigned_user_id) === Number(state.currentUser.id));
  }
  
  // Filter by Search Query
  if (state.filters.search) {
    const q = state.filters.search.toLowerCase();
    result = result.filter(t => 
      t.title.toLowerCase().includes(q) || 
      (t.description && t.description.toLowerCase().includes(q))
    );
  }
  
  // Filter by Priority
  if (state.filters.priority) {
    result = result.filter(t => t.priority === state.filters.priority);
  }
  
  // Filter by Time/Deadline
  if (state.filters.time) {
    const todayStr = new Date().toISOString().split('T')[0];
    const today = new Date(todayStr);
    
    if (state.filters.time === 'today') {
      result = result.filter(t => t.deadline === todayStr && t.status !== 'done');
    } else if (state.filters.time === 'week') {
      const endOfWeek = new Date(today);
      endOfWeek.setDate(today.getDate() + 7);
      result = result.filter(t => {
        const d = new Date(t.deadline);
        return d >= today && d <= endOfWeek && t.status !== 'done';
      });
    } else if (state.filters.time === 'overdue') {
      result = result.filter(t => {
        const d = new Date(t.deadline);
        return d < today && t.status !== 'done';
      });
    }
  }
  
  return result;
}

// Calculate and render stats numbers
function renderStats(filteredTasks) {
  const todayStr = new Date().toISOString().split('T')[0];
  const today = new Date(todayStr);
  
  // For statistics, we show numbers based on what the user is currently allowed to see (filtered or unfiltered for their role)
  // Let's base stats on the role's total tasks (independent of search filters, so they see total state, but filtered status works too. Let's make it reflect the current list for consistency)
  let baseTasks = [...state.tasks];
  if (state.currentUser.role === 'member') {
    baseTasks = baseTasks.filter(t => Number(t.assigned_user_id) === Number(state.currentUser.id));
  }
  
  const total = baseTasks.length;
  const todo = baseTasks.filter(t => t.status === 'todo').length;
  const inprogress = baseTasks.filter(t => t.status === 'inprogress').length;
  const review = baseTasks.filter(t => t.status === 'review').length;
  const done = baseTasks.filter(t => t.status === 'done').length;
  const overdue = baseTasks.filter(t => {
    const d = new Date(t.deadline);
    return d < today && t.status !== 'done';
  }).length;
  
  DOM.statTotal.textContent = total;
  DOM.statTodo.textContent = todo;
  DOM.statInprogress.textContent = inprogress;
  DOM.statReview.textContent = review;
  DOM.statDone.textContent = done;
  DOM.statOverdue.textContent = overdue;
  
  // Highlight overdue box if greater than 0
  const overdueCard = document.getElementById('stat-overdue');
  if (overdue > 0) {
    overdueCard.style.boxShadow = '0 0 15px rgba(239, 68, 68, 0.3)';
    overdueCard.style.borderColor = 'rgba(239, 68, 68, 0.4)';
  } else {
    overdueCard.style.boxShadow = '';
    overdueCard.style.borderColor = '';
  }
}

// Render Manager Dashboard View
function renderManagerView(filteredTasks) {
  DOM.totalTasksBadge.textContent = `${filteredTasks.length} งาน`;
  
  // 1. Render All Tasks Table
  if (filteredTasks.length === 0) {
    DOM.managerTaskTableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-muted); padding: 40px 0;">
          <i class="fa-solid fa-clipboard-list" style="font-size: 32px; margin-bottom: 8px; display: block;"></i>
          ไม่มีรายการงานที่ตรงกับการค้นหาหรือตัวกรอง
        </td>
      </tr>
    `;
  } else {
    const todayStr = new Date().toISOString().split('T')[0];
    DOM.managerTaskTableBody.innerHTML = filteredTasks.map(task => {
      const isOverdue = new Date(task.deadline) < new Date(todayStr) && task.status !== 'done';
      const isDueToday = task.deadline === todayStr && task.status !== 'done';
      
      const deadlineClass = isOverdue ? 'deadline overdue' : (isDueToday ? 'deadline today' : 'deadline');
      const formattedDeadline = formatDateString(task.deadline);
      const formattedCreated = formatDateString(task.created_date);
      
      const avatarName = task.assigned_user_name ? task.assigned_user_name.substring(0, 2) : '??';
      
      return `
        <tr data-task-id="${task.id}">
          <td>
            <div class="task-cell-title">
              <a href="#" class="title-text view-task-details-link" data-id="${task.id}">${escapeHtml(task.title)}</a>
              <span class="title-desc">${escapeHtml(task.description || 'ไม่มีรายละเอียด')}</span>
            </div>
          </td>
          <td>
            <div class="task-cell-assignee">
              <div class="avatar" title="${escapeHtml(task.assigned_user_name || 'ไม่ได้มอบหมาย')}">${avatarName}</div>
              <span>${escapeHtml(task.assigned_user_name || 'ไม่มีผู้รับผิดชอบ')}</span>
            </div>
          </td>
          <td>
            <div class="task-cell-dates">
              <span class="created">สร้างเมื่อ: ${formattedCreated}</span>
              <span class="${deadlineClass}">ส่ง: ${formattedDeadline} ${isOverdue ? '⚠️ เลยกำหนด' : ''}</span>
            </div>
          </td>
          <td>
            <span class="prio-badge ${task.priority}">${task.priority === 'high' ? 'สูง' : task.priority === 'medium' ? 'กลาง' : 'ต่ำ'}</span>
          </td>
          <td>
            <div class="status-select-wrapper">
              <select class="status-select ${task.status}" onchange="changeTaskStatus(${task.id}, this.value)">
                <option value="todo" ${task.status === 'todo' ? 'selected' : ''}>ยังไม่เริ่ม</option>
                <option value="inprogress" ${task.status === 'inprogress' ? 'selected' : ''}>กำลังทำ</option>
                <option value="review" ${task.status === 'review' ? 'selected' : ''}>รอตรวจ</option>
                <option value="done" ${task.status === 'done' ? 'selected' : ''}>เสร็จสิ้น</option>
              </select>
            </div>
          </td>
          <td>
            <div class="action-buttons">
              <button class="btn btn-icon btn-sm btn-edit-task" data-id="${task.id}" title="แก้ไขงาน"><i class="fa-solid fa-pen"></i></button>
              <button class="btn btn-danger btn-sm" onclick="deleteTask(${task.id})" title="ลบงาน"><i class="fa-solid fa-trash"></i></button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
    
    // Attach click listeners to view detail links
    document.querySelectorAll('.view-task-details-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        openTaskDetailModal(e.target.dataset.id);
      });
    });
    
    // Attach edit button listeners
    document.querySelectorAll('.btn-edit-task').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const btnNode = e.target.closest('.btn-edit-task');
        openEditTaskModal(btnNode.dataset.id);
      });
    });
  }
  
  // 2. Render Team Progress Card
  const members = state.users.filter(u => u.role === 'member');
  if (members.length === 0) {
    DOM.teamProgressContainer.innerHTML = `<p style="color: var(--text-muted); font-size: 13px;">ยังไม่มีสมาชิกทีมร่วมในระบบ</p>`;
  } else {
    DOM.teamProgressContainer.innerHTML = members.map(member => {
      const memberTasks = state.tasks.filter(t => Number(t.assigned_user_id) === Number(member.id));
      const totalCount = memberTasks.length;
      const doneCount = memberTasks.filter(t => t.status === 'done').length;
      
      const percent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
      
      return `
        <div class="team-member-progress-card">
          <div class="member-info-header">
            <div class="member-details">
              <div class="avatar">${member.name.substring(0, 2)}</div>
              <span>${escapeHtml(member.name)}</span>
            </div>
            <span class="member-tasks-count">งานเสร็จแล้ว ${doneCount}/${totalCount} งาน</span>
          </div>
          <div class="progress-bar-container">
            <div class="progress-bar">
              <div class="progress-fill" style="width: ${percent}%"></div>
            </div>
            <span>${percent}%</span>
          </div>
        </div>
      `;
    }).join('');
  }
}

// Render Member Kanban Board View
function renderMemberKanban(filteredTasks) {
  // Clear columns
  Object.keys(DOM.columns).forEach(status => {
    DOM.columns[status].innerHTML = '';
  });
  
  const todayStr = new Date().toISOString().split('T')[0];
  
  // Filter task counts per status
  const counts = { todo: 0, inprogress: 0, review: 0, done: 0 };
  
  filteredTasks.forEach(task => {
    counts[task.status]++;
    
    const isOverdue = new Date(task.deadline) < new Date(todayStr) && task.status !== 'done';
    const isDueToday = task.deadline === todayStr && task.status !== 'done';
    
    const deadlineClass = isOverdue ? 'card-date overdue' : (isDueToday ? 'card-date today' : 'card-date');
    const formattedDeadline = formatDateString(task.deadline);
    
    // Quick move button labels depending on current status
    let moveControls = '';
    if (task.status === 'todo') {
      moveControls = `<button class="btn-card-nav" onclick="changeTaskStatus(${task.id}, 'inprogress')" title="ย้ายไป กำลังทำ">กำลังทำ <i class="fa-solid fa-angle-right"></i></button>`;
    } else if (task.status === 'inprogress') {
      moveControls = `
        <button class="btn-card-nav" onclick="changeTaskStatus(${task.id}, 'todo')" title="ย้ายกลับ ยังไม่เริ่ม"><i class="fa-solid fa-angle-left"></i> ย้อนกลับ</button>
        <button class="btn-card-nav" onclick="changeTaskStatus(${task.id}, 'review')" title="ย้ายไป รอตรวจ">ส่งตรวจ <i class="fa-solid fa-angle-right"></i></button>
      `;
    } else if (task.status === 'review') {
      moveControls = `
        <button class="btn-card-nav" onclick="changeTaskStatus(${task.id}, 'inprogress')" title="ย้ายกลับ กำลังทำ"><i class="fa-solid fa-angle-left"></i> ย้อนกลับ</button>
        <button class="btn-card-nav" onclick="changeTaskStatus(${task.id}, 'done')" title="ย้ายไป เสร็จสิ้น">เสร็จแล้ว <i class="fa-solid fa-angle-right"></i></button>
      `;
    } else if (task.status === 'done') {
      moveControls = `<button class="btn-card-nav" onclick="changeTaskStatus(${task.id}, 'review')" title="ย้ายกลับ รอตรวจ"><i class="fa-solid fa-angle-left"></i> ตรวจสอบใหม่</button>`;
    }
    
    const card = document.createElement('div');
    card.className = 'kanban-card';
    card.draggable = true;
    card.dataset.id = task.id;
    card.setAttribute('ondragstart', 'drag(event)');
    card.setAttribute('ondragend', 'dragEnd(event)');
    
    card.innerHTML = `
      <div class="card-top">
        <span class="prio-badge ${task.priority}">${task.priority === 'high' ? 'สูง' : task.priority === 'medium' ? 'กลาง' : 'ต่ำ'}</span>
        <button class="btn-icon btn-sm btn-view-card" data-id="${task.id}" title="เปิดดูรายละเอียดและพูดคุย"><i class="fa-regular fa-comment-dots"></i></button>
      </div>
      <div class="card-title">${escapeHtml(task.title)}</div>
      <div class="card-desc">${escapeHtml(task.description || 'ไม่มีรายละเอียด')}</div>
      <div class="card-bottom">
        <div class="${deadlineClass}">
          <i class="fa-regular fa-calendar-check"></i> 
          <span>${formattedDeadline}</span>
        </div>
        <div class="card-quick-actions">
          ${moveControls}
        </div>
      </div>
    `;
    
    // Clicking card (except buttons) opens details
    card.addEventListener('click', (e) => {
      if (!e.target.closest('button') && !e.target.closest('a')) {
        openTaskDetailModal(task.id);
      }
    });
    
    // Add view button action
    card.querySelector('.btn-view-card').addEventListener('click', (e) => {
      e.stopPropagation();
      openTaskDetailModal(task.id);
    });
    
    DOM.columns[task.status].appendChild(card);
  });
  
  // Update column task counters
  Object.keys(counts).forEach(status => {
    DOM.counts[status].textContent = counts[status];
    
    // Show empty placeholder inside kanban cards if empty
    if (counts[status] === 0) {
      DOM.columns[status].innerHTML = `
        <div style="border: 2px dashed rgba(255,255,255,0.03); border-radius: 12px; height: 100px; display: flex; align-items: center; justify-content: center; color: var(--text-muted); font-size: 12px; font-style: italic;">
          ว่างเปล่า
        </div>
      `;
    }
  });
}

// ==========================================
// KANBAN DRAG AND DROP HANDLERS (GLOBAL SCOPE)
// ==========================================
window.allowDrop = function(e) {
  e.preventDefault();
  const columnContainer = e.target.closest('.kanban-cards');
  if (columnContainer) {
    columnContainer.classList.add('drag-over');
  }
};

window.drag = function(e) {
  e.dataTransfer.setData('text/plain', e.target.dataset.id);
  e.target.classList.add('dragging');
};

window.dragEnd = function(e) {
  e.target.classList.remove('dragging');
  // Remove drag-over styling from all columns
  document.querySelectorAll('.kanban-cards').forEach(col => {
    col.classList.remove('drag-over');
  });
};

// Handle Card Drop Event
window.drop = async function(e, status) {
  e.preventDefault();
  
  // Remove drag-over styling
  const columnContainer = e.target.closest('.kanban-cards');
  if (columnContainer) {
    columnContainer.classList.remove('drag-over');
  }
  
  const id = e.dataTransfer.getData('text/plain');
  if (!id) return;
  
  // Optimistic UI Update locally
  const task = state.tasks.find(t => t.id == id);
  if (task && task.status !== status) {
    const oldStatus = task.status;
    task.status = status;
    updateUI();
    
    try {
      // API call to persist the change
      await apiRequest(`/api/tasks/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      });
      showNotification('อัปเดตสถานะงานสำเร็จ', 'success');
    } catch (err) {
      // Revert if API failed
      task.status = oldStatus;
      updateUI();
      showNotification('อัปเดตสถานะงานบนเซิร์ฟเวอร์ล้มเหลว', 'error');
    }
  }
};

// Change task status via select dropdown or button controls
window.changeTaskStatus = async function(taskId, status) {
  const task = state.tasks.find(t => t.id == taskId);
  if (task) {
    const oldStatus = task.status;
    task.status = status;
    updateUI();
    
    try {
      await apiRequest(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      });
      showNotification('อัปเดตสถานะงานสำเร็จ', 'success');
    } catch (err) {
      task.status = oldStatus;
      updateUI();
      showNotification('อัปเดตสถานะงานล้มเหลว', 'error');
    }
  }
};

// ==========================================
// TASK & USER ACTION FUNCTIONS
// ==========================================
async function deleteTask(id) {
  if (confirm('คุณแน่ใจหรือไม่ที่จะลบงานนี้อย่างถาวร?')) {
    const oldTasks = [...state.tasks];
    // Optimistic delete
    state.tasks = state.tasks.filter(t => t.id != id);
    updateUI();
    
    try {
      await apiRequest(`/api/tasks/${id}`, { method: 'DELETE' });
      showNotification('ลบงานสำเร็จแล้ว', 'success');
    } catch (err) {
      state.tasks = oldTasks;
      updateUI();
    }
  }
}

// ==========================================
// MODAL WORKFLOWS
// ==========================================

// 1. Task Detail Modal (with Comments)
async function openTaskDetailModal(taskId) {
  const task = state.tasks.find(t => t.id == taskId);
  if (!task) return;
  
  state.activeTaskIdForComments = taskId;
  
  DOM.detailTitle.textContent = task.title;
  DOM.detailDesc.textContent = task.description || 'ไม่มีรายละเอียดสำหรับงานนี้';
  DOM.detailCreated.textContent = formatDateString(task.created_date);
  DOM.detailDeadline.textContent = formatDateString(task.deadline);
  DOM.detailAssignee.textContent = task.assigned_user_name || 'ไม่มีผู้รับผิดชอบ';
  
  // Detail status select dropdown
  const statusLabelMap = { todo: 'ยังไม่เริ่ม', inprogress: 'กำลังทำ', review: 'รอตรวจ', done: 'เสร็จสิ้น' };
  DOM.detailStatusContainer.innerHTML = `
    <select class="status-select ${task.status}" id="detail-status-select" onchange="handleDetailStatusChange(${task.id}, this.value)">
      ${Object.keys(statusLabelMap).map(s => `<option value="${s}" ${task.status === s ? 'selected' : ''}>${statusLabelMap[s]}</option>`).join('')}
    </select>
  `;
  
  // Set priority badge
  DOM.detailPriorityBadge.className = `badge prio-badge ${task.priority}`;
  DOM.detailPriorityBadge.textContent = task.priority === 'high' ? 'สูง' : task.priority === 'medium' ? 'กลาง' : 'ต่ำ';
  
  // Load and render comments
  await loadAndRenderComments(taskId);
  
  openModal(DOM.modals.taskDetail);
}

async function handleDetailStatusChange(taskId, newStatus) {
  await changeTaskStatus(taskId, newStatus);
  // Re-style status selector class
  const detailStatusSelect = document.getElementById('detail-status-select');
  if (detailStatusSelect) {
    detailStatusSelect.className = `status-select ${newStatus}`;
  }
}

async function loadAndRenderComments(taskId) {
  DOM.commentsContainer.innerHTML = `<p style="text-align: center; padding: 20px; color: var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> กำลังโหลดความคิดเห็น...</p>`;
  try {
    const comments = await apiRequest(`/api/tasks/${taskId}/comments`);
    if (comments.length === 0) {
      DOM.commentsContainer.innerHTML = `<p class="comment-empty">ยังไม่มีการแสดงความเห็นสำหรับงานนี้</p>`;
    } else {
      DOM.commentsContainer.innerHTML = comments.map(c => `
        <div class="comment-card">
          <div class="comment-card-header">
            <span class="comment-user"><i class="fa-solid fa-user-circle"></i> ${escapeHtml(c.user_name)}</span>
            <span class="comment-time">${formatDateTimeString(c.created_at)}</span>
          </div>
          <div class="comment-body">${escapeHtml(c.comment)}</div>
        </div>
      `).join('');
    }
    // Scroll to bottom of comments list
    DOM.commentsContainer.scrollTop = DOM.commentsContainer.scrollHeight;
  } catch (err) {
    DOM.commentsContainer.innerHTML = `<p style="color: var(--color-overdue); text-align: center; padding: 20px;">โหลดการอัปเดตล้มเหลว</p>`;
  }
}

// 2. Edit Task Modal (For Manager)
function openEditTaskModal(taskId) {
  const task = state.tasks.find(t => t.id == taskId);
  if (!task) return;
  
  DOM.editTaskId.value = task.id;
  DOM.editTaskTitle.value = task.title;
  DOM.editTaskDesc.value = task.description || '';
  DOM.editTaskAssignee.value = task.assigned_user_id || '';
  DOM.editTaskPriority.value = task.priority;
  DOM.editTaskDeadline.value = task.deadline;
  DOM.editTaskStatus.value = task.status;
  
  openModal(DOM.modals.editTask);
}

// Modal helper controls
function openModal(modalEl) {
  modalEl.classList.add('active');
}
function closeModal(modalEl) {
  modalEl.classList.remove('active');
}

// ==========================================
// EVENT LISTENERS SETUP
// ==========================================
function setupEventListeners() {
  
  // User Simulator Selector
  DOM.userSelector.addEventListener('change', (e) => {
    const userId = e.target.value;
    const user = state.users.find(u => u.id == userId);
    if (user) {
      state.currentUser = user;
      updateUI();
      showNotification(`สลับผู้ใช้งานเป็น: ${user.name}`, 'info');
    }
  });
  
  // Open Add User Modal
  DOM.btnOpenAddUser.addEventListener('click', () => {
    openModal(DOM.modals.addUser);
  });
  
  // Submit Add User Form
  DOM.addUserForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('new-user-name').value.trim();
    const role = document.getElementById('new-user-role').value;
    
    if (!name) return;
    
    try {
      const newUser = await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({ name, role })
      });
      
      closeModal(DOM.modals.addUser);
      DOM.addUserForm.reset();
      
      showNotification(`เพิ่มสมาชิก '${newUser.name}' สำเร็จ`, 'success');
      await refreshData();
      
      // Auto select the new user if they were added
      state.currentUser = state.users.find(u => u.id == newUser.id) || state.currentUser;
      DOM.userSelector.value = newUser.id;
      updateUI();
    } catch (err) {
      console.error(err);
    }
  });

  // Submit Create Task Form (Manager View)
  DOM.createTaskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('task-title').value.trim();
    const description = document.getElementById('task-desc').value.trim();
    const assigned_user_id = DOM.taskAssigneeSelect.value;
    const priority = document.getElementById('task-priority').value;
    const deadline = document.getElementById('task-deadline').value;
    
    if (!title || !deadline || !assigned_user_id) {
      showNotification('กรุณากรอกข้อมูลที่สำคัญให้ครบถ้วน', 'warning');
      return;
    }
    
    try {
      const newTask = await apiRequest('/api/tasks', {
        method: 'POST',
        body: JSON.stringify({ title, description, deadline, assigned_user_id, priority })
      });
      
      DOM.createTaskForm.reset();
      showNotification('มอบหมายงานใหม่ให้ทีมงานสำเร็จ', 'success');
      await refreshData();
    } catch (err) {
      console.error(err);
    }
  });
  
  // Submit Edit Task Form (Manager View)
  DOM.editTaskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = DOM.editTaskId.value;
    const title = DOM.editTaskTitle.value.trim();
    const description = DOM.editTaskDesc.value.trim();
    const assigned_user_id = DOM.editTaskAssignee.value;
    const priority = DOM.editTaskPriority.value;
    const deadline = DOM.editTaskDeadline.value;
    const status = DOM.editTaskStatus.value;
    
    try {
      await apiRequest(`/api/tasks/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ title, description, assigned_user_id, priority, deadline, status })
      });
      
      closeModal(DOM.modals.editTask);
      showNotification('แก้ไขข้อมูลงานสำเร็จ', 'success');
      await refreshData();
    } catch (err) {
      console.error(err);
    }
  });
  
  // Submit Comment Form
  DOM.commentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const comment = DOM.commentText.value.trim();
    if (!comment || !state.activeTaskIdForComments) return;
    
    try {
      await apiRequest(`/api/tasks/${state.activeTaskIdForComments}/comments`, {
        method: 'POST',
        body: JSON.stringify({
          userId: state.currentUser.id,
          userName: state.currentUser.name,
          comment
        })
      });
      
      DOM.commentText.value = '';
      await loadAndRenderComments(state.activeTaskIdForComments);
    } catch (err) {
      console.error(err);
    }
  });
  
  // Filter Inputs (Search & Selects)
  DOM.searchInput.addEventListener('input', (e) => {
    state.filters.search = e.target.value;
    updateUI();
  });
  
  DOM.filterPriority.addEventListener('change', (e) => {
    state.filters.priority = e.target.value;
    updateUI();
  });
  
  DOM.filterTime.addEventListener('change', (e) => {
    state.filters.time = e.target.value;
    updateUI();
  });
  
  // Clear Filters
  DOM.btnClearFilters.addEventListener('click', () => {
    DOM.searchInput.value = '';
    DOM.filterPriority.value = '';
    DOM.filterTime.value = '';
    
    state.filters.search = '';
    state.filters.priority = '';
    state.filters.time = '';
    
    updateUI();
    showNotification('ล้างการกรองข้อมูลแล้ว', 'info');
  });
  
  // Setup Modal Closing Listeners
  document.querySelectorAll('.modal-close, .modal-close-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const modalId = btn.dataset.modal;
      const modal = document.getElementById(modalId);
      if (modal) {
        closeModal(modal);
        if (modalId === 'modal-task-detail') {
          state.activeTaskIdForComments = null;
        }
      }
    });
  });
  
  // Close modal when clicking on dark backdrop
  window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
      closeModal(e.target);
      if (e.target.id === 'modal-task-detail') {
        state.activeTaskIdForComments = null;
      }
    }
  });
}

// ==========================================
// HELPER UTILITIES
// ==========================================

// Format Date YYYY-MM-DD to beautiful Thai/friendly format
function formatDateString(dateStr) {
  if (!dateStr) return '';
  const months = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  
  const day = d.getDate();
  const month = months[d.getMonth()];
  const year = d.getFullYear() + 543; // Buddhist Era
  return `${day} ${month} ${year.toString().substring(2)}`;
}

// Format ISO string to date and time
function formatDateTimeString(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return isoStr;
  
  const time = d.toTimeString().split(' ')[0].substring(0, 5); // HH:MM
  return `${formatDateString(isoStr)} เวลา ${time} น.`;
}

// Escapes raw HTML to prevent XSS
function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Visual feedback notification system (Floating toast)
function showNotification(message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'fa-info-circle';
  if (type === 'success') icon = 'fa-check-circle';
  else if (type === 'error') icon = 'fa-times-circle';
  else if (type === 'warning') icon = 'fa-exclamation-triangle';
  
  toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
  
  // Inject notification styles if not present (inline injection for ease)
  if (!document.getElementById('toast-styles')) {
    const style = document.createElement('style');
    style.id = 'toast-styles';
    style.textContent = `
      .toast-container {
        position: fixed;
        bottom: 24px;
        right: 24px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        z-index: 10001;
      }
      .toast {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 12px 20px;
        border-radius: 8px;
        color: white;
        font-size: 13px;
        font-weight: 600;
        box-shadow: 0 4px 15px rgba(0,0,0,0.3);
        animation: toastIn 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        min-width: 250px;
        border: 1px solid rgba(255,255,255,0.1);
      }
      .toast-info { background: #3b82f6; }
      .toast-success { background: #10b981; }
      .toast-warning { background: #f59e0b; }
      .toast-error { background: #ef4444; }
      
      @keyframes toastIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
      @keyframes toastOut {
        to { transform: translateX(100%); opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }
  
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  
  container.appendChild(toast);
  
  // Remove after 3 seconds
  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s forwards';
    setTimeout(() => {
      toast.remove();
      if (container.children.length === 0) {
        container.remove();
      }
    }, 300);
  }, 3000);
}
