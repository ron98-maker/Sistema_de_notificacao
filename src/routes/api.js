const express = require('express');
const router = express.Router();
const Notification = require('../models/notification');

/**
 * POST /api/notifications
 * Admin envia uma nova notificação
 */
router.post('/notifications', (req, res) => {
  const { title, message, priority, targetUser, sender } = req.body;

  if (!title || !message) {
    return res.status(400).json({ error: 'title e message são obrigatórios' });
  }

  const validPriorities = ['info', 'alert', 'critical'];
  if (priority && !validPriorities.includes(priority)) {
    return res.status(400).json({ error: 'priority deve ser: info, alert ou critical' });
  }

  try {
    const notification = Notification.create({
      title,
      message,
      priority: priority || 'info',
      targetUser: targetUser || null,
      sender: sender || 'admin'
    });

    // Emite via Socket.IO (io é injetado pelo server.js)
    const io = req.app.get('io');

    if (notification.is_broadcast) {
      // Envia para todos os clientes conectados
      io.emit('notification', notification);
    } else {
      // Envia apenas para o usuário específico (sala do usuário)
      io.to(`user:${notification.target_user}`).emit('notification', notification);
    }

    res.status(201).json({ success: true, notification });
  } catch (err) {
    console.error('Erro ao criar notificação:', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

/**
 * GET /api/notifications
 * Retorna notificações do usuário (query param: userId)
 */
router.get('/notifications', (req, res) => {
  const { userId } = req.query;

  if (!userId) {
    return res.status(400).json({ error: 'userId é obrigatório' });
  }

  try {
    const notifications = Notification.findForUser(userId);
    const unreadCount = Notification.countUnread(userId);
    res.json({ notifications, unreadCount });
  } catch (err) {
    console.error('Erro ao buscar notificações:', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

/**
 * GET /api/notifications/all
 * Lista todas as notificações (painel admin)
 */
router.get('/notifications/all', (req, res) => {
  try {
    const notifications = Notification.findAll();
    res.json({ notifications });
  } catch (err) {
    console.error('Erro ao listar notificações:', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

/**
 * PATCH /api/notifications/:id/read
 * Marca notificação como lida
 */
router.patch('/notifications/:id/read', (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: 'userId é obrigatório' });
  }

  try {
    Notification.markAsRead(id, userId);

    // Notifica o cliente sobre a atualização do contador
    const io = req.app.get('io');
    const unreadCount = Notification.countUnread(userId);
    io.to(`user:${userId}`).emit('unread_count', { count: unreadCount });

    res.json({ success: true, unreadCount });
  } catch (err) {
    console.error('Erro ao marcar como lida:', err);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
