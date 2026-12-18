import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ImageUp, Plus, Trash2 } from 'lucide-react'
import { hintFor, itemTitle, labelFor, newItemFor } from './schema.js'

async function uploadImage(file) {
  const response = await fetch('/api/upload', {
    method: 'POST',
    headers: { 'x-file-name': encodeURIComponent(file.name) },
    body: file,
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Upload failed')
  return result.url
}

function ImageField({ value, onChange }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    try {
      onChange(await uploadImage(file))
    } catch (uploadError) {
      setError(uploadError.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="adm-image">
      <div className="adm-image-preview">
        {value ? <img src={value} alt="" /> : <span>No image</span>}
      </div>
      <div className="adm-image-controls">
        <button type="button" className="adm-btn" onClick={() => inputRef.current?.click()} disabled={busy}>
          <ImageUp size={16} /> {busy ? 'Uploading…' : 'Upload from computer'}
        </button>
        <input ref={inputRef} type="file" accept="image/*" hidden onChange={handleFile} />
        <input
          type="text"
          className="adm-input"
          value={value}
          placeholder="…or paste an image link"
          onChange={(event) => onChange(event.target.value)}
        />
        {value && (
          <button type="button" className="adm-link-btn" onClick={() => onChange('')}>
            Remove image
          </button>
        )}
        {error && <p className="adm-error">{error}</p>}
      </div>
    </div>
  )
}

function ColorField({ value, onChange }) {
  const isHex = /^#[0-9a-f]{6}$/i.test(value)
  return (
    <div className="adm-color">
      <input type="color" value={isHex ? value : '#000000'} onChange={(event) => onChange(event.target.value)} />
      <input type="text" className="adm-input" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}

function ItemControls({ index, count, onMove, onRemove }) {
  // These sit inside a <summary>; stop clicks from also opening or closing the card.
  const run = (action) => (event) => {
    event.preventDefault()
    event.stopPropagation()
    action()
  }

  return (
    <div className="adm-item-controls">
      <button type="button" title="Move up" disabled={index === 0} onClick={run(() => onMove(index, -1))}>
        <ArrowUp size={15} />
      </button>
      <button type="button" title="Move down" disabled={index === count - 1} onClick={run(() => onMove(index, 1))}>
        <ArrowDown size={15} />
      </button>
      <button type="button" title="Delete" className="danger" onClick={run(() => onRemove(index))}>
        <Trash2 size={15} />
      </button>
    </div>
  )
}

function ArrayField({ path, value, onChange }) {
  const [openCards, setOpenCards] = useState(() => new Set())
  const objects = value.some((item) => item && typeof item === 'object')

  const move = (index, step) => {
    const next = [...value]
    const [item] = next.splice(index, 1)
    next.splice(index + step, 0, item)
    onChange(next)
  }

  const remove = (index) => {
    const name = objects ? itemTitle(value[index], index) : `"${value[index]}"`
    if (objects && !window.confirm(`Delete ${name}?`)) return
    onChange(value.filter((_, position) => position !== index))
  }

  const add = () => {
    onChange([...value, newItemFor(path, value)])
    setOpenCards((current) => new Set(current).add(value.length))
  }

  const setItem = (index, item) => onChange(value.map((current, position) => (position === index ? item : current)))

  return (
    <div className="adm-array">
      {value.length === 0 && <p className="adm-empty">Nothing here yet.</p>}

      {value.map((item, index) =>
        objects ? (
          <details className="adm-card" key={index} open={openCards.has(index)}
            onToggle={(event) => {
              const isOpen = event.currentTarget.open
              setOpenCards((current) => {
                if (current.has(index) === isOpen) return current
                const next = new Set(current)
                if (isOpen) next.add(index)
                else next.delete(index)
                return next
              })
            }}
          >
            <summary>
              <span>{itemTitle(item, index)}</span>
              <ItemControls index={index} count={value.length} onMove={move} onRemove={remove} />
            </summary>
            <div className="adm-card-body">
              <Field path={[...path, index]} value={item} onChange={(next) => setItem(index, next)} />
            </div>
          </details>
        ) : (
          <div className="adm-row" key={index}>
            <Field path={[...path, index]} value={item} onChange={(next) => setItem(index, next)} />
            <ItemControls index={index} count={value.length} onMove={move} onRemove={remove} />
          </div>
        ),
      )}

      <button type="button" className="adm-btn adm-add" onClick={add}>
        <Plus size={16} /> Add
      </button>
    </div>
  )
}

function ObjectField({ path, value, onChange }) {
  return (
    <div className="adm-object">
      {Object.entries(value).map(([key, inner]) => {
        const childPath = [...path, key]
        const setChild = (next) => onChange({ ...value, [key]: next })

        if (typeof inner === 'boolean') {
          return (
            <label className="adm-toggle" key={key}>
              <input type="checkbox" checked={inner} onChange={(event) => setChild(event.target.checked)} />
              <span>{labelFor(childPath)}</span>
            </label>
          )
        }

        const grouped = inner && typeof inner === 'object'
        return (
          <div className={grouped ? 'adm-group' : 'adm-field'} key={key}>
            <div className="adm-label">{labelFor(childPath)}</div>
            <Field path={childPath} value={inner} onChange={setChild} />
          </div>
        )
      })}
    </div>
  )
}

export function Field({ path, value, onChange }) {
  if (Array.isArray(value)) return <ArrayField path={path} value={value} onChange={onChange} />
  if (value && typeof value === 'object') return <ObjectField path={path} value={value} onChange={onChange} />

  if (typeof value === 'number') {
    return (
      <input
        type="number"
        className="adm-input"
        value={value}
        onChange={(event) => onChange(event.target.valueAsNumber || 0)}
      />
    )
  }

  if (typeof value === 'boolean') {
    return <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} />
  }

  const hint = hintFor(path)
  const text = value ?? ''

  if (hint.type === 'image') return <ImageField value={text} onChange={onChange} />
  if (hint.type === 'color') return <ColorField value={text} onChange={onChange} />

  if (hint.type === 'select') {
    const known = hint.options.some((option) => option.value === text)
    return (
      <select className="adm-input" value={text} onChange={(event) => onChange(event.target.value)}>
        {!known && <option value={text}>{text || '—'}</option>}
        {hint.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    )
  }

  if (hint.type === 'textarea' || text.length > 90) {
    return (
      <textarea
        className="adm-input"
        rows={Math.min(8, Math.max(3, Math.ceil(text.length / 70)))}
        value={text}
        onChange={(event) => onChange(event.target.value)}
      />
    )
  }

  return <input type="text" className="adm-input" value={text} onChange={(event) => onChange(event.target.value)} />
}
