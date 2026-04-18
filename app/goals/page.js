'use client'
import { useEffect, useState } from 'react'
import { createClient } from '../../lib/supabase'
import AppLayout from '../../components/AppLayout'

const CATS = ['career','health','finance','learning']
const CAT_LABELS = { career:'Career', health:'Health', finance:'Finance', learning:'Learning' }
const CAT_COLORS = {
  career:   { bg:'#EEF2FF', text:'#3730A3', border:'#C7D2FE' },
  health:   { bg:'#F0FDF4', text:'#166534', border:'#BBF7D0' },
  finance:  { bg:'#EFF6FF', text:'#1E40AF', border:'#BFDBFE' },
  learning: { bg:'#FAF5FF', text:'#6B21A8', border:'#E9D5FF' },
}

function pct(goal) {
  const logs = goal.progress_logs || []
  const base = logs.length ? Number(logs[0].value) : Number(goal.current_value)
  const cur  = logs.length ? Number(logs[logs.length-1].value) : Number(goal.current_value)
  const range = Number(goal.target_value) - base
  if (!range) return 0
  return Math.min(100, Math.max(0, Math.round(((cur - base) / range) * 100)))
}

function Input({ label, ...props }) {
  return (
    <div>
      <label style={{ fontSize: 12, fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: 5 }}>{label}</label>
      <input {...props} style={{ width: '100%', border: '1.5px solid #E5E7EB', borderRadius: 8, padding: '8px 12px', fontSize: 13, color: '#111827', outline: 'none', background: '#fff', ...props.style }} onFocus={e => e.target.style.borderColor = '#6366F1'} onBlur={e => e.target.style.borderColor = '#E5E7EB'} />
    </div>
  )
}

export default function Goals() {
  const [goals, setGoals] = useState([])
  const [expanded, setExpanded] = useState(null)
  const [showGoalModal, setShowGoalModal] = useState(false)
  const [showLogModal, setShowLogModal] = useState(null)
  const [showStratModal, setShowStratModal] = useState(null)
  const [showMicroModal, setShowMicroModal] = useState(null)
  const [logVal, setLogVal] = useState('')
  const [logNote, setLogNote] = useState('')
  const [stratTitle, setStratTitle] = useState('')
  const [microTitle, setMicroTitle] = useState('')
  const [microFreq, setMicroFreq] = useState('weekly')
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ title:'', category:'career', unit:'', current_value:'', target_value:'', months:'' })
  const supabase = createClient()

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data } = await supabase.from('goals')
      .select('*, progress_logs(value, logged_at), strategies(*, micro_goals(*))')
      .eq('user_id', user.id).order('created_at', { ascending: false })
    setGoals(data || [])
  }

  useEffect(() => { load() }, [])

  async function saveGoal() {
    if (!form.title) return
    setSaving(true)
    const { data: { user } } = await supabase.auth.getUser()
    await supabase.from('goals').insert({
      user_id: user.id, title: form.title, category: form.category,
      unit: form.unit || 'units',
      current_value: parseFloat(form.current_value) || 0,
      target_value: parseFloat(form.target_value) || 100,
      months: parseInt(form.months) || 12,
    })
    await load()
    setShowGoalModal(false)
    setForm({ title:'', category:'career', unit:'', current_value:'', target_value:'', months:'' })
    setSaving(false)
  }

  async function logProgress() {
    if (!logVal) return
    setSaving(true)
    await supabase.from('progress_logs').insert({ goal_id: showLogModal, value: parseFloat(logVal), note: logNote })
    await load()
    setShowLogModal(null); setLogVal(''); setLogNote('')
    setSaving(false)
  }

  async function addStrategy() {
    if (!stratTitle) return
    setSaving(true)
    await supabase.from('strategies').insert({ goal_id: showStratModal, title: stratTitle })
    await load()
    setShowStratModal(null); setStratTitle('')
    setSaving(false)
  }

  async function addMicroGoal(goalId, stratId) {
    if (!microTitle) return
    setSaving(true)
    await supabase.from('micro_goals').insert({ goal_id: goalId, strategy_id: stratId, title: microTitle, frequency: microFreq })
    await load()
    setShowMicroModal(null); setMicroTitle(''); setMicroFreq('weekly')
    setSaving(false)
  }

  async function toggleMicro(id, val) {
    await supabase.from('micro_goals').update({ is_done: !val }).eq('id', id)
    await load()
  }

  async function deleteGoal(id) {
    if (!confirm('Delete this goal?')) return
    await supabase.from('goals').delete().eq('id', id)
    setGoals(prev => prev.filter(g => g.id !== id))
    if (expanded === id) setExpanded(null)
  }

  return (
    <AppLayout title="My goals">
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
        <button onClick={() => setShowGoalModal(true)} style={{ background: '#6366F1', color: '#fff', border: 'none', borderRadius: 10, padding: '10px 20px', fontSize: 13, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 7 }}>
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2"><line x1="7" y1="1" x2="7" y2="13"/><line x1="1" y1="7" x2="13" y2="7"/></svg>
          New goal
        </button>
      </div>

      {goals.length === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 24px', background: '#fff', border: '1px dashed #E5E7EB', borderRadius: 16 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>🎯</div>
          <div style={{ fontSize: 14, color: '#9CA3AF' }}>No goals yet — add your first outcome goal above</div>
        </div>
      )}

      {goals.map(goal => {
        const p = pct(goal)
        const c = CAT_COLORS[goal.category] || CAT_COLORS.career
        const isExp = expanded === goal.id
        const curVal = goal.progress_logs?.length ? Number(goal.progress_logs[goal.progress_logs.length-1].value) : Number(goal.current_value)

        return (
          <div key={goal.id} style={{ background: '#fff', border: `1px solid ${isExp ? '#C7D2FE' : '#F3F4F6'}`, borderRadius: 16, marginBottom: 14, overflow: 'hidden', transition: 'border-color 0.2s' }}>
            {/* Goal header */}
            <div onClick={() => setExpanded(isExp ? null : goal.id)} style={{ padding: '18px 20px', cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 12 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7 }}>
                    <span style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}`, borderRadius: 20, padding: '2px 9px', fontSize: 11, fontWeight: 500 }}>{CAT_LABELS[goal.category]}</span>
                    <span style={{ fontSize: 11, color: '#9CA3AF' }}>Layer 1 — Outcome goal</span>
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#111827' }}>{goal.title}</div>
                  <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 3 }}>
                    Current: {curVal.toFixed(1)} {goal.unit} → Target: {goal.target_value} {goal.unit} · {goal.months} months
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, marginLeft: 16 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 26, fontWeight: 700, color: '#6366F1' }}>{p}%</div>
                    <div style={{ fontSize: 11, color: '#9CA3AF' }}>complete</div>
                  </div>
                  <button onClick={e => { e.stopPropagation(); deleteGoal(goal.id) }} style={{ background: 'none', border: '1px solid #F3F4F6', borderRadius: 7, width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#D1D5DB' }}>
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5"><line x1="1" y1="1" x2="11" y2="11"/><line x1="11" y1="1" x2="1" y2="11"/></svg>
                  </button>
                </div>
              </div>
              <div style={{ background: '#F3F4F6', borderRadius: 99, height: 5, overflow: 'hidden' }}>
                <div style={{ height: '100%', borderRadius: 99, background: '#6366F1', width: `${p}%`, transition: 'width 0.5s' }} />
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button onClick={e => { e.stopPropagation(); setShowLogModal(goal.id) }} style={{ fontSize: 12, color: '#6366F1', background: '#EEF2FF', border: 'none', borderRadius: 7, padding: '5px 12px', fontWeight: 500 }}>
                  + Log progress
                </button>
                <button onClick={e => { e.stopPropagation(); setShowStratModal(goal.id) }} style={{ fontSize: 12, color: '#6B7280', background: '#F9FAFB', border: '1px solid #F3F4F6', borderRadius: 7, padding: '5px 12px' }}>
                  + Strategy
                </button>
                <span style={{ marginLeft: 'auto', fontSize: 12, color: '#9CA3AF', alignSelf: 'center' }}>{isExp ? '↑ collapse' : '↓ expand'}</span>
              </div>
            </div>

            {/* Layers 2 & 3 */}
            {isExp && (
              <div style={{ borderTop: '1px solid #F9FAFB', padding: '16px 20px', background: '#FAFAFA' }}>
                {(!goal.strategies || goal.strategies.length === 0) ? (
                  <div style={{ fontSize: 13, color: '#9CA3AF', textAlign: 'center', padding: '16px 0' }}>
                    No strategies yet — add your first approach to achieving this goal
                  </div>
                ) : goal.strategies.map(strat => (
                  <div key={strat.id} style={{ marginBottom: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <div>
                        <span style={{ fontSize: 10, fontWeight: 600, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Layer 2 — Strategy</span>
                        <div style={{ fontSize: 14, fontWeight: 600, color: '#374151', marginTop: 1 }}>{strat.title}</div>
                      </div>
                      <button onClick={() => setShowMicroModal({ goalId: goal.id, stratId: strat.id })} style={{ fontSize: 11, color: '#6366F1', background: '#EEF2FF', border: 'none', borderRadius: 6, padding: '4px 10px', fontWeight: 500 }}>
                        + Micro goal
                      </button>
                    </div>
                    {strat.micro_goals?.length > 0 && (
                      <div style={{ paddingLeft: 12, borderLeft: '2px solid #E5E7EB' }}>
                        <div style={{ fontSize: 10, fontWeight: 600, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>Layer 3 — Micro goals</div>
                        {strat.micro_goals.map(mg => (
                          <div key={mg.id} onClick={() => toggleMicro(mg.id, mg.is_done)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 0', cursor: 'pointer', borderBottom: '1px solid #F3F4F6' }}>
                            <div style={{ width: 16, height: 16, borderRadius: 4, border: `1.5px solid ${mg.is_done ? '#6366F1' : '#D1D5DB'}`, background: mg.is_done ? '#6366F1' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'all 0.15s' }}>
                              {mg.is_done && <svg width="9" height="9" viewBox="0 0 9 9" fill="none"><path d="M1.5 4.5l2 2L7.5 2" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                            </div>
                            <span style={{ fontSize: 13, color: mg.is_done ? '#9CA3AF' : '#374151', textDecoration: mg.is_done ? 'line-through' : 'none' }}>{mg.title}</span>
                            <span style={{ marginLeft: 'auto', fontSize: 11, color: '#D1D5DB', background: '#F9FAFB', borderRadius: 20, padding: '1px 7px' }}>{mg.frequency}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}

      {/* New Goal Modal */}
      {showGoalModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 50 }}>
          <div style={{ background: '#fff', borderRadius: 20, padding: 28, width: '100%', maxWidth: 500, maxHeight: '90vh', overflowY: 'auto', animation: 'fadeIn 0.2s ease' }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: '#111827', margin: '0 0 4px' }}>New outcome goal</h2>
            <p style={{ fontSize: 13, color: '#9CA3AF', marginBottom: 20 }}>Layer 1 — your big measurable target</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Input label="Goal title" value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="e.g. Earn $3,000/month" />
              <div>
                <label style={{ fontSize: 12, fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: 8 }}>Category</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 8 }}>
                  {CATS.map(cat => {
                    const c = CAT_COLORS[cat]
                    const sel = form.category === cat
                    return (
                      <button key={cat} onClick={() => setForm({...form, category: cat})} style={{ border: `1.5px solid ${sel ? '#6366F1' : c.border}`, background: sel ? '#EEF2FF' : c.bg, color: sel ? '#4338CA' : c.text, borderRadius: 8, padding: '8px 12px', fontSize: 13, fontWeight: 500, transition: 'all 0.15s' }}>
                        {CAT_LABELS[cat]}
                      </button>
                    )
                  })}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>
                <Input label="Unit" value={form.unit} onChange={e => setForm({...form, unit: e.target.value})} placeholder="kg, $, pages" />
                <Input label="Current" type="number" value={form.current_value} onChange={e => setForm({...form, current_value: e.target.value})} placeholder="0" />
                <Input label="Target" type="number" value={form.target_value} onChange={e => setForm({...form, target_value: e.target.value})} placeholder="100" />
              </div>
              <Input label="Months to achieve" type="number" value={form.months} onChange={e => setForm({...form, months: e.target.value})} placeholder="12" />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 20 }}>
              <button onClick={() => setShowGoalModal(false)} style={{ padding: '9px 18px', border: '1px solid #E5E7EB', borderRadius: 9, background: 'none', fontSize: 13, color: '#6B7280' }}>Cancel</button>
              <button onClick={saveGoal} disabled={saving || !form.title} style={{ padding: '9px 20px', background: saving ? '#A5B4FC' : '#6366F1', color: '#fff', border: 'none', borderRadius: 9, fontSize: 13, fontWeight: 600 }}>
                {saving ? 'Saving...' : 'Add goal'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Log Progress Modal */}
      {showLogModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 50 }}>
          <div style={{ background: '#fff', borderRadius: 20, padding: 28, width: '100%', maxWidth: 400, animation: 'fadeIn 0.2s ease' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: '#111827', margin: '0 0 16px' }}>Log progress</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Input label="New value" type="number" value={logVal} onChange={e => setLogVal(e.target.value)} placeholder="Enter current value" />
              <div>
                <label style={{ fontSize: 12, fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: 5 }}>Note (optional)</label>
                <textarea value={logNote} onChange={e => setLogNote(e.target.value)} placeholder="What happened this week?" rows={2} style={{ width: '100%', border: '1.5px solid #E5E7EB', borderRadius: 8, padding: '8px 12px', fontSize: 13, color: '#111827', outline: 'none', resize: 'none' }} onFocus={e => e.target.style.borderColor='#6366F1'} onBlur={e => e.target.style.borderColor='#E5E7EB'} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
              <button onClick={() => setShowLogModal(null)} style={{ padding: '9px 18px', border: '1px solid #E5E7EB', borderRadius: 9, background: 'none', fontSize: 13, color: '#6B7280' }}>Cancel</button>
              <button onClick={logProgress} disabled={saving || !logVal} style={{ padding: '9px 20px', background: '#6366F1', color: '#fff', border: 'none', borderRadius: 9, fontSize: 13, fontWeight: 600 }}>
                {saving ? '...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Strategy Modal */}
      {showStratModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 50 }}>
          <div style={{ background: '#fff', borderRadius: 20, padding: 28, width: '100%', maxWidth: 400, animation: 'fadeIn 0.2s ease' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: '#111827', margin: '0 0 4px' }}>Add strategy</h2>
            <p style={{ fontSize: 13, color: '#9CA3AF', marginBottom: 16 }}>Layer 2 — how will you achieve this goal?</p>
            <Input label="Strategy title" value={stratTitle} onChange={e => setStratTitle(e.target.value)} placeholder="e.g. Apply to internships" />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
              <button onClick={() => setShowStratModal(null)} style={{ padding: '9px 18px', border: '1px solid #E5E7EB', borderRadius: 9, background: 'none', fontSize: 13, color: '#6B7280' }}>Cancel</button>
              <button onClick={addStrategy} disabled={saving || !stratTitle} style={{ padding: '9px 20px', background: '#6366F1', color: '#fff', border: 'none', borderRadius: 9, fontSize: 13, fontWeight: 600 }}>
                {saving ? '...' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Micro Goal Modal */}
      {showMicroModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 50 }}>
          <div style={{ background: '#fff', borderRadius: 20, padding: 28, width: '100%', maxWidth: 400, animation: 'fadeIn 0.2s ease' }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: '#111827', margin: '0 0 4px' }}>Add micro goal</h2>
            <p style={{ fontSize: 13, color: '#9CA3AF', marginBottom: 16 }}>Layer 3 — a specific weekly execution target</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Input label="Micro goal" value={microTitle} onChange={e => setMicroTitle(e.target.value)} placeholder="e.g. Apply to 5 companies" />
              <div>
                <label style={{ fontSize: 12, fontWeight: 500, color: '#6B7280', display: 'block', marginBottom: 5 }}>Frequency</label>
                <select value={microFreq} onChange={e => setMicroFreq(e.target.value)} style={{ width: '100%', border: '1.5px solid #E5E7EB', borderRadius: 8, padding: '8px 12px', fontSize: 13, color: '#111827', outline: 'none' }}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 16 }}>
              <button onClick={() => setShowMicroModal(null)} style={{ padding: '9px 18px', border: '1px solid #E5E7EB', borderRadius: 9, background: 'none', fontSize: 13, color: '#6B7280' }}>Cancel</button>
              <button onClick={() => addMicroGoal(showMicroModal.goalId, showMicroModal.stratId)} disabled={saving || !microTitle} style={{ padding: '9px 20px', background: '#6366F1', color: '#fff', border: 'none', borderRadius: 9, fontSize: 13, fontWeight: 600 }}>
                {saving ? '...' : 'Add'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  )
}
