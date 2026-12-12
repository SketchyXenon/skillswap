import { useEffect, useState } from 'react'
import { api } from '../api.js'

let cachedStatus
let cachedAt = 0
let pendingStatus
const STATUS_TTL_MS = 60_000

function loadStatus() {
  if (cachedStatus && Date.now() - cachedAt < STATUS_TTL_MS) {
    return Promise.resolve(cachedStatus)
  }
  if (!pendingStatus) {
    pendingStatus = api('/ai/status/')
      .then((status) => {
        cachedStatus = status
        cachedAt = Date.now()
        return status
      })
      .finally(() => { pendingStatus = null })
  }
  return pendingStatus
}

export function AIResultSource({ source }) {
  if (!source) return null
  return source === 'mock' ? (
    <p className="mb-0 mt-3 rounded-lg border border-warning-ink/20 bg-warning px-3 py-2 text-sm text-warning-ink" role="status">
      Offline sample. The AI provider was not used or could not return a usable result. Review and edit before using it.
    </p>
  ) : (
    <p className="mb-0 mt-3 rounded-lg border border-accent/20 bg-accent-soft px-3 py-2 text-sm text-accent" role="status">
      AI generated. Review the details before using this result.
    </p>
  )
}

export function useAIStatus() {
  const [status, setStatus] = useState(cachedStatus ?? null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    loadStatus()
      .then((value) => { if (active) setStatus(value) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [])

  return { status, failed }
}

export default function AIStatusNotice({ matching = false }) {
  const { status, failed } = useAIStatus()

  let message
  if (failed) {
    message = 'AI status could not be loaded. You can still try an AI action.'
  } else if (!status) {
    return null
  } else if (matching) {
    message = status.embedding_enabled
      ? 'Matching uses configured provider embeddings. After changing the embedding model, run the re-embedding command to update existing listings.'
      : 'Matching currently uses local text similarity. Configure an embedding model for provider-based semantic matching.'
  } else if (status.chat_enabled) {
    message = 'AI tools are available. If a result is labeled offline sample, the provider was unavailable or its response was rejected.'
  } else if (status.mock_fallback) {
    message = 'No AI provider is configured. AI tools return clearly labeled offline samples.'
  } else {
    message = 'No AI provider is configured, so generation is currently unavailable.'
  }

  return (
    <p className="mb-4 mt-2 rounded-lg border border-line bg-card px-4 py-3 text-sm text-muted" role="status">
      {message}
    </p>
  )
}
