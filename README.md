# 🔔 RealTime Notification System

Sistema de notificações em tempo real para aplicações web. Usuários recebem alertas instantâneos no navegador via **WebSocket (Socket.IO)** — sem refresh de página.

---

## ✨ Funcionalidades

- **Notificações em tempo real** — via WebSocket, sem polling
- **Painel Admin** — envie notificações com formulário visual
- **Broadcast ou usuário específico** — escolha o destinatário
- **3 níveis de prioridade** — `info`, `alert`, `critical`
- **Alerta sonoro** — gerado via Web Audio API para notificações críticas
- **Toast notifications** — pop-up visual ao receber notificação
- **Marcar como lida** — click na notificação ou "marcar todas"
- **Contador de não lidas** — atualizado em tempo real (inclusive na aba do browser)
- **Histórico persistente** — armazenado em SQLite
- **Filtros** — por tipo, prioridade ou status de leitura

---

## 🏗️ Arquitetura

```
Admin envia notificação
        │
        ▼
POST /api/notifications
        │
        ▼
Backend Node.js (Express)
        │
        ├── Salva no SQLite via better-sqlite3
        │
        └── Socket.IO emite evento "notification"
                │
                ├── Broadcast → io.emit('notification', data)
                │
                └── Usuário específico → io.to('user:id').emit(...)
                        │
                        ▼
              Todos os clientes conectados
              (navegadores abertos)
                        │
                        ▼
              Frontend atualiza interface
              + Toast popup + som (se crítico)
```

### Salas Socket.IO

Cada usuário entra em uma sala pessoal ao conectar:

```js
socket.emit('join_room', { userId: 'user_abc123' })
// → socket.join('user:user_abc123')
```

Isso permite notificações direcionadas sem expor dados a outros clientes.

---

## 📁 Estrutura de Pastas

```
realtime-notifications/
├── package.json
├── README.md
│
├── src/
│   ├── server.js              # Entry point: Express + Socket.IO
│   ├── routes/
│   │   └── api.js             # Rotas REST da API
│   └── models/
│       ├── database.js        # Conexão e criação das tabelas SQLite
│       └── notification.js    # CRUD de notificações
│
├── public/
│   ├── index.html             # Interface do usuário
│   ├── admin/
│   │   ├── index.html         # Painel admin
│   │   └── admin.js           # JS do admin
│   ├── css/
│   │   └── style.css          # Estilos globais
│   └── js/
│       └── client.js          # JS do cliente (Socket.IO + UI)
│
└── data/
    └── notifications.db       # Banco SQLite (gerado automaticamente)
```

---

## 🚀 Instalação e Execução

### Pré-requisitos

- **Node.js** v18+ ([nodejs.org](https://nodejs.org))
- **npm** v9+

### Passo a Passo

**1. Clone ou baixe o projeto**
```bash
git clone <seu-repo>
cd realtime-notifications
```

**2. Instale as dependências**
```bash
npm install
```

**3. Inicie o servidor**
```bash
npm start
```

**4. Acesse no navegador**

| URL | Descrição |
|-----|-----------|
| `http://localhost:3000` | Interface do usuário |
| `http://localhost:3000/admin` | Painel de administração |

**5. Teste em tempo real**

Abra a interface do usuário em uma aba e o painel admin em outra. Envie uma notificação pelo admin e veja ela aparecer instantaneamente na outra aba.

### Modo desenvolvimento (com auto-reload)
```bash
npm run dev
```

---

## 🔌 API REST

### `POST /api/notifications`
Envia uma nova notificação.

**Body:**
```json
{
  "title": "Manutenção programada",
  "message": "O sistema ficará offline das 22h às 23h.",
  "priority": "alert",
  "targetUser": "user_abc123"
}
```

| Campo | Tipo | Obrigatório | Descrição |
|-------|------|-------------|-----------|
| `title` | string | ✅ | Título da notificação |
| `message` | string | ✅ | Corpo da mensagem |
| `priority` | string | ❌ | `info` \| `alert` \| `critical` (default: `info`) |
| `targetUser` | string | ❌ | ID do usuário. Se omitido, envia para todos |

---

### `GET /api/notifications?userId=<id>`
Lista notificações do usuário com status de leitura.

---

### `PATCH /api/notifications/:id/read`
Marca uma notificação como lida.

**Body:**
```json
{ "userId": "user_abc123" }
```

---

### `GET /api/notifications/all`
Lista todas as notificações (uso do admin).

---

## 🔧 Stack Técnica

| Camada | Tecnologia | Por quê |
|--------|-----------|---------|
| Runtime | Node.js | Não-bloqueante, ideal para I/O em tempo real |
| HTTP Server | Express | Leve, sem magia, fácil de entender |
| WebSocket | Socket.IO | Abstração robusta sobre WebSocket com fallbacks |
| Banco | better-sqlite3 | Síncrono, zero configuração, perfeito para projetos simples |
| Frontend | Vanilla JS | Sem dependências de framework, código direto |

---

## 📡 Eventos Socket.IO

| Evento | Direção | Dados | Descrição |
|--------|---------|-------|-----------|
| `join_room` | cliente → server | `{ userId }` | Entra na sala pessoal |
| `room_joined` | server → cliente | `{ userId, socketId }` | Confirmação de entrada |
| `notification` | server → cliente | objeto notificação | Nova notificação recebida |
| `unread_count` | server → cliente | `{ count }` | Atualização do contador |
| `get_unread` | cliente → server | `{ userId }` | Solicita contagem atual |

---

## 🗄️ Schema do Banco (SQLite)

```sql
-- Notificações
CREATE TABLE notifications (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  message     TEXT NOT NULL,
  priority    TEXT NOT NULL DEFAULT 'info',
  target_user TEXT DEFAULT NULL,       -- NULL = broadcast
  is_broadcast INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL,
  sender      TEXT NOT NULL DEFAULT 'admin'
);

-- Controle de leitura
CREATE TABLE notification_reads (
  notification_id TEXT NOT NULL,
  user_id         TEXT NOT NULL,
  read_at         TEXT NOT NULL,
  PRIMARY KEY (notification_id, user_id)
);
```

---

## 🧩 Como Estender

**Adicionar autenticação:** Implemente middleware Express com JWT e valide o token antes de entrar na sala Socket.IO.

**Adicionar novos tipos de evento:** Crie eventos adicionais no `server.js` e escute-os no `client.js`.

**Trocar SQLite por PostgreSQL:** Substitua `better-sqlite3` pelo `pg` e adapte a sintaxe das queries em `src/models/`.

**Push Notifications (offline):** Integre a Web Push API para notificar usuários mesmo com o browser fechado.

---

## 📝 Licença

MIT — use livremente para aprendizado e projetos comerciais.
