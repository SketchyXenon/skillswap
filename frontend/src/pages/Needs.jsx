import { useCallback, useEffect, useRef, useState } from 'react'
import { Search, Sparkles, Trash2 } from 'lucide-react'
import { api } from '../api.js'
import AIStatusNotice, { AIResultSource, useAIStatus } from '../components/AIStatusNotice.jsx'
import { Card, ConfirmActionDialog, Error, Field, SkeletonGrid, Toast } from '../components/ui.jsx'
import { btnPrimary, card, controlLg, listItem, muted, row } from '../components/ui.jsx'

const fieldBase = 'min-h-[46px] w-full rounded-[10px] border-[1.5px] border-muted px-3.5 py-2.5 text-base focus:border-accent focus:ring-4 focus:ring-accent/25'
const btnRaised = 'inline-flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[10px] border-accent bg-accent px-5 text-[1.05rem] font-bold text-accent-ink shadow-[0_3px_0_var(--accent-dark),0_6px_12px_rgba(37,99,235,0.25)] hover:bg-accent-dark hover:border-accent-dark disabled:cursor-not-allowed disabled:opacity-60'
const btnRaisedSmall = 'inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border px-4 text-[0.92rem] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60'
const btnFind = `${btnRaisedSmall} border-accent bg-accent text-accent-ink shadow-[0_3px_0_var(--accent-dark),0_6px_12px_rgba(37,99,235,0.25)] hover:border-accent-dark hover:bg-accent-dark`
const btnRemove = `${btnRaisedSmall} border-danger bg-danger text-white shadow-[0_3px_0_#8f2a20,0_6px_12px_rgba(192,57,43,0.25)] hover:brightness-90`
const chipBase = 'min-h-10 cursor-pointer rounded-[10px] border-[1.5px] px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const badge = 'inline-flex h-7 items-center rounded-full bg-accent-soft px-2.5 text-[0.8rem] font-bold text-accent-dark'
const LEVEL_LABEL = { BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced' }

function splitUser(user = '') {
  const m = /^(.*?)\s*\((.+)\)$/.exec(user)
  return m ? { name: m[1], id: m[2] } : { name: user.replace(/\s*\(\s*\)\s*$/, ''), id: '' }
}

export default function Needs() {
  const [needs, setNeeds] = useState([])
  const [loading, setLoading] = useState(true)
  const [skills, setSkills] = useState([])
  const [teacherOffers, setTeacherOffers] = useState([])
  const [skillFilter, setSkillFilter] = useState('ALL')
  const [query, setQuery] = useState('')
  const teachersRef = useRef(null)
  const [myOffers, setMyOffers] = useState([])
  const [requestingId, setRequestingId] = useState(null)
  const [requestForm, setRequestForm] = useState({ offered_offer: '', message: '' })
  const [sendingId, setSendingId] = useState(null)
  const [requestErrors, setRequestErrors] = useState({})
  const [sentIds, setSentIds] = useState([])
  const [form, setForm] = useState({ skill_id: '', description: '' })
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState('')
  const [needToDelete, setNeedToDelete] = useState(null)
  const [deleteError, setDeleteError] = useState("")
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [confirmPost, setConfirmPost] = useState(false)
  const [postError, setPostError] = useState("")
  const [postBusy, setPostBusy] = useState(false)
  const [pendingRequestId, setPendingRequestId] = useState(null)
  const [draftBusy, setDraftBusy] = useState(false)
  const [draftSource, setDraftSource] = useState('')
  const { status: aiStatus } = useAIStatus()

  const load = useCallback(() => {
    Promise.all([api('/needs/?mine=1'), api('/skills/'), api('/offers/'), api('/offers/?mine=1')])
      .then(([needList, skillList, browse, own]) => {
        const ownIds = new Set(own.map((offer) => offer.id))
        setNeeds(needList)
        setSkills(skillList)
        setMyOffers(own.filter((offer) => offer.is_active))
        setTeacherOffers(browse.filter((offer) => !ownIds.has(offer.id)))
      })
      .catch(setError)
      .finally(() => setLoading(false))
  }, [])

  useEffect(load, [load])

  const addNeed = (event) => {
    event.preventDefault()
    setPostError("")
    setConfirmPost(true)
  }

  const submitNeed = async () => {
    if (postBusy) return
    setPostError("")
    setPostBusy(true)
    setError(null)
    try {
      await api('/needs/', { method: 'POST', body: { ...form, skill_id: Number(form.skill_id) }, confirmed: true })
      setForm({ skill_id: '', description: '' })
      setNotice('Need posted. Check Matches to see who can teach it.')
      setConfirmPost(false)
      load()
    } catch (err) {
      setPostError(err.message)
    } finally {
      setPostBusy(false)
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
    if (!need || deleteBusy) return
    setDeleteBusy(true)
    setDeleteError("")
    setError(null)
    try {
      await api(`/needs/${need.id}/`, {
        method: 'DELETE',
        body: { confirm_delete_id: String(need.id) },
        confirmed: true,
      })
      setNotice('Learning need deleted. It has been removed from your matching preferences.')
      setNeedToDelete(null)
      load()
    } catch (err) {
      setDeleteError(err.message)
    } finally {
      setDeleteBusy(false)
    }
  }

  const openRequestForm = (offerId) => {
    setRequestErrors((current) => ({ ...current, [offerId]: null }))
    setRequestForm({ offered_offer: myOffers[0] ? String(myOffers[0].id) : '', message: '' })
    setRequestingId((current) => current === offerId ? null : offerId)
  }

  const sendRequest = (event, requestedOfferId) => {
    event.preventDefault()
    if (sendingId) return
    setPendingRequestId(requestedOfferId)
  }

  const performSendRequest = async () => {
    const requestedOfferId = pendingRequestId
    if (!requestedOfferId || sendingId) return
    setRequestErrors((current) => ({ ...current, [requestedOfferId]: null }))
    setSendingId(requestedOfferId)
    setRequestErrors((current) => ({ ...current, [requestedOfferId]: null }))
    try {
      await api('/swap-requests/', {
        method: 'POST',
        body: {
          offered_offer_id: Number(requestForm.offered_offer),
          requested_offer_id: requestedOfferId,
          message: requestForm.message,
        },
        confirmed: true,
      })
      setSentIds((current) => [...current, requestedOfferId])
      setRequestingId(null)
      setPendingRequestId(null)
    } catch (err) {
      setRequestErrors((current) => ({ ...current, [requestedOfferId]: err }))
    } finally {
      setSendingId(null)
    }
  }

  const hasNeed = needs.some((need) => need.skill.id === Number(form.skill_id))
  const draftDisabled = !form.skill_id || draftBusy || hasNeed ||
    Boolean(aiStatus && !aiStatus.chat_enabled && !aiStatus.mock_fallback)

  const neededIds = new Set(needs.map((need) => need.skill.id))
  const activeFilter = neededIds.has(skillFilter) ? skillFilter : 'ALL'
  const matching = teacherOffers.filter((offer) => neededIds.has(offer.skill.id))
  const needle = query.trim().toLowerCase()
  const visibleOffers = matching.filter((offer) =>
    (activeFilter === 'ALL' || offer.skill.id === activeFilter) &&
    (!needle || `${offer.skill.name} ${offer.description}`.toLowerCase().includes(needle)),
  )

  const findTeachers = (skillId) => {
    setSkillFilter(skillId)
    setQuery('')
    teachersRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      <h1>Skill Needs</h1>
      <p className={`${muted} mt-1`}>Tell us what you want to learn, and see who can teach you.</p>
      <AIStatusNotice />
      <Error error={error} />
      <Toast message={notice} onDismiss={() => setNotice('')} />

      <div className="mt-6 mb-10 grid items-start gap-6 lg:grid-cols-[1.15fr_1fr]">
        <section className={`${card} overflow-hidden rounded-[10px]`}>
          <div className="p-6 pb-0">
            <h3 className="m-0 text-[1.4rem]">Post a new need</h3>
            <p className={`mb-0 mt-1 text-[0.95rem] ${muted}`}>Fill in two things and you’re done.</p>
          </div>

          <form onSubmit={addNeed} className="flex flex-col gap-5 p-[clamp(0.75rem,2.5vw,1.25rem)]">
            <Field label="1. Skill">
              <select className={`${controlLg} ${fieldBase}`} value={form.skill_id} required
                onChange={(e) => setForm({ ...form, skill_id: e.target.value })}>
                <option value="">Choose a skill</option>
                {skills.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </Field>
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="need-description" className="text-sm font-semibold">2. What do you want to learn?</label>
                <button type="button" onClick={draftNeed} disabled={draftDisabled}
                  title={!form.skill_id ? 'Choose a skill first' : undefined}
                  className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[10px] border-[1.5px] border-accent bg-card px-3.5 text-sm font-bold text-accent hover:border-accent hover:bg-accent-soft hover:text-accent-dark disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-card disabled:hover:text-accent">
                  <Sparkles size={16} aria-hidden="true" />
                  {draftBusy ? 'Drafting…' : 'Draft with AI'}
                </button>
              </div>
              <textarea id="need-description" className={`${controlLg} ${fieldBase}`} rows={4} maxLength={500} value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Example: I want to build pivot tables for my class reports." />
              {hasNeed && <p className={`${muted} mb-0 mt-2 text-sm`}>You already have a need for this skill.</p>}
              <AIResultSource source={draftSource} />
            </div>
            <button type="submit" className={btnRaised} disabled={hasNeed}>Post need</button>
          </form>
        </section>

        <Card title={`My needs (${needs.length})`}>
          {loading && <SkeletonGrid count={2} />}
          {!loading && !error && needs.length === 0 && (
            <div className="mt-4 rounded-[14px] border-2 border-dashed border-muted px-6 py-10 text-center">
              <p className="m-0 text-lg font-bold">You haven’t posted a need yet</p>
              <p className={`${muted} mt-1 mb-0 text-[0.95rem]`}>Use the form to add your first skill to learn.</p>
            </div>
          )}
          {needs.map((n) => {
            const count = matching.filter((offer) => offer.skill.id === n.skill.id).length
            return (
              <div key={n.id} className={`${listItem} flex-col items-stretch gap-3 py-3`}>
                <div>
                  <strong>{n.skill.name}</strong> <span className={badge}>{count} {count === 1 ? 'offer' : 'offers'}</span>
                  <p className={`${muted} break-words`}>{n.description || 'No description.'}</p>
                </div>
                <div className={`${row} w-full justify-between`}>
                  <button type="button" className={btnFind} onClick={() => findTeachers(n.skill.id)}>Find Similar Interest</button>
                  <button type="button" className={btnRemove} onClick={() => { setDeleteError(""); setNeedToDelete(n) }}>
                    <Trash2 size={16} aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>
            )
          })}
        </Card>
      </div>

      <hr className="mt-10 border-0 border-t border-muted opacity-40" />

      <div ref={teachersRef} className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0">Students who can teach you</h2>
        <div className="relative w-full sm:w-72">
          <label htmlFor="teacher-search" className="sr-only">Search offers</label>
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input id="teacher-search" type="search" className={`${fieldBase} !pl-10`} placeholder="Search skills"
            value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-2" role="group" aria-label="Filter by skill">
        {[{ id: 'ALL', name: 'All my needs' }, ...needs.map((n) => n.skill)].map((skill) => (
          <button key={skill.id} type="button" aria-pressed={activeFilter === skill.id} onClick={() => setSkillFilter(skill.id)}
            className={`${chipBase} ${activeFilter === skill.id
              ? 'border-ink bg-ink text-canvas hover:border-ink hover:bg-ink'
              : 'border-muted bg-card text-ink hover:border-accent hover:bg-card'}`}>
            {skill.name}
          </button>
        ))}
      </div>

      <div className="mt-5 mb-8 grid items-start gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(18.75rem,100%),1fr))]">
        {loading && <SkeletonGrid count={3} />}
        {!loading && !error && visibleOffers.length === 0 && (
          <p className={muted}>
            {needs.length === 0 ? 'Post a need to see who can teach you.'
              : matching.length === 0 ? 'No one is offering these skills yet.'
                : 'No offers match. Try another skill or word.'}
          </p>
        )}
        {visibleOffers.map((o) => {
          const { name, id } = splitUser(o.user)
          return (
            <article key={o.id} className="flex flex-col gap-3.5 rounded-2xl border border-line bg-card p-[1.4rem] shadow-card">
              <div className="flex items-center justify-between gap-2.5">
                <h3 className="m-0 text-xl">{o.skill.name}</h3>
                <span className={badge}>{LEVEL_LABEL[o.level] ?? o.level}</span>
              </div>
              <p className="m-0 break-words leading-normal">{o.description}</p>
              <div className="mt-auto flex items-center gap-3 border-t border-line pt-3.5">
                <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-accent-soft font-bold text-accent-dark" aria-hidden="true">
                  {name.charAt(0).toUpperCase()}
                </div>
                <div className="text-sm leading-snug">
                  <div className="font-semibold">{name}{id && ` · ${id}`}</div>
                  {o.availability && <div className="text-muted">Available: {o.availability}</div>}
                </div>
              </div>
              <button type="button" className={btnPrimary} disabled={sentIds.includes(o.id)} onClick={() => openRequestForm(o.id)}>
                {sentIds.includes(o.id) ? 'Request sent' : requestingId === o.id ? 'Close' : 'Request swap'}
              </button>
              {sentIds.includes(o.id) && (
                <p role="status" className={`${muted} m-0 text-sm`}>Check the Sent tab on the Requests page.</p>
              )}
              {requestingId === o.id && (
                <form onSubmit={(e) => sendRequest(e, o.id)} className="flex flex-col gap-2 border-t border-line pt-3">
                  {myOffers.length === 0 ? (
                    <p className={`${muted} m-0`}>
                      A swap needs something to give back. Post an offer on the Offers page first, then come back here.
                    </p>
                  ) : (
                    <>
                      <Field label="What will you teach in return?">
                        <select required className={`${controlLg} ${fieldBase}`} value={requestForm.offered_offer}
                          onChange={(e) => setRequestForm({ ...requestForm, offered_offer: e.target.value })}>
                          {myOffers.map((mine) => <option key={mine.id} value={mine.id}>{mine.skill.name}</option>)}
                        </select>
                      </Field>
                      <Field label="Message (optional)">
                        <textarea rows={2} maxLength={300} className={`${controlLg} ${fieldBase}`} value={requestForm.message}
                          onChange={(e) => setRequestForm({ ...requestForm, message: e.target.value })}
                          placeholder="Hi! I'd love to swap skills with you." />
                      </Field>
                      <button className={btnPrimary} type="submit" disabled={sendingId === o.id}>
                        {sendingId === o.id ? 'Sending…' : 'Send request'}
                      </button>
                    </>
                  )}
                </form>
              )}
            </article>
          )
        })}
      </div>

      <ConfirmActionDialog
        open={confirmPost}
        title="Post this learning need?"
        description="Your selected skill and learning goal will be saved to your account and used for matching recommendations."
        confirmText="Post need"
        tone="primary"
        inlineError={postError}
        confirmDisabled={postBusy}
        cancelDisabled={postBusy}
        onCancel={() => {
          setConfirmPost(false)
          setPostError("")
        }}
        onConfirm={submitNeed}
      />
      <ConfirmActionDialog
        open={Boolean(pendingRequestId)}
        title="Send this swap request?"
        description="This sends your selected offer and message to the other member. They can accept or decline it from Swap requests."
        confirmText="Send request"
        tone="primary"
        inlineError={pendingRequestId ? requestErrors[pendingRequestId]?.message : ""}
        confirmDisabled={Boolean(sendingId)}
        cancelDisabled={Boolean(sendingId)}
        onCancel={() => {
          if (pendingRequestId) {
            setRequestErrors((current) => ({ ...current, [pendingRequestId]: null }))
          }
          setPendingRequestId(null)
        }}
        onConfirm={performSendRequest}
      />
      <ConfirmActionDialog
        open={Boolean(needToDelete)}
        title="Delete this learning need?"
        description={needToDelete ? `Remove “${needToDelete.skill.name}” from your learning needs. This does not cancel any existing swap request or session.` : ''}
        confirmText="Continue to final check"
        secondConfirmText="DELETE"
        finalConfirmText="Delete permanently"
        tone="danger"
        inlineError={deleteError}
        confirmDisabled={deleteBusy}
        cancelDisabled={deleteBusy}
        onCancel={() => {
          setNeedToDelete(null)
          setDeleteError("")
        }}
        onConfirm={() => {
          removeNeed(needToDelete)
        }}
      />
    </>
  )
}
