/**
 * RealTime Notification System — Client JS
 * Gerencia conexão Socket.IO e renderização de notificações
 */

// ─── Config ──────────────────────────────────────────────────────────────────
const socket = io();

// Gera ou recupera userId persistente
let userId = localStorage.getItem('notif_user_id');
if (!userId) {
  userId = 'user_' + Math.random().toString(36).substr(2, 8);
  localStorage.setItem('notif_user_id', userId);
}

// ─── State ───────────────────────────────────────────────────────────────────
let notifications = [];
let filter = 'all'; // 'all' | 'unread' | 'info' | 'alert' | 'critical'

// ─── Audio (beep para crítico) ───────────────────────────────────────────────
function playAlert() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
  } catch (e) { /* silencioso se não suportado */ }
}

// ─── Socket Events ────────────────────────────────────────────────────────────
socket.on('connect', () => {
  updateStatus(true);
  socket.emit('join_room', { userId });
  fetchNotifications();
});

socket.on('disconnect', () => updateStatus(false));

socket.on('room_joined', ({ userId: uid }) => {
  console.log(`[Socket] Sala do usuário ${uid} confirmada`);
});

socket.on('notification', (notification) => {
  // Adiciona ao topo da lista
  notifications.unshift({ ...notification, is_read: 0 });
  updateUI();
  showToast(notification);

  if (notification.priority === 'critical') {
    playAlert();
  }
});

socket.on('unread_count', ({ count }) => {
  updateUnreadBadge(count);
});

// ─── API ──────────────────────────────────────────────────────────────────────
async function fetchNotifications() {
  try {
    const res = await fetch(`/api/notifications?userId=${encodeURIComponent(userId)}`);
    const data = await res.json();
    notifications = data.notifications || [];
    updateUI();
    updateUnreadBadge(data.unreadCount || 0);
  } catch (err) {
    console.error('Erro ao buscar notificações:', err);
  }
}

async function markAsRead(notificationId) {
  try {
    const res = await fetch(`/api/notifications/${notificationId}/read`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    });
    const data = await res.json();

    // Atualiza localmente
    const notif = notifications.find(n => n.id === notificationId);
    if (notif) notif.is_read = 1;

    updateUI();
    updateUnreadBadge(data.unreadCount || 0);
  } catch (err) {
    console.error('Erro ao marcar como lida:', err);
  }
}

async function markAllAsRead() {
  const unread = notifications.filter(n => !n.is_read);
  for (const n of unread) {
    await markAsRead(n.id);
  }
}

// ─── UI Helpers ───────────────────────────────────────────────────────────────
function updateStatus(connected) {
  const badge = document.getElementById('status-badge');
  if (!badge) return;
  badge.className = 'status-badge ' + (connected ? 'connected' : 'disconnected');
  badge.textContent = connected ? '● ONLINE' : '○ OFFLINE';
}

function updateUnreadBadge(count) {
  const el = document.getElementById('unread-count');
  if (el) el.textContent = count;

  // Atualiza título da aba
  document.title = count > 0
    ? `(${count}) Notificações`
    : 'Notification System';
}

function updateUI() {
  renderSidebarStats();
  renderNotificationsList();
}

function renderSidebarStats() {
  const totalEl = document.getElementById('total-count');
  const unreadEl = document.getElementById('unread-count');

  const total = notifications.length;
  const unread = notifications.filter(n => !n.is_read).length;

  if (totalEl) totalEl.textContent = total;
  if (unreadEl) unreadEl.textContent = unread;
}

function getFilteredNotifications() {
  switch (filter) {
    case 'unread': return notifications.filter(n => !n.is_read);
    case 'info':
    case 'alert':
    case 'critical': return notifications.filter(n => n.priority === filter);
    default: return notifications;
  }
}

function renderNotificationsList() {
  const list = document.getElementById('notifications-list');
  if (!list) return;

  const filtered = getFilteredNotifications();

  if (filtered.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="icon">🔔</div>
        <div>Nenhuma notificação</div>
      </div>`;
    return;
  }

  list.innerHTML = filtered.map(n => `
    <div class="notif-card ${n.priority} ${n.is_read ? 'read' : 'unread'}"
         onclick="handleNotifClick('${n.id}')">
      <div class="notif-header">
        <div class="notif-title">${escHtml(n.title)}</div>
        <span class="priority-badge ${n.priority}">${n.priority}</span>
      </div>
      <div class="notif-message">${escHtml(n.message)}</div>
      <div class="notif-time">${formatTime(n.created_at)}</div>
    </div>
  `).join('');
}

function handleNotifClick(notificationId) {
  const notif = notifications.find(n => n.id === notificationId);
  if (notif && !notif.is_read) {
    markAsRead(notificationId);
  }
}

// ─── Toast ────────────────────────────────────────────────────────────────────
const ICONS = { info: 'ℹ️', alert: '⚠️', critical: '🚨' };

function showToast(notification) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const id = 'toast_' + Date.now();
  const toast = document.createElement('div');
  toast.id = id;
  toast.className = `toast ${notification.priority}`;
  toast.innerHTML = `
    <div class="toast-icon">${ICONS[notification.priority] || 'ℹ️'}</div>
    <div class="toast-body">
      <div class="toast-title">${escHtml(notification.title)}</div>
      <div class="toast-message">${escHtml(notification.message)}</div>
    </div>
    <button class="toast-close" onclick="dismissToast('${id}')">✕</button>
  `;

  container.appendChild(toast);

  // Auto-dismiss
  const delay = notification.priority === 'critical' ? 8000 : 5000;
  setTimeout(() => dismissToast(id), delay);
}

function dismissToast(id) {
  const toast = document.getElementById(id);
  if (!toast) return;
  toast.classList.add('hiding');
  setTimeout(() => toast.remove(), 260);
}

// ─── Filter Buttons ───────────────────────────────────────────────────────────
function setFilter(f) {
  filter = f;
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === f);
  });
  renderNotificationsList();
}

// ─── Utils ────────────────────────────────────────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + (dateStr.endsWith('Z') ? '' : 'Z'));
  return d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Preenche info do usuário
  const userNameEl = document.getElementById('user-name');
  const userIdEl = document.getElementById('user-id');
  const userAvatarEl = document.getElementById('user-avatar');

  if (userNameEl) userNameEl.textContent = userId.replace('user_', 'User ');
  if (userIdEl) userIdEl.textContent = userId;
  if (userAvatarEl) userAvatarEl.textContent = userId.slice(-2).toUpperCase();

  // Botão marcar todos como lidos
  const markAllBtn = document.getElementById('mark-all-btn');
  if (markAllBtn) markAllBtn.onclick = markAllAsRead;

  // Botões de filtro
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => setFilter(btn.dataset.filter));
  });
});
