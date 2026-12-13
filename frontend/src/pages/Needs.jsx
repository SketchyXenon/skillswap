import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import AIStatusNotice, { AIResultSource, useAIStatus } from '../components/AIStatusNotice.jsx'
import { Card, ConfirmActionDialog, Error, Field, SkeletonGrid } from '../components/ui.jsx'
import { btnDanger, btnPrimary, btnSecondary, grid, listItem, muted } from '../components/ui.jsx'

export default function Needs() {
  const [needs, setNeeds] = useState([])
  const [loading, setLoading] = useState(true)
  const [skills, setSkills] = useState([])
  const [form, setForm] = useState({ skill_id: '', description: '' })
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [needToDelete, setNeedToDelete] = useState(null)
  const [confirmPost, setConfirmPost] = useState(false)
  const [draftBusy, setDraftBusy] = useState(false)
  const [draftSource, setDraftSource] = useState('')
  const { status: aiStatus } = useAIStatus()

  const load = useCallback(() => {
    Promise.all([api('/needs/?mine=1'), api('/skills/')])
      .then(([needList, skillList]) => { setNeeds(needList); setSkills(skillList) })
      .catch(setError)
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const addNeed = (event) => {
    event.preventDefault()
    setConfirmPost(true)
  }

  const submitNeed = async () => {
    setError(null)
    try {
      await api('/needs/', { method: 'POST', body: { ...form, skill_id: Number(form.skill_id) } })
      setForm({ skill_id: '', description: '' })
      setNotice('Need posted. Check Matches to see who can teach it.')
      setConfirmPost(false)
      load()
    } catch (err) {
      setError(err)
    }
  }

  const draftNeed = async () => {
    if (!form.skill_id || draftBusy) return
    setError(null)
    setDraftSource('')
    setDraftBusy(true)
    try {
      const result = await api('/ai/descriptions/draft/', {
        method: 'POST',
        body: { kind: 'need', skill_id: Number(form.skill_id), notes: form.description },
      })
      setForm((current) => ({ ...current, description: result.description }))
      setDraftSource(result.source)
    } catch (err) {
      setError(err)
    } finally {
      setDraftBusy(false)
    }
  }

  const removeNeed = async (need) => {
    setError(null)
    try {
      await api(`/needs/${need.id}/`, { method: 'DELETE', confirmed: true })
      load()
    } catch (err) {
      setError(err)
    }
  }

  return (
    <>
      <h1>Skills I want to learn</h1>
      <p className={muted}>Needs feed the AI matching engine, so describe what you want to learn.</p>
      <AIStatusNotice />
      <Error error={error} />
      {notice && <p className={muted}>{notice}</p>}
      <div className={`${grid} mt-4 mb-8`}>
        <Card title="Post a new need">
          <form onSubmit={addNeed} className="flex flex-col gap-2">
            <Field label="Skill">
              <select value={form.skill_id} required
                onChange={(e) => setForm({ ...form, skill_id: e.target.value })}>
                <option value="">Choose a skill</option>
                {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="What do you want to learn?">
              <textarea rows={3} maxLength={500} value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="e.g. Python basics for automating reports" />
            </Field>
            <div>
              <button
                className={btnSecondary}
                type="button"
                disabled={!form.skill_id || draftBusy || (aiStatus && !aiStatus.chat_enabled && !aiStatus.mock_fallback) || needs.some((need) => need.skill.id === Number(form.skill_id))}
                onClick={draftNeed}
              >
                {draftBusy ? 'Drafting…' : 'Draft with AI'}
              </button>
              {needs.some((need) => need.skill.id === Number(form.skill_id)) && (
                <p className={`${muted} mb-0 mt-2 text-sm`}>You already have a need for this skill.</p>
              )}
              <AIResultSource source={draftSource} />
            </div>
            <button className={btnPrimary} type="submit">Post need</button>
          </form>
        </Card>
        <Card title={`My needs (${needs.length})`}>
          {loading && <SkeletonGrid count={2} />}
          {!loading && !error && needs.length === 0 && <p className={muted}>No needs yet.</p>}
          {needs.map((n) => (
            <div key={n.id} className={`${listItem} items-start justify-between`}>
              <div>
                <strong>{n.skill.name}</strong>
                <p className={muted}>{n.description || 'No description.'}</p>
              </div>
              <button className={btnDanger} onClick={() => setNeedToDelete(n)}>Delete</button>
            </div>
          ))}
        </Card>
      </div>
      <ConfirmActionDialog
        open={confirmPost}
        title="Post this learning need?"
        description="Your selected skill and learning goal will be saved to your account and used for matching recommendations."
        confirmText="Post need"
        onCancel={() => setConfirmPost(false)}
        onConfirm={submitNeed}
      />
      <ConfirmActionDialog
        open={Boolean(needToDelete)}
        title="Delete this learning need?"
        description={needToDelete ? `Remove “${needToDelete.skill.name}” from your learning needs. This does not cancel any existing swap request or session.` : ''}
        confirmText="Delete need"
        onCancel={() => setNeedToDelete(null)}
        onConfirm={() => {
          const need = needToDelete
          setNeedToDelete(null)
          if (need) removeNeed(need)
        }}
      />
    </>
  )
}
