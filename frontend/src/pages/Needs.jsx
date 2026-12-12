import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import { Card, ConfirmActionDialog, Error, Field } from '../components/ui.jsx'
import { btnDanger, btnPrimary, grid, listItem, muted } from '../components/ui.jsx'

export default function Needs() {
  const [needs, setNeeds] = useState([])
  const [skills, setSkills] = useState([])
  const [form, setForm] = useState({ skill_id: '', description: '' })
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [needToDelete, setNeedToDelete] = useState(null)

  const load = useCallback(() => {
    Promise.all([api('/needs/?mine=1'), api('/skills/')])
      .then(([needList, skillList]) => { setNeeds(needList); setSkills(skillList) })
      .catch(setError)
  }, [])

  useEffect(load, [load])

  const addNeed = async (event) => {
    event.preventDefault()
    setError(null)
    try {
      await api('/needs/', { method: 'POST', body: { ...form, skill_id: Number(form.skill_id) } })
      setForm({ skill_id: '', description: '' })
      setNotice('Need posted. Check Matches to see who can teach it.')
      load()
    } catch (err) {
      setError(err)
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
              <textarea rows={3} value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="e.g. Python basics for automating reports" />
            </Field>
            <button className={btnPrimary} type="submit">Post need</button>
          </form>
        </Card>
        <Card title={`My needs (${needs.length})`}>
          {needs.length === 0 && <p className={muted}>No needs yet.</p>}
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
        open={Boolean(needToDelete)}
        title="Delete this learning need?"
        description={needToDelete ? `“${needToDelete.skill.name}” will be removed from your needs and matching profile.` : ''}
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
