import { useCallback, useEffect, useMemo, useState } from 'react'
import { Eye, EyeOff, ExternalLink, RotateCcw, Rocket, Save } from 'lucide-react'
import { Field } from './Fields.jsx'
import { SECTIONS, SECTION_HELP, humanize, setIn } from './schema.js'
import './admin.css'

export default function Admin() {
  const [saved, setSaved] = useState(null)
  const [draft, setDraft] = useState(null)
  const [section, setSection] = useState('site')
  const [status, setStatus] = useState({ kind: 'idle', text: '' })
  const [showPreview, setShowPreview] = useState(() => window.innerWidth > 1280)

  const [publishState, setPublishState] = useState({ pending: false, files: [], busy: false, text: '', kind: 'idle' })

  const dirty = useMemo(() => JSON.stringify(saved) !== JSON.stringify(draft), [saved, draft])

  useEffect(() => {
    document.title = 'Admin — Portfolio'
    fetch('/api/content')
      .then((response) => {
        if (!response.ok) throw new Error('Could not load the content')
        return response.json()
      })
      .then((data) => {
        setSaved(data)
        setDraft(data)
      })
      .catch((error) => setStatus({ kind: 'error', text: error.message }))
  }, [])

  const save = useCallback(async () => {
    if (!draft || !dirty) return
    setStatus({ kind: 'saving', text: 'Saving…' })
    try {
      const response = await fetch('/api/content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || 'Saving failed')
      setSaved(draft)
      setStatus({ kind: 'saved', text: `Saved at ${new Date().toLocaleTimeString()}` })
    } catch (error) {
      setStatus({ kind: 'error', text: error.message })
    }
  }, [draft, dirty])

  const refreshPublishState = useCallback(async () => {
    try {
      const response = await fetch('/api/publish')
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Could not check what is published')
      setPublishState((current) => ({ ...current, pending: result.pending, files: result.files }))
    } catch (error) {
      setPublishState((current) => ({ ...current, kind: 'error', text: error.message }))
    }
  }, [])

  // Check on load and after every save.
  useEffect(() => {
    refreshPublishState()
  }, [refreshPublishState, saved])

  const publish = async () => {
    const ok = window.confirm(
      'Publish your saved changes to the live website?\n\nThey will be sent to GitHub and Vercel will update the site in about a minute.',
    )
    if (!ok) return
    setPublishState((current) => ({ ...current, busy: true, kind: 'busy', text: 'Publishing…' }))
    try {
      const response = await fetch('/api/publish', { method: 'POST' })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(result.error || 'Publishing failed')
      setPublishState((current) => ({ ...current, busy: false, kind: 'saved', text: result.message }))
    } catch (error) {
      setPublishState((current) => ({ ...current, busy: false, kind: 'error', text: error.message }))
    }
    refreshPublishState()
  }

  // Ctrl+S / Cmd+S saves, and leaving with unsaved changes asks first.
  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        save()
      }
    }
    const onLeave = (event) => {
      if (dirty) event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('beforeunload', onLeave)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('beforeunload', onLeave)
    }
  }, [save, dirty])

  const discard = () => {
    if (window.confirm('Throw away all changes since your last save?')) {
      setDraft(saved)
      setStatus({ kind: 'idle', text: '' })
    }
  }

  if (!draft) {
    return (
      <div className="adm-loading">
        {status.kind === 'error' ? `${status.text}. Is the dev server running (npm run admin)?` : 'Loading…'}
      </div>
    )
  }

  const sectionKeys = Object.keys(draft)
  const current = sectionKeys.includes(section) ? section : sectionKeys[0]
  const statusText = dirty ? 'Unsaved changes' : status.text || 'Everything is saved'

  return (
    <div className={`adm ${showPreview ? 'with-preview' : ''}`}>
      <aside className="adm-sidebar">
        <div className="adm-brand">
          <strong>Portfolio admin</strong>
          <span>Edit your site, then save.</span>
        </div>

        <nav className="adm-nav">
          {sectionKeys.map((key) => (
            <button
              key={key}
              type="button"
              className={key === current ? 'active' : ''}
              onClick={() => setSection(key)}
            >
              {SECTIONS[key] || humanize(key)}
              {draft[key]?.visible === false && <em>hidden</em>}
            </button>
          ))}
        </nav>

        <div className="adm-actions">
          <button type="button" className="adm-btn adm-save" onClick={save} disabled={!dirty || status.kind === 'saving'}>
            <Save size={16} /> Save changes
          </button>
          <button type="button" className="adm-btn" onClick={discard} disabled={!dirty}>
            <RotateCcw size={16} /> Undo changes
          </button>
          <p className={`adm-status ${dirty ? 'dirty' : status.kind}`}>{statusText}</p>
          <p className="adm-hint">Tip: Ctrl+S saves.</p>

          <div className="adm-publish">
            <button
              type="button"
              className="adm-btn adm-publish-btn"
              onClick={publish}
              disabled={dirty || publishState.busy || !publishState.pending}
              title={dirty ? 'Save your changes first' : undefined}
            >
              <Rocket size={16} /> {publishState.busy ? 'Publishing…' : 'Publish to website'}
            </button>
            <p className={`adm-status ${publishState.kind}`}>
              {dirty
                ? 'Save first, then publish.'
                : publishState.text && publishState.kind !== 'idle'
                  ? publishState.text
                  : publishState.pending
                    ? 'Saved changes are not live yet.'
                    : 'The live site is up to date.'}
            </p>
          </div>
        </div>
      </aside>

      <main className="adm-main">
        <header className="adm-header">
          <div>
            <h1>{SECTIONS[current] || humanize(current)}</h1>
            {SECTION_HELP[current] && <p>{SECTION_HELP[current]}</p>}
          </div>
          <div className="adm-header-actions">
            <button type="button" className="adm-btn" onClick={() => setShowPreview((value) => !value)}>
              {showPreview ? <EyeOff size={16} /> : <Eye size={16} />} {showPreview ? 'Hide preview' : 'Show preview'}
            </button>
            <a className="adm-btn" href="/" target="_blank" rel="noreferrer">
              <ExternalLink size={16} /> Open site
            </a>
          </div>
        </header>

        <div className="adm-form">
          <Field
            path={[current]}
            value={draft[current]}
            onChange={(next) => setDraft((value) => setIn(value, [current], next))}
          />
        </div>
      </main>

      {showPreview && (
        <section className="adm-preview" aria-label="Live preview">
          <div className="adm-preview-bar">Preview — updates when you save</div>
          <iframe title="Site preview" src="/" />
        </section>
      )}
    </div>
  )
}
