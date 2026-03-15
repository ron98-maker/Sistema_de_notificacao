/**
 * Admin Panel JS
 * Gerencia envio de notificações e histórico
 */

const socket = io();

// ─── Socket status ────────────────────────────────────────────────────────────
socket.on('connect', () => {
  updateStatus(true);
  fetchHistory();
});
socket.on('disconnect', () => updateStatus(false));

// Admin também entra numa sala para receber confirmações (opcional)
socket.emit('join_room', { userId: 'admin' });

// ─── Send Notification ────────────────────────────────────────────────────────
async function sendNotification(e) {
  e.preventDefault();

  const btn = document.getElementById('submit-btn');
  const feedback = document.getElementById('feedback');

  const title = document.getElementById('title').value.trim();
  const message = document.getElementById('message').value.trim();
  const targetUser = document.getElementById('target-user').value.trim() || null;
  const priority = document.querySelector('input[name="priority"]:checked')?.value || 'info';

  if (!title || !message) {
    showFeedback('error', 'Preencha o título e a mensagem.');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Enviando...';

  try {
    const res = await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, message, priority, targetUser, sender: 'admin' })
    });

    const data = await res.json();

    if (res.ok && data.success) {
      showFeedback('success', `✓ Notificação enviada! ID: ${data.notification.id.slice(0, 8)}...`);
      document.getElementById('title').value = '';
      document.getElementById('message').value = '';
      document.getElementById('target-user').value = '';
      document.querySelector('input[name="priority"][value="info"]').checked = true;
      fetchHistory();
    } else {
      showFeedback('error', data.error || 'Erro ao enviar notificação.');
    }
  } catch (err) {
    showFeedback('error', 'Erro de conexão com o servidor.');
    console.error(err);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Enviar Notificação';
  }
}

// ─── Fetch History ────────────────────────────────────────────────────────────
async function fetchHistory() {
  try {
    const res = await fetch('/api/notifications/all');
    const data = await res.json();
    renderHistory(data.notifications || []);
    updateStats(data.notifications || []);
  } catch (err) {
    console.error('Erro ao buscar histórico:', err);
  }
}

function renderHistory(notifications) {
  const tbody = document.getElementById('history-tbody');
  if (!tbody) return;

  if (notifications.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:24px;">Nenhuma notificação enviada ainda</td></tr>`;
    return;
  }

  const ICONS = { info: 'ℹ️', alert: '⚠️', critical: '🚨' };

  tbody.innerHTML = notifications.map(n => `
    <tr>
      <td>
        <span style="display:inline-flex;align-items:center;gap:6px;">
          <span class="priority-badge ${n.priority}">${ICONS[n.priority]} ${n.priority}</span>
        </span>
      </td>
      <td class="td-title">${escHtml(n.title)}</td>
      <td style="max-width:240px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(n.message)}</td>
      <td>${n.is_broadcast ? '<span style="color:var(--success)">Todos</span>' : `<span style="font-family:var(--font-mono);font-size:0.72rem">${escHtml(n.target_user)}</span>`}</td>
      <td style="font-family:var(--font-mono);font-size:0.72rem;color:var(--info)">${n.read_count || 0}</td>
      <td style="font-family:var(--font-mono);font-size:0.72rem">${formatTime(n.created_at)}</td>
    </tr>
  `).join('');
}

function updateStats(notifications) {
  document.getElementById('stat-total').textContent = notifications.length;
  document.getElementById('stat-critical').textContent = notifications.filter(n => n.priority === 'critical').length;
  document.getElementById('stat-broadcast').textContent = notifications.filter(n => n.is_broadcast).length;
}

// ─── UI Helpers ───────────────────────────────────────────────────────────────
function updateStatus(connected) {
  const badge = document.getElementById('status-badge');
  if (!badge) return;
  badge.className = 'status-badge ' + (connected ? 'connected' : 'disconnected');
  badge.textContent = connected ? '● ONLINE' : '○ OFFLINE';
}

function showFeedback(type, message) {
  const el = document.getElementById('feedback');
  if (!el) return;
  el.className = `feedback ${type}`;
  el.textContent = message;
  setTimeout(() => { el.className = 'feedback'; }, 5000);
}

function escHtml(str) {
  return String(str || '')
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
  const form = document.getElementById('notif-form');
  if (form) form.addEventListener('submit', sendNotification);

  // Refresh automático do histórico a cada 30s
  setInterval(fetchHistory, 30000);
});
