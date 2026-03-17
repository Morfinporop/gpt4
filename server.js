// Node.js сервер для сохранения данных обучения (ESM)
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3001;
const DATA_DIR = path.join(__dirname, 'data');
const DIST_DIR = path.join(__dirname, 'dist');
const TRAINING_FILE = path.join(DATA_DIR, 'training.json');
const KNOWLEDGE_FILE = path.join(DATA_DIR, 'knowledge.json');

// Создаем директорию для данных
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Инициализируем файлы если не существуют
if (!fs.existsSync(TRAINING_FILE)) {
  fs.writeFileSync(TRAINING_FILE, '[]');
}
if (!fs.existsSync(KNOWLEDGE_FILE)) {
  fs.writeFileSync(KNOWLEDGE_FILE, '{"knowledge": null}');
}

// MIME types
const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf'
};

// Парсинг JSON body
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

// Загрузка данных
function loadData(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return file === TRAINING_FILE ? [] : { knowledge: null };
  }
}

// Сохранение данных
function saveData(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

// CORS headers
function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

// Отправка статического файла
function serveStatic(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = mimeTypes[ext] || 'application/octet-stream';
  
  try {
    const content = fs.readFileSync(filePath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  } catch (err) {
    // Файл не найден - отдаем index.html (для SPA)
    try {
      const indexPath = path.join(DIST_DIR, 'index.html');
      const content = fs.readFileSync(indexPath);
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(content);
    } catch {
      res.writeHead(404);
      res.end('Not Found');
    }
  }
}

// Сервер
const server = http.createServer(async (req, res) => {
  setCorsHeaders(res);

  // OPTIONS для CORS
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = req.url || '/';

  // API endpoints
  if (url === '/api/training' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(loadData(TRAINING_FILE)));
    return;
  }

  if (url === '/api/training' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      const data = loadData(TRAINING_FILE);
      data.push(body);
      // Ограничиваем до 10000 записей
      if (data.length > 10000) {
        data.splice(0, data.length - 10000);
      }
      saveData(TRAINING_FILE, data);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, total: data.length }));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }

  if (url === '/api/knowledge' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(loadData(KNOWLEDGE_FILE)));
    return;
  }

  if (url === '/api/knowledge' && req.method === 'POST') {
    try {
      const body = await parseBody(req);
      saveData(KNOWLEDGE_FILE, body);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true }));
    } catch (e) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }

  if (url === '/api/stats' && req.method === 'GET') {
    const training = loadData(TRAINING_FILE);
    const knowledge = loadData(KNOWLEDGE_FILE);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      trainingRecords: training.length,
      hasKnowledge: knowledge.knowledge !== null,
      uptime: process.uptime()
    }));
    return;
  }

  // Health check
  if (url === '/health' || url === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', timestamp: Date.now() }));
    return;
  }

  // Статические файлы из dist
  let filePath = path.join(DIST_DIR, url === '/' ? 'index.html' : url);
  
  // Убираем query string
  filePath = filePath.split('?')[0];
  
  serveStatic(res, filePath);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Serving static files from: ${DIST_DIR}`);
  console.log(`Data directory: ${DATA_DIR}`);
});
