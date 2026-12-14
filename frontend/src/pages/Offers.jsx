import { useCallback, useEffect, useState } from 'react'
import { Search, Sparkles, Trash2 } from 'lucide-react'
import { api } from '../api.js'
import AIStatusNotice, { AIResultSource, useAIStatus } from '../components/AIStatusNotice.jsx'
import { Card, ConfirmActionDialog, Error, Field, SkeletonGrid, Toast } from '../components/ui.jsx'
import { controlLg, listItem, muted, row } from '../components/ui.jsx'

const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED']
const LEVEL_LABEL = { BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced' }

const fieldBase = 'min-h-[46px] w-full rounded-[10px] border-[1.5px] border-muted px-3.5 py-2.5 text-base focus:border-accent focus:ring-4 focus:ring-accent/25'
const btnRaised = 'inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[10px] border-accent bg-accent px-5 text-[1.05rem] font-bold text-accent-ink shadow-[0_3px_0_var(--accent-dark),0_6px_12px_rgba(37,99,235,0.25)] transition-colors hover:bg-accent-dark hover:border-accent-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60'
const btnRaisedSmall = 'inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border px-4 text-[0.92rem] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60'
const btnToggle = `${btnRaisedSmall} border-accent bg-accent text-accent-ink shadow-[0_3px_0_var(--accent-dark),0_6px_12px_rgba(37,99,235,0.25)] hover:border-accent-dark hover:bg-accent-dark`
const btnRemove = `${btnRaisedSmall} border-danger bg-danger text-white shadow-[0_3px_0_#8f2a20,0_6px_12px_rgba(192,57,43,0.25)] hover:brightness-90`
const chipBase = 'min-h-10 cursor-pointer rounded-full border-[1.5px] px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

function LevelBadge({ level }) {
  return (
    <span className="inline-flex h-7 items-center rounded-full bg-accent-soft px-2.5 text-[0.8rem] font-bold text-accent-dark">
      {LEVEL_LABEL[level] ?? level}
    </span>
  )
}

// add student ID beside their names
function splitUser(user = '') {
  const m = /^(.*?)\s*\((.+)\)$/.exec(user)
  return m ? { name: m[1], id: m[2] } : { name: user.replace(/\s*\(\s*\)\s*$/, ''), id: '' }
}

const EMPTY_FORM = { skill_id: '', description: '', level: 'BEGINNER', availability: '', avail_date: '', avail_from: '', avail_to: '' }

// today's date in local time, so the date picker can't pick the past
function todayValue() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

// turns the picker values into the availability text stored on the offer
function formatAvailability({ avail_date, avail_from, avail_to }) {
  if (!avail_date) return ''
  const [y, m, d] = avail_date.split('-').map(Number)
  const day = new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
  const time = (v) => {
    const [h, min] = v.split(':').map(Number)
    return new Date(2000, 0, 1, h, min).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  }
  if (avail_from && avail_to) return `${day}, ${time(avail_from)} – ${time(avail_to)}`
  if (avail_from) return `${day}, from ${time(avail_from)}`
  return day
}

export default function Offers() {
  const [offers, setOffers] = useState([])
  const [loading, setLoading] = useState(true)
  const [mine, setMine] = useState([])
  const [skills, setSkills] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState(null)
  const [showSuccess, setShowSuccess] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [confirmAction, setConfirmAction] = useState(null)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [query, setQuery] = useState('')
  const [levelFilter, setLevelFilter] = useState('ALL')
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
    if ((form.avail_from || form.avail_to) && !form.avail_date) {
      setError(new Error('Choose an availability date.'))
      return
    }
    if (form.avail_to && !form.avail_from) {
      setError(new Error('Choose a start time as well as an end time.'))
      return
    }
    if (form.avail_from && form.avail_to && form.avail_to <= form.avail_from) {
      setError(new Error('Availability end time must be after the start time.'))
      return
    }
    setError(null)
    setConfirmAction({
      title: 'Publish this skill offer?',
      description: 'This offer will appear in browsing and can be used for future matches and swap requests.',
      confirmText: 'Publish offer',
      tone: 'primary',
      run: publishOffer,
    })
  }

  const publishOffer = async () => {
    if (confirmBusy) return
    setConfirmAction((current) => current ? { ...current, inlineError: "" } : current)
    setConfirmBusy(true)
    setError(null)
    try {
      const { avail_date, avail_from, avail_to, ...rest } = form
      const availability = formatAvailability({ avail_date, avail_from, avail_to })
      await api('/offers/', { method: 'POST', body: { ...rest, availability, skill_id: Number(form.skill_id) }, confirmed: true })
      setForm(EMPTY_FORM)
      setSuccessMessage('Your offer is live. Students can discover it and send you a swap request.')
      setShowSuccess(true)
      setConfirmAction(null)
      load()
    } catch (err) {
      setConfirmAction((current) => current ? { ...current, inlineError: err.message } : current)
    } finally {
      setConfirmBusy(false)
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

  const hasOfferForSkill = mine.some((offer) => offer.skill.id === Number(form.skill_id))
  const draftDisabled = !form.skill_id || draftBusy || hasOfferForSkill ||
    Boolean(aiStatus && !aiStatus.chat_enabled && !aiStatus.mock_fallback)

  const toggleActive = async (offer) => {
    if (confirmBusy) return
    setConfirmAction((current) => current ? { ...current, inlineError: "" } : current)
    setConfirmBusy(true)
    setError(null)
    try {
      await api(`/offers/${offer.id}/`, { method: 'PATCH', body: { is_active: !offer.is_active }, confirmed: true })
      setSuccessMessage(`Offer ${offer.is_active ? 'deactivated' : 'activated'}. ${offer.is_active ? 'It is hidden from browsing and new matches.' : 'Students can now discover it and request a swap.'}`)
      setShowSuccess(true)
      setConfirmAction(null)
      load()
    } catch (err) {
      setConfirmAction((current) => current ? { ...current, inlineError: err.message } : current)
    } finally {
      setConfirmBusy(false)
    }
  }

  const removeOffer = async (offer) => {
    if (confirmBusy) return
    setConfirmAction((current) => current ? { ...current, inlineError: "" } : current)
    setConfirmBusy(true)
    setError(null)
    try {
      await api(`/offers/${offer.id}/`, {
        method: 'DELETE',
        body: { confirm_delete_id: String(offer.id) },
        confirmed: true,
      })
      setSuccessMessage('Offer deleted. It has been removed from your skill listings.')
      setShowSuccess(true)
      setConfirmAction(null)
      load()
    } catch (err) {
      setConfirmAction((current) => current ? { ...current, inlineError: err.message } : current)
    } finally {
      setConfirmBusy(false)
    }
  }

  const needle = query.trim().toLowerCase()
  const visibleOffers = offers.filter((o) =>
    (levelFilter === 'ALL' || o.level === levelFilter) &&
    (!needle || `${o.skill.name} ${o.description}`.toLowerCase().includes(needle)),
  )

  return (
    <>
      <h1>Skill Offers</h1>
      <p className={`${muted} mt-1`}>Share a skill you can teach, or browse what other students offer.</p>
      <AIStatusNotice />
      <Error error={error} />

      <div className="mt-6 mb-10 grid items-start gap-6 lg:grid-cols-[1.15fr_1fr]">
        <Card title="Post a new offer" titleClass="mt-[0.6rem] mb-1 text-[1.4rem]">
          <p className={`${muted} mt-0 mb-5 text-[0.95rem]`}>Fill in three things and you’re done.</p>
          <form onSubmit={addOffer} className="flex flex-col gap-5">
            <Field label="1. Skill">
              <select className={`${controlLg} ${fieldBase}`} value={form.skill_id} required
                onChange={(e) => setForm({ ...form, skill_id: e.target.value })}>
                <option value="">Choose a skill</option>
                {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="offer-description" className="text-sm font-semibold">2. What will you teach?</label>
                <button type="button" onClick={draftOffer} disabled={draftDisabled}
                  title={!form.skill_id ? 'Choose a skill first' : undefined}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border-[1.5px] border-accent bg-card px-3.5 text-sm font-bold text-accent hover:border-accent hover:bg-accent-soft hover:text-accent-dark disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-card disabled:hover:text-accent">
                  <Sparkles size={16} aria-hidden="true" />
                  {draftBusy ? 'Drafting…' : 'Draft with AI'}
                </button>
              </div>
              <textarea id="offer-description" className={`${controlLg} ${fieldBase}`} required rows={4} maxLength={500} value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Example: I can teach pivot tables and basic formulas in two sessions." />
              {hasOfferForSkill && <p className={`${muted} mb-0 mt-2 text-sm`}>You already have an offer for this skill.</p>}
              <AIResultSource source={draftSource} />
            </div>
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-1.5 p-0 text-sm font-semibold">3. Level</legend>
              <div className="flex flex-wrap gap-2">
                {LEVELS.map((l) => (
                  <label key={l} className="relative min-w-[8.5rem] flex-1">
                    <input type="radio" name="level" value={l} className="peer absolute opacity-0"
                      checked={form.level === l} onChange={() => setForm({ ...form, level: l })} />
                    <span className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-[10px] border-[1.5px] border-muted bg-card px-3 text-[0.95rem] font-semibold text-ink transition duration-150 active:translate-y-px [input:not(:checked)+&]:hover:-translate-y-px [input:not(:checked)+&]:hover:border-accent [input:not(:checked)+&]:hover:text-accent [input:not(:checked)+&]:hover:shadow-card peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:text-accent-dark peer-focus-visible:ring-4 peer-focus-visible:ring-accent/30">
                      {LEVEL_LABEL[l]}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Availability date (optional)">
              <input type="date" name="avail_date" className={`${controlLg} ${fieldBase}`} min={todayValue()} value={form.avail_date}
                onChange={(e) => setForm({ ...form, avail_date: e.target.value })} />
            </Field>
            <div className="flex flex-wrap gap-3.5">
              <div className="min-w-[8.5rem] flex-1">
                <Field label="From">
                  <input type="time" name="avail_from" className={`${controlLg} ${fieldBase}`} value={form.avail_from}
                    onChange={(e) => setForm({ ...form, avail_from: e.target.value })} />
                </Field>
              </div>
              <div className="min-w-[8.5rem] flex-1">
                <Field label="To">
                  <input type="time" name="avail_to" className={`${controlLg} ${fieldBase}`} value={form.avail_to}
                    onChange={(e) => setForm({ ...form, avail_to: e.target.value })} />
                </Field>
              </div>
            </div>
            <button type="submit" className={btnRaised}>Post offer</button>
          </form>
        </Card>

        <Card title={`My offers (${mine.length})`}>
          {loading && <SkeletonGrid count={2} />}
          {!loading && !error && mine.length === 0 && (
            <div className="mt-4 rounded-[14px] border-2 border-dashed border-muted px-6 py-10 text-center">
              <p className="m-0 text-lg font-bold">You haven’t posted an offer yet</p>
              <p className={`${muted} mt-1 mb-0 text-[0.95rem]`}>Use the form to share your first skill. Your offers will be listed here.</p>
            </div>
          )}
          {mine.map((o) => (
            <div key={o.id} className={`${listItem} flex-col items-stretch gap-3 py-3`}>
              <div>
                <strong>{o.skill.name}</strong> <LevelBadge level={o.level} />
                {!o.is_active && <span className="ml-2 inline-flex h-7 items-center rounded-full border border-muted px-2.5 text-[0.8rem] font-semibold text-muted">Inactive</span>}
                <p className={muted}>{o.description}</p>
              </div>
              <div className={`${row} w-full justify-between`}>
                <button type="button" className={btnToggle} onClick={() => setConfirmAction({
                  title: `${o.is_active ? 'Deactivate' : 'Activate'} this offer?`,
                  description: o.is_active
                    ? `Deactivate “${o.skill.name}” to hide it from browsing and new matches. You can reactivate it later; existing swap history stays unchanged.`
                    : `Reactivate “${o.skill.name}” to make it available in browsing and future match updates.`,
                  confirmText: o.is_active ? 'Deactivate offer' : 'Activate offer',
                  run: () => toggleActive(o),
                })}>{o.is_active ? 'Deactivate' : 'Activate'}</button>
                <button type="button" className={btnRemove} onClick={() => setConfirmAction({
                  title: 'Delete this offer?',
                  description: `Permanently remove “${o.skill.name}” from your offers. If it is linked to swap history, deletion will be blocked; deactivate it instead.`,
                  confirmText: 'Continue to final check',
                  secondConfirmText: 'DELETE',
                  finalConfirmText: 'Delete permanently',
                  run: () => removeOffer(o),
                })}>
                  <Trash2 size={16} aria-hidden="true" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </Card>
      </div>

      <hr className="mt-10 border-0 border-t border-muted opacity-40" />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0">Browse offers from other students</h2>
        <div className="relative w-full sm:w-72">
          <label htmlFor="offer-search" className="sr-only">Search offers</label>
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input id="offer-search" type="search" className={`${fieldBase} !pl-10`} placeholder="Search skills"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-2" role="group" aria-label="Filter by level">
        {['ALL', ...LEVELS].map((l) => (
          <button key={l} type="button" aria-pressed={levelFilter === l} onClick={() => setLevelFilter(l)}
            className={`${chipBase} ${levelFilter === l
              ? 'border-ink bg-ink text-canvas hover:border-ink hover:bg-ink'
              : 'border-muted bg-card text-ink hover:border-accent hover:bg-card'}`}>
            {l === 'ALL' ? 'All levels' : LEVEL_LABEL[l]}
          </button>
        ))}
      </div>

      <div className="mt-5 mb-8 grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(18.75rem,1fr))]">
        {loading && <SkeletonGrid count={3} />}
        {!loading && !error && offers.length === 0 && <p className={muted}>No active offers yet.</p>}
        {!loading && offers.length > 0 && visibleOffers.length === 0 && (
          <p className={muted}>No offers match your search. Try another word or level.</p>
        )}
        {visibleOffers.map((o) => {
          const { name, id } = splitUser(o.user)
          return (
            <article key={o.id} className="flex flex-col gap-3.5 rounded-2xl border border-line bg-card p-[1.4rem] shadow-card">
              <div className="flex items-center justify-between gap-2.5">
                <h3 className="m-0 text-xl">{o.skill.name}</h3>
                <LevelBadge level={o.level} />
              </div>
              <p className="m-0 leading-normal">{o.description}</p>
              <div className="mt-auto flex flex-col gap-3.5">
              <div className="flex items-center gap-3 border-t border-line pt-3.5">
                <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-accent-soft font-bold text-accent-dark" aria-hidden="true">
                  {name.charAt(0).toUpperCase()}
                </div>
                <div className="text-sm leading-snug">
                  <div className="font-semibold">{name}{id && ` · ${id}`}</div>
                  {o.availability && <div className="text-muted">Available: {o.availability}</div>}
                </div>
              </div>
              </div>
            </article>
          )
        })}
      </div>

      <Toast message={showSuccess ? successMessage : ''} onDismiss={() => setShowSuccess(false)} />
      <ConfirmActionDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title}
        description={confirmAction?.description}
        confirmText={confirmAction?.confirmText}
        tone={confirmAction?.tone}
        secondConfirmText={confirmAction?.secondConfirmText}
        finalConfirmText={confirmAction?.finalConfirmText}
        inlineError={confirmAction?.inlineError}
        confirmDisabled={confirmBusy}
        cancelDisabled={confirmBusy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          confirmAction?.run?.()
        }}
      />
    </>
  )
}