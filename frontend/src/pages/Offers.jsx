import { useCallback, useEffect, useState } from 'react'
import { api } from '../api.js'
import AIStatusNotice, { AIResultSource, useAIStatus } from '../components/AIStatusNotice.jsx'
import { Card, ConfirmActionDialog, Error, Field, SkeletonGrid } from '../components/ui.jsx'
import { btnDanger, btnPrimary, btnPrimaryFull, btnSecondary, controlLg, grid, gridLg, listItem, muted, row, tagDefault, tagInactive } from '../components/ui.jsx'

const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']

export default function Offers() {
  const [offers, setOffers] = useState([])
  const [loading, setLoading] = useState(true)
  const [mine, setMine] = useState([])
  const [skills, setSkills] = useState([])
  const [form, setForm] = useState({ skill_id: '', description: '', level: 'BEGINNER', availability: '' })
  const [error, setError] = useState(null)
  const [showSuccess, setShowSuccess] = useState(false) /*replace the noticetype with modal*/
  const [confirmAction, setConfirmAction] = useState(null)
  const [draftBusy, setDraftBusy] = useState(false)
  const [draftSource, setDraftSource] = useState('')
  const { status: aiStatus } = useAIStatus()

  const load = useCallback(() => {
    Promise.all([api('/offers/'), api('/offers/?mine=1'), api('/skills/')])
      .then(([browse, own, skillList]) => { setOffers(browse); setMine(own); setSkills(skillList) })
      .catch(setError)
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const addOffer = (event) => {
    event.preventDefault()
    setConfirmAction({
      title: 'Publish this skill offer?',
      description: 'This offer will appear in browsing and can be used for future matches and swap requests.',
      confirmText: 'Publish offer',
      run: publishOffer,
    })
  }

  const publishOffer = async () => {
    setError(null)
    try {
      await api('/offers/', { method: 'POST', body: { ...form, skill_id: Number(form.skill_id) } })
      setForm({ skill_id: '', description: '', level: 'BEGINNER', availability: '' })
      setShowSuccess(true)
      setConfirmAction(null)
      load()
    } catch (err) {
      setError(err)
    }
  }

  const draftOffer = async () => {
    if (!form.skill_id || draftBusy) return
    setError(null)
    setDraftSource('')
    setDraftBusy(true)
    try {
      const result = await api('/ai/descriptions/draft/', {
        method: 'POST',
        body: { kind: 'offer', skill_id: Number(form.skill_id), notes: form.description },
      })
      setForm((current) => ({ ...current, description: result.description }))
      setDraftSource(result.source)
    } catch (err) {
      setError(err)
    } finally {
      setDraftBusy(false)
    }
  }

  const toggleActive = async (offer) => {
    setError(null)
    try {
      await api(`/offers/${offer.id}/`, { method: 'PATCH', body: { is_active: !offer.is_active }, confirmed: true })
      load()
    } catch (err) {
      setError(err)
    }
  }

  const removeOffer = async (offer) => {
    setError(null)
    try {
      await api(`/offers/${offer.id}/`, { method: 'DELETE', confirmed: true })
      load()
    } catch (err) {
      setError(err)
    }
  }

  return (
    <>
      <h1>Skill Offers</h1>
      <p className={muted}>What students can teach.</p>
      <AIStatusNotice />
      <Error error={error} />
      <div className={`${gridLg} mt-5 mb-10`}>
        <Card title="Post a new offer" titleClass="mt-[0.6rem] mb-4 border-b border-line pb-[0.6rem] text-[clamp(1.2rem,2.5vw,1.5rem)]">
          <form onSubmit={addOffer} className="flex flex-col gap-3">
            <Field label="Skill">
              <select className={controlLg} value={form.skill_id} required
                onChange={(e) => setForm({ ...form, skill_id: e.target.value })}>
                <option value="">Choose a skill</option>
                {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <Field label="Description">
              <textarea className={controlLg} required rows={4} maxLength={500} value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="What exactly will you teach?" />
            </Field>
            <div>
              <button
                type="button"
                className={btnSecondary}
                disabled={!form.skill_id || draftBusy || (aiStatus && !aiStatus.chat_enabled && !aiStatus.mock_fallback) || mine.some((offer) => offer.skill.id === Number(form.skill_id))}
                onClick={draftOffer}
              >
                {draftBusy ? 'Drafting…' : 'Draft with AI'}
              </button>
              {mine.some((offer) => offer.skill.id === Number(form.skill_id)) && (
                <p className={`${muted} mb-0 mt-2 text-sm`}>You already have an offer for this skill.</p>
              )}
              <AIResultSource source={draftSource} />
            </div>
            <Field label="Level">
              <select className={controlLg} value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}>
                {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </Field>
            <Field label="Availability (optional)">
              <input className={controlLg} value={form.availability} placeholder="Weeknights, weekends..."
                onChange={(e) => setForm({ ...form, availability: e.target.value })} />
            </Field>
            <button type="submit" className={btnPrimaryFull}>Post offer</button>
          </form>
        </Card>
        <Card title={`My offers (${mine.length})`}>
          {loading && <SkeletonGrid count={2} />}
          {!loading && !error && mine.length === 0 && <p className={muted}>No offers yet.</p>}
          {mine.map((o) => (
            <div key={o.id} className={`${listItem} flex-col items-stretch gap-3 py-3`}>
              <div>
                <strong>{o.skill.name}</strong> <span className={tagDefault}>{o.level}</span>
                {!o.is_active && <span className="tag inactive">inactive</span>}
                <p className={muted}>{o.description}</p>
              </div>
              <div className={`${row} w-full justify-between`}>
                <button className={btnPrimary} onClick={() => setConfirmAction({
                  title: `${o.is_active ? 'Deactivate' : 'Activate'} this offer?`,
                  description: o.is_active
                    ? `Deactivate “${o.skill.name}” to hide it from browsing and new matches. You can reactivate it later; existing swap history stays unchanged.`
                    : `Reactivate “${o.skill.name}” to make it available in browsing and future match updates.`,
                  confirmText: o.is_active ? 'Deactivate offer' : 'Activate offer',
                  run: () => toggleActive(o),
                })}>{o.is_active ? 'Deactivate' : 'Activate'}</button>
                <button className={btnDanger} onClick={() => setConfirmAction({
                  title: 'Delete this offer?',
                  description: `Permanently remove “${o.skill.name}” from your offers. If it is linked to swap history, deletion will be blocked; deactivate it instead.`,
                  confirmText: 'Delete offer',
                  run: () => removeOffer(o),
                })}>Delete</button>
              </div>
            </div>
          ))}
        </Card>
      </div>
      <h2>Browse offers from other students</h2>
      <div className={`${grid} mt-4 mb-8`}>
        {loading && <SkeletonGrid count={3} />}
        {!loading && !error && offers.length === 0 && <p className={muted}>No active offers yet.</p>}
        {offers.map((o) => (
          <Card key={o.id} title={o.skill.name}>
            <span className={tagDefault}>{o.level}</span>
            <p>{o.description}</p>
            <p className={muted}>by {o.user}{o.availability ? ` - ${o.availability}` : ''}</p>
          </Card>
        ))}
      </div>
        {showSuccess && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-[#061826]/55 p-4 backdrop-blur-[2px] animate-modal-fade" onClick={() => setShowSuccess(false)}>
          <div className="w-full max-w-[420px] rounded-2xl border border-line bg-card p-[1.75rem_1.5rem_1.25rem] text-center shadow-modal animate-modal-pop max-xs:p-[1.5rem_1.1rem_1rem]" role="dialog" aria-modal="true" aria-labelledby="offer-success-title" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-[0.9rem] flex h-16 w-16 items-center justify-center rounded-full text-white bg-[linear-gradient(145deg,#083154,#063074)]" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor"
                strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <h3 className="mt-0 mb-[0.4rem] text-[1.35rem] text-ink" id="offer-success-title">Offer Posted!</h3>
            <p className="mt-0 mb-5 text-[0.95rem] leading-normal text-muted">Your skill offer has been published and is now visible to other students.</p>
            <div className="flex justify-center gap-[0.6rem] max-xs:flex-col-reverse [&>button]:max-xs:w-full">
              <button className="cursor-pointer rounded-[10px] px-6 py-[0.55rem] font-semibold text-white bg-accent hover:bg-accent-dark" onClick={() => setShowSuccess(false)}>Got it</button>
            </div>
          </div>
        </div>
      )}
      <ConfirmActionDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title}
        description={confirmAction?.description}
        confirmText={confirmAction?.confirmText}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const run = confirmAction?.run
          setConfirmAction(null)
          run?.()
        }}
      />
    </>
  )
}
