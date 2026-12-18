// Local admin backend for the portfolio.
// Runs only inside the Vite dev server (`npm run dev` / `npm run admin`);
// it is never part of the built site.
//
//   GET  /api/content   -> current src/content.json
//   PUT  /api/content   -> replace src/content.json (a backup is kept first)
//   POST /api/upload    -> save an image into public/uploads, returns its URL

import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '..')
const CONTENT_FILE = path.join(ROOT, 'src', 'content.json')
const BACKUP_DIR = path.join(ROOT, 'cms', 'backups')
const UPLOAD_DIR = path.join(ROOT, 'public', 'uploads')

const MAX_JSON_BYTES = 2 * 1024 * 1024
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024
const KEEP_BACKUPS = 30
const IMAGE_TYPES = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.avif'])

function readContent() {
  return JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf8'))
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        reject(Object.assign(new Error('File is too large'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

function send(res, status, body) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

function backupCurrent() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  fs.copyFileSync(CONTENT_FILE, path.join(BACKUP_DIR, `content-${stamp}.json`))

  const backups = fs.readdirSync(BACKUP_DIR).filter((name) => name.endsWith('.json')).sort()
  for (const old of backups.slice(0, Math.max(0, backups.length - KEEP_BACKUPS))) {
    fs.unlinkSync(path.join(BACKUP_DIR, old))
  }
}

function safeFileName(raw) {
  const ext = path.extname(raw || '').toLowerCase()
  if (!IMAGE_TYPES.has(ext)) {
    throw Object.assign(new Error(`Only images can be uploaded (${[...IMAGE_TYPES].join(', ')})`), { status: 400 })
  }
  const base = path
    .basename(raw, path.extname(raw))
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'image'
  return `${base}-${Date.now().toString(36)}${ext}`
}

// Keeps CSS values from breaking out of the injected <style> tag.
const cssValue = (value, fallback) =>
  typeof value === 'string' && /^[#\w\s(),.%-]+$/.test(value) ? value : fallback

const escapeHtml = (value) =>
  String(value).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch])

export default function contentApi() {
  return {
    name: 'portfolio-content-api',

    // Puts the page title and theme colours into index.html (dev and build),
    // so the first paint already uses them.
    transformIndexHtml(html) {
      const { site = {}, theme = {} } = readContent()
      const vars = [
        `--ink: ${cssValue(theme.ink, '#111111')}`,
        `--paper: ${cssValue(theme.paper, '#f3efe6')}`,
        `--accent: ${cssValue(theme.accent, '#d8ff52')}`,
      ].join('; ')
      return html
        .replace(/<title>.*?<\/title>/s, `<title>${escapeHtml(site.pageTitle || 'Portfolio')}</title>`)
        .replace('</head>', `  <style>:root { ${vars}; }</style>\n  </head>`)
    },

    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = (req.url || '').split('?')[0]
        if (!url.startsWith('/api/')) return next()

        try {
          if (url === '/api/content' && req.method === 'GET') {
            return send(res, 200, readContent())
          }

          if (url === '/api/content' && req.method === 'PUT') {
            const body = await readBody(req, MAX_JSON_BYTES)
            let data
            try {
              data = JSON.parse(body.toString('utf8'))
            } catch {
              return send(res, 400, { error: 'Content is not valid JSON' })
            }
            if (!data || typeof data !== 'object' || Array.isArray(data)) {
              return send(res, 400, { error: 'Content must be an object' })
            }
            backupCurrent()
            fs.writeFileSync(CONTENT_FILE, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
            return send(res, 200, { ok: true, savedAt: new Date().toISOString() })
          }

          if (url === '/api/upload' && req.method === 'POST') {
            const fileName = safeFileName(decodeURIComponent(req.headers['x-file-name'] || ''))
            const body = await readBody(req, MAX_UPLOAD_BYTES)
            if (!body.length) return send(res, 400, { error: 'The file is empty' })
            fs.mkdirSync(UPLOAD_DIR, { recursive: true })
            fs.writeFileSync(path.join(UPLOAD_DIR, fileName), body)
            return send(res, 200, { url: `/uploads/${fileName}` })
          }

          return send(res, 404, { error: 'Unknown admin endpoint' })
        } catch (error) {
          return send(res, error.status || 500, { error: error.message || 'Something went wrong' })
        }
      })
    },
  }
}
