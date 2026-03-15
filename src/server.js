const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const apiRoutes = require('./routes/api');

// ─── App Setup ──────────────────────────────────────────────────────────────
const app = express();
const server = http.createServer(app);

// ─── Socket.IO Setup ─────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Disponibiliza `io` para as rotas
app.set('io', io);

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// ─── Rotas da API ─────────────────────────────────────────────────────────────
app.use('/api', apiRoutes);

// ─── Rotas das Páginas ────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/admin/index.html'));
});

// ─── Socket.IO Eventos ────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`[Socket] Cliente conectado: ${socket.id}`);

  /**
   * Cliente entra em sua "sala" pessoal para receber notificações diretas
   * Evento: join_room { userId }
   */
  socket.on('join_room', ({ userId }) => {
    if (!userId) return;
    socket.join(`user:${userId}`);
    console.log(`[Socket] ${socket.id} entrou na sala user:${userId}`);

    // Confirma entrada na sala
    socket.emit('room_joined', { userId, socketId: socket.id });
  });

  /**
   * Cliente solicita contagem de não lidos
   * Evento: get_unread { userId }
   */
  socket.on('get_unread', ({ userId }) => {
    const Notification = require('./models/notification');
    const count = Notification.countUnread(userId);
    socket.emit('unread_count', { count });
  });

  socket.on('disconnect', () => {
    console.log(`[Socket] Cliente desconectado: ${socket.id}`);
  });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🚀 Servidor rodando em http://localhost:${PORT}`);
  console.log(`📊 Painel Admin em  http://localhost:${PORT}/admin`);
  console.log(`👤 Cliente em       http://localhost:${PORT}/\n`);
});
