const db = require('./database');
const { v4: uuidv4 } = require('uuid');

const Notification = {
  /**
   * Cria uma nova notificação no banco
   */
  create({ title, message, priority = 'info', targetUser = null, sender = 'admin' }) {
    const id = uuidv4();
    const isBroadcast = targetUser ? 0 : 1;

    const stmt = db.prepare(`
      INSERT INTO notifications (id, title, message, priority, target_user, is_broadcast, sender)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(id, title, message, priority, targetUser, isBroadcast, sender);

    return this.findById(id);
  },

  /**
   * Busca notificação por ID
   */
  findById(id) {
    return db.prepare('SELECT * FROM notifications WHERE id = ?').get(id);
  },

  /**
   * Lista todas as notificações relevantes para um usuário
   */
  findForUser(userId) {
    return db.prepare(`
      SELECT 
        n.*,
        CASE WHEN nr.notification_id IS NOT NULL THEN 1 ELSE 0 END as is_read
      FROM notifications n
      LEFT JOIN notification_reads nr 
        ON nr.notification_id = n.id AND nr.user_id = ?
      WHERE n.is_broadcast = 1 OR n.target_user = ?
      ORDER BY n.created_at DESC
      LIMIT 100
    `).all(userId, userId);
  },

  /**
   * Lista todas as notificações (painel admin)
   */
  findAll() {
    return db.prepare(`
      SELECT n.*, COUNT(nr.user_id) as read_count
      FROM notifications n
      LEFT JOIN notification_reads nr ON nr.notification_id = n.id
      GROUP BY n.id
      ORDER BY n.created_at DESC
      LIMIT 200
    `).all();
  },

  /**
   * Marca notificação como lida para um usuário
   */
  markAsRead(notificationId, userId) {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO notification_reads (notification_id, user_id)
      VALUES (?, ?)
    `);
    stmt.run(notificationId, userId);
    return true;
  },

  /**
   * Conta notificações não lidas para um usuário
   */
  countUnread(userId) {
    const result = db.prepare(`
      SELECT COUNT(*) as count
      FROM notifications n
      LEFT JOIN notification_reads nr 
        ON nr.notification_id = n.id AND nr.user_id = ?
      WHERE (n.is_broadcast = 1 OR n.target_user = ?)
        AND nr.notification_id IS NULL
    `).get(userId, userId);
    return result.count;
  }
};

module.exports = Notification;
