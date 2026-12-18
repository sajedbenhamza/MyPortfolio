// Local admin backend for the portfolio.
// Runs only inside the Vite dev server (`npm run dev` / `npm run admin`);
// it is never part of the built site.
//
//   GET  /api/content   -> current src/content.json
//   PUT  /api/content   -> replace src/content.json (a backup is kept first)
//   POST /api/upload    -> save an image into public/uploads, returns its URL
//   GET  /api/publish   -> what is saved locally but not yet on the live site
//   POST /api/publish   -> commit the content + uploaded images and push to GitHub
//                          (Vercel then redeploys the live site)

import { execFile } from 'node:child_process'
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

// Publishing only ever commits what the admin panel manages, never code changes.
const PUBLISH_PATHS = ['src/content.json', 'public/uploads']

function git(...args) {
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      args,
      { cwd: ROOT, timeout: 120_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } },
      (error, stdout, stderr) => {
        if (error) {
          const detail = (stderr || stdout || error.message).trim().split('\n').slice(-3).join(' ')
          reject(Object.assign(new Error(`git ${args[0]} failed: ${detail}`), { status: 500 }))
        } else {
          resolve(stdout.trimEnd())
        }
      },
    )
  })
}

async function publishStatus() {
  const changed = await git('status', '--porcelain', '--untracked-files=all', '--', ...PUBLISH_PATHS)
  const files = changed ? changed.split('\n').map((line) => line.slice(3)) : []
  // Commits made earlier that never reached GitHub (e.g. a push that failed).
  const ahead = Number(await git('rev-list', '--count', '@{u}..HEAD').catch(() => '0')) || 0
  return { files, ahead, pending: files.length > 0 || ahead > 0 }
}

let publishing = false

async function publish() {
  if (publishing) throw Object.assign(new Error('Already publishing'), { status: 409 })
  publishing = true
  try {
    const before = await publishStatus()
    if (!before.pending) return { published: false, message: 'Nothing new to publish' }

    if (before.files.length) {
      // Paths that exist, or that changed (a folder whose files were all deleted no longer exists).
      const existing = PUBLISH_PATHS.filter(
        (item) => fs.existsSync(path.join(ROOT, item)) || before.files.some((file) => file.startsWith(item)),
      )
      await git('add', '--all', '--', ...existing)
      const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ')
      await git('commit', '-m', `Update site content (${stamp})`, '--', ...existing)
    }
    await git('push')
    return { published: true, message: 'Published. The live site updates in about a minute.' }
  } finally {
    publishing = false
  }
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

          if (url === '/api/publish' && req.method === 'GET') {
            return send(res, 200, await publishStatus())
          }

          if (url === '/api/publish' && req.method === 'POST') {
            return send(res, 200, await publish())
          }

          return send(res, 404, { error: 'Unknown admin endpoint' })
        } catch (error) {
          return send(res, error.status || 500, { error: error.message || 'Something went wrong' })
        }
      })
    },
  }
}
