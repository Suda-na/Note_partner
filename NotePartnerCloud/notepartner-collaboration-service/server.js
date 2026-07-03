const http = require('http');
const WebSocket = require('ws');
const Y = require('yjs');
const utils = require('y-websocket/bin/utils');
const { RedisPersistence } = require('./src/persistence');
const { verifyToken, extractTokenFromUrl, canEditNote } = require('./src/auth');
const { syncNoteToDatabase, getNoteContent, createVersionSnapshot } = require('./src/noteSync');
const { register, deregister } = require('./src/nacos');
const config = require('./src/config');

const { setupWSConnection, getYDoc, docs } = utils;
const persistence = new RedisPersistence();

// 跟踪已绑定持久化的文档，避免重复绑定
const boundDocs = new Set();

const clientsPerDoc = new Map();
const docMeta = new Map();

function getDocTextContent(ydoc) {
  const xmlFragment = ydoc.getXmlFragment('default');
  const paragraphs = [];
  xmlFragment.forEach((node) => {
    if (node instanceof Y.XmlElement && node.nodeName === 'paragraph') {
      let text = '';
      node.forEach((child) => {
        if (child instanceof Y.XmlText) {
          text += child.toString();
        }
      });
      paragraphs.push(text);
    } else if (node instanceof Y.XmlText) {
      paragraphs.push(node.toString());
    }
  });
  return paragraphs.join('\n');
}

function seedDocFromText(ydoc, text) {
  const xmlFragment = ydoc.getXmlFragment('default');
  if (xmlFragment.length > 0) return false;

  const lines = (text || '').split('\n');
  if (lines.length === 0 || (lines.length === 1 && lines[0] === '')) {
    xmlFragment.insert(0, [new Y.XmlElement('paragraph')]);
    return true;
  }

  const paragraphs = lines.map((line) => {
    const paragraph = new Y.XmlElement('paragraph');
    if (line) {
      paragraph.insert(0, [new Y.XmlText(line)]);
    }
    return paragraph;
  });
  xmlFragment.insert(0, paragraphs);
  return true;
}

function scheduleSyncIfEmpty(docName) {
  setTimeout(async () => {
    const count = clientsPerDoc.get(docName) || 0;
    if (count > 0) return;

    const meta = docMeta.get(docName);
    if (!meta || !meta.lastUserId) return;

    const ydoc = docs.get(docName);
    if (!ydoc) return;

    const content = getDocTextContent(ydoc);
    try {
      await syncNoteToDatabase(docName, content, meta.lastUserId);
      await createVersionSnapshot(docName, meta.lastUserId, '协作编辑自动保存');
      await persistence.writeState(docName, ydoc);
    } catch (err) {
      console.error(`[sync] failed to sync note ${docName}:`, err.message);
    } finally {
      boundDocs.delete(docName);
      ydoc.destroy();
      docs.delete(docName);
      docMeta.delete(docName);
    }
  }, 5000);
}

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'UP' }));
    return;
  }
  res.writeHead(404);
  res.end();
});

const wss = new WebSocket.Server({
  server,
  verifyClient: async (info, cb) => {
    try {
      const token = extractTokenFromUrl(info.req.url);
      if (!token) {
        console.warn('[auth] missing token');
        return cb(false, 401, 'Unauthorized');
      }

      const decoded = verifyToken(token);
      if (!decoded) {
        console.warn('[auth] invalid token');
        return cb(false, 401, 'Unauthorized');
      }

      const userId = decoded.userId;
      if (!userId) {
        console.warn('[auth] missing userId in token');
        return cb(false, 401, 'Unauthorized');
      }

      const url = new URL(info.req.url, `http://${info.req.headers.host}`);
      const pathParts = url.pathname.split('/').filter(Boolean);
      const noteId = pathParts[pathParts.length - 1];
      if (!noteId || !/^\d+$/.test(noteId)) {
        console.warn('[auth] invalid noteId:', noteId);
        return cb(false, 400, 'Bad Request');
      }

      const allowed = await canEditNote(userId, noteId);
      if (!allowed) {
        console.warn(`[auth] user ${userId} not allowed to edit note ${noteId}`);
        return cb(false, 403, 'Forbidden');
      }

      info.req.user = { userId, email: decoded.sub };
      info.req.noteId = noteId;
      cb(true);
    } catch (err) {
      console.error('[auth] verifyClient error:', err.message);
      cb(false, 500, 'Internal Server Error');
    }
  },
});

wss.on('connection', async (ws, req) => {
  const docName = req.noteId;
  const userId = req.user?.userId;
  console.log(`[ws] client connected: user=${userId}, note=${docName}`);

  clientsPerDoc.set(docName, (clientsPerDoc.get(docName) || 0) + 1);
  if (!docMeta.has(docName)) {
    docMeta.set(docName, { lastUserId: userId });
  } else {
    docMeta.get(docName).lastUserId = userId;
  }

  // 先确保文档已绑定 Redis 持久化，再建立 WS 协议
  // 这样客户端首次同步时，服务端 doc 已包含 Redis 中的历史内容
  if (!boundDocs.has(docName)) {
    boundDocs.add(docName);
    const doc = getYDoc(docName);
    try {
      await persistence.bindState(docName, doc);
      console.log(`[persistence] bound state for ${docName}`);

      // 服务端 seeding：Redis 中无内容时从数据库获取初始内容并填充 Yjs 文档，
      // 使所有客户端通过同步获取到相同的内容，避免各自 seed 导致 CRDT 合并后内容翻倍
      const fragment = doc.getXmlFragment('default');
      if (fragment.length === 0) {
        const content = await getNoteContent(docName);
        if (content) {
          seedDocFromText(doc, content);
          console.log(`[seed] doc ${docName} seeded from database (${content.length} chars)`);
        }
      }
    } catch (err) {
      console.error(`[persistence] failed to bind state for ${docName}:`, err.message);
    }
  }

  setupWSConnection(ws, req, { docName });

  ws.on('close', () => {
    console.log(`[ws] client disconnected: user=${userId}, note=${docName}`);
    clientsPerDoc.set(docName, (clientsPerDoc.get(docName) || 1) - 1);
    if (clientsPerDoc.get(docName) <= 0) {
      clientsPerDoc.delete(docName);
      scheduleSyncIfEmpty(docName);
    }
  });

  ws.on('error', (err) => {
    console.error(`[ws] error for user=${userId}, note=${docName}:`, err.message);
  });
});

server.listen(config.port, async () => {
  console.log(`[server] collaboration service listening on port ${config.port}`);
  try {
    await register();
  } catch (err) {
    console.error('[server] nacos register failed:', err.message);
  }
});

async function shutdown() {
  console.log('[server] shutting down...');
  await deregister();
  server.close(() => {
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
