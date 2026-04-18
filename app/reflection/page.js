'use client'
import { useEffect, useState } from 'react'
import { createClient } from '../../lib/supabase'
import AppLayout from '../../components/AppLayout'

function getWeekStart() {
  const d = new Date()
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  const mon = new Date(d.setDate(diff))
  return mon.toISOString().split('T')[0]
}

export default function Reflection() {
  const [user, setUser] = useState(null)
  const [form, setForm] = useState({ what_worked: '', what_didnt: '', what_to_change: '' })
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [past, setPast] = useState([])
  const weekStart = getWeekStart()
  const supabase = createClient()

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return
      setUser(user)
      const { data } = await supabase.from('reflections').select('*').eq('user_id', user.id).order('week_start', { ascending: false })
      if (data?.length) {
        setPast(data)
        const thisWeek = data.find(r => r.week_start === weekStart)
        if (thisWeek) setForm({ what_worked: thisWeek.what_worked || '', what_didnt: thisWeek.what_didnt || '', what_to_change: thisWeek.what_to_change || '' })
      }
    }
    load()
  }, [])

  async function saveReflection() {
    if (!user) return
    setSaving(true)
    await supabase.from('reflections').upsert({
      user_id: user.id, week_start: weekStart,
      what_worked: form.what_worked, what_didnt: form.what_didnt, what_to_change: form.what_to_change
    }, { onConflict: 'user_id,week_start' })
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
    const { data } = await supabase.from('reflections').select('*').eq('user_id', user.id).order('week_start', { ascending: false })
    setPast(data || [])
    setSaving(false)
  }

  const qs = [
    { key: 'what_worked', label: 'What worked this week?', placeholder: 'e.g. Applied to 5 companies, hit the gym 4 times, stayed consistent with calorie tracking...', color: '#10B981', bg: '#F0FDF4', border: '#BBF7D0' },
    { key: 'what_didnt', label: "What didn't work?", placeholder: 'e.g. Skipped interview prep 3 days, missed the freelance deadline, didn\'t track calories on weekend...', color: '#EF4444', bg: '#FEF2F2', border: '#FECACA' },
    { key: 'what_to_change', label: 'What will you change next week?', placeholder: 'e.g. Block 30 min daily for interview prep, prep meals on Sunday, apply to jobs before 10am...', color: '#6366F1', bg: '#EEF2FF', border: '#C7D2FE' },
  ]

  return (
    <AppLayout title="Weekly reflection">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 24 }}>
        <div>
          <div style={{ background: '#EEF2FF', border: '1px solid #C7D2FE', borderRadius: 12, padding: '12px 16px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6366F1" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            <span style={{ fontSize: 13, color: '#3730A3', fontWeight: 500 }}>
              Week of {new Date(weekStart).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
            </span>
          </div>

          {qs.map(q => (
            <div key={q.key} style={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 16, padding: '20px', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: q.color }} />
                <div style={{ fontSize: 14, fontWeight: 600, color: '#111827' }}>{q.label}</div>
              </div>
              <textarea
                value={form[q.key]}
                onChange={e => setForm({ ...form, [q.key]: e.target.value })}
                placeholder={q.placeholder}
                rows={3}
                style={{ width: '100%', border: `1.5px solid #E5E7EB`, borderRadius: 10, padding: '10px 13px', fontSize: 13, color: '#111827', outline: 'none', resize: 'none', fontFamily: 'inherit', lineHeight: 1.6, background: '#FAFAFA' }}
                onFocus={e => e.target.style.borderColor = q.color}
                onBlur={e => e.target.style.borderColor = '#E5E7EB'}
              />
            </div>
          ))}

          <button onClick={saveReflection} disabled={saving} style={{ width: '100%', padding: '13px', background: saved ? '#10B981' : '#6366F1', color: '#fff', border: 'none', borderRadius: 12, fontSize: 14, fontWeight: 600, transition: 'background 0.3s', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            {saved ? (
              <><svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 7l3.5 3.5L12 3" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg> Saved!</>
            ) : saving ? 'Saving...' : 'Save reflection'}
          </button>
        </div>

        {/* Past reflections */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>Past reflections</div>
          {past.filter(r => r.week_start !== weekStart).length === 0 && (
            <div style={{ fontSize: 13, color: '#9CA3AF', background: '#fff', border: '1px solid #F3F4F6', borderRadius: 12, padding: 16 }}>
              No past reflections yet. Keep going — they'll appear here each week.
            </div>
          )}
          {past.filter(r => r.week_start !== weekStart).map(r => (
            <div key={r.id} style={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 12, padding: '14px 16px', marginBottom: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#6366F1', marginBottom: 8 }}>
                Week of {new Date(r.week_start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </div>
              {r.what_worked && (
                <div style={{ marginBottom: 6 }}>
                  <div style={{ fontSize: 10, fontWeight: 600, color: '#10B981', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2 }}>Worked</div>
                  <div style={{ fontSize: 12, color: '#374151', lineHeight: 1.5 }}>{r.what_worked}</div>
                </div>
              )}
              {r.what_to_change && (
                <div>
                  <div style={{ fontSize: 10, fontWeight: 600, color: '#6366F1', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2 }}>Change</div>
                  <div style={{ fontSize: 12, color: '#374151', lineHeight: 1.5 }}>{r.what_to_change}</div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppLayout>
  )
}
