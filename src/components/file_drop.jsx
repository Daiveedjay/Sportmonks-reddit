import { useRef, useState } from 'react'
import { UploadCloud, FlaskConical, Globe, Loader2, ClipboardPaste } from 'lucide-react'

export default function FileDrop({ onFile, onFetch, onPaste, onSample, error }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [username, setUsername] = useState('Sportmonks-football')
  const [fetching, setFetching] = useState(false)
  const [pasted, setPasted] = useState('')

  const handleFiles = (files) => {
    if (files && files[0]) onFile(files[0])
  }

  const handleFetch = async () => {
    if (!username.trim() || fetching) return
    setFetching(true)
    try {
      await onFetch(username.trim().replace(/^u\//, ''))
    } finally {
      setFetching(false)
    }
  }

  return (
    <div className="loader-wrap">
      <div style={{ width: 'min(560px, 100%)' }}>
        <div className="fetch-bar">
          <Globe size={15} strokeWidth={1.75} color="#3987e5" />
          <span className="fetch-prefix">reddit.com/user/</span>
          <input
            className="fetch-input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleFetch()}
            spellCheck={false}
            disabled={fetching}
          />
          <button className="btn btn-primary" onClick={handleFetch} disabled={fetching}>
            {fetching ? (
              <>
                <Loader2 size={12} className="spin" style={{ verticalAlign: -1, marginRight: 6 }} />
                fetching…
              </>
            ) : (
              'Fetch live'
            )}
          </button>
        </div>
        <div className="fetch-note">
          Fetched via the dev-server proxy (reddit.com sends no CORS headers, so
          the browser can’t call it directly). If Reddit 403s, paste or upload below.
        </div>

        <div className="paste-panel">
          <div className="paste-head">
            <ClipboardPaste size={14} strokeWidth={1.75} color="#3987e5" />
            <span>
              …or paste the JSON from{' '}
              <code>reddit.com/user/{username.trim() || '<name>'}/.json</code>
            </span>
          </div>
          <textarea
            className="paste-input"
            placeholder='{"kind": "Listing", "data": { ... } }'
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            spellCheck={false}
            rows={5}
          />
          <div className="paste-actions">
            <button
              className="btn btn-primary"
              disabled={!pasted.trim()}
              onClick={() => onPaste(pasted)}
            >
              Parse pasted JSON
            </button>
          </div>
        </div>

        <div
          className={`drop-zone${dragging ? ' dragging' : ''}`}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            handleFiles(e.dataTransfer.files)
          }}
        >
          <UploadCloud size={36} strokeWidth={1.5} color="#3987e5" />
          <h2>…or load a file</h2>
          <p>
            Drop the <code>*_activity.json</code> / <code>.csv</code> from{' '}
            <code>fetch_reddit_activity.py</code>,
            <br />
            or a raw Reddit page saved from{' '}
            <code>reddit.com/user/&lt;name&gt;/.json</code>.
          </p>
          <div className="drop-actions">
            <button
              className="btn"
              onClick={(e) => { e.stopPropagation(); inputRef.current?.click() }}
            >
              Choose file
            </button>
            <button
              className="btn"
              onClick={(e) => { e.stopPropagation(); onSample() }}
            >
              <FlaskConical size={12} style={{ verticalAlign: -1, marginRight: 6 }} />
              Load sample data
            </button>
          </div>
          {error && <div className="load-error">✕ {error}</div>}
          <input
            ref={inputRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            hidden
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>
      </div>
    </div>
  )
}
