'use client'
import { useEffect, useState } from 'react'
import { createClient } from '../../lib/supabase'
import AppLayout from '../../components/AppLayout'

export default function Today() {
  const [tasks, setTasks] = useState([])
  const [goals, setGoals] = useState([])
  const [user, setUser] = useState(null)
  const [newTask, setNewTask] = useState('')
  const [newGoalId, setNewGoalId] = useState('')
  const [saving, setSaving] = useState(false)
  const supabase = createClient()
  const today = new Date().toISOString().split('T')[0]
  const dateLabel = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  async function load() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    setUser(user)
    const [{ data: tasks }, { data: goals }] = await Promise.all([
      supabase.from('daily_tasks').select('*, goals(title, category)').eq('user_id', user.id).eq('scheduled_date', today).order('created_at'),
      supabase.from('goals').select('id, title, category').eq('user_id', user.id)
    ])
    setTasks(tasks || [])
    setGoals(goals || [])
  }

  useEffect(() => { load() }, [])

  async function addTask() {
    if (!newTask.trim()) return
    setSaving(true)
    await supabase.from('daily_tasks').insert({
      user_id: user.id, title: newTask.trim(),
      goal_id: newGoalId || null, scheduled_date: today
    })
    setNewTask(''); setNewGoalId('')
    await load()
    setSaving(false)
  }

  async function toggleTask(id, val) {
    await supabase.from('daily_tasks').update({ is_done: !val }).eq('id', id)
    setTasks(prev => prev.map(t => t.id === id ? { ...t, is_done: !val } : t))
  }

  async function deleteTask(id) {
    await supabase.from('daily_tasks').delete().eq('id', id)
    setTasks(prev => prev.filter(t => t.id !== id))
  }

  const done = tasks.filter(t => t.is_done)
  const pending = tasks.filter(t => !t.is_done)
  const progress = tasks.length ? Math.round((done.length / tasks.length) * 100) : 0

  const CAT_COLORS = {
    career: '#6366F1', health: '#10B981', finance: '#3B82F6', learning: '#8B5CF6'
  }

  return (
    <AppLayout title="Today">
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 20 }}>
        <div>
          {/* Date + progress */}
          <div style={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 16, padding: '20px 22px', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 600, color: '#111827' }}>{dateLabel}</div>
                <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 2 }}>
                  {done.length} of {tasks.length} tasks done
                  {tasks.length > 0 && progress === 100 && <span style={{ color: '#10B981', marginLeft: 6, fontWeight: 500 }}>· All done! 🎉</span>}
                </div>
              </div>
              <div style={{ fontSize: 28, fontWeight: 700, color: progress === 100 ? '#10B981' : '#6366F1' }}>{progress}%</div>
            </div>
            <div style={{ background: '#F3F4F6', borderRadius: 99, height: 6, overflow: 'hidden' }}>
              <div style={{ height: '100%', borderRadius: 99, background: progress === 100 ? '#10B981' : '#6366F1', width: `${progress}%`, transition: 'width 0.4s' }} />
            </div>
          </div>

          {/* Add task */}
          <div style={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 16, padding: '16px 18px', marginBottom: 16 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#6B7280', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Add task — layer 4</div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <input value={newTask} onChange={e => setNewTask(e.target.value)} onKeyDown={e => e.key === 'Enter' && addTask()}
                placeholder="What will you do today?"
                style={{ flex: 1, border: '1.5px solid #E5E7EB', borderRadius: 9, padding: '9px 13px', fontSize: 13, color: '#111827', outline: 'none' }}
                onFocus={e => e.target.style.borderColor='#6366F1'} onBlur={e => e.target.style.borderColor='#E5E7EB'}
              />
              <button onClick={addTask} disabled={saving || !newTask.trim()} style={{ background: '#6366F1', color: '#fff', border: 'none', borderRadius: 9, padding: '0 18px', fontSize: 13, fontWeight: 600, opacity: saving || !newTask.trim() ? 0.5 : 1 }}>
                Add
              </button>
            </div>
            <select value={newGoalId} onChange={e => setNewGoalId(e.target.value)} style={{ width: '100%', border: '1.5px solid #E5E7EB', borderRadius: 9, padding: '8px 12px', fontSize: 13, color: newGoalId ? '#111827' : '#9CA3AF', outline: 'none' }}>
              <option value="">Link to a goal (optional)</option>
              {goals.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
          </div>

          {/* Pending tasks */}
          {pending.length > 0 && (
            <div style={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 16, padding: '6px 4px', marginBottom: 12 }}>
              {pending.map(t => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px', borderBottom: '1px solid #F9FAFB' }}>
                  <div onClick={() => toggleTask(t.id, t.is_done)} style={{ width: 20, height: 20, borderRadius: 6, border: '1.5px solid #D1D5DB', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1, cursor: 'pointer', transition: 'all 0.15s' }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, color: '#111827' }}>{t.title}</div>
                    {t.goals && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3 }}>
                        <div style={{ width: 6, height: 6, borderRadius: '50%', background: CAT_COLORS[t.goals.category] || '#9CA3AF' }} />
                        <span style={{ fontSize: 11, color: '#9CA3AF' }}>{t.goals.title}</span>
                      </div>
                    )}
                  </div>
                  <button onClick={() => deleteTask(t.id)} style={{ background: 'none', border: 'none', color: '#E5E7EB', padding: 4, fontSize: 14, cursor: 'pointer' }}>×</button>
                </div>
              ))}
            </div>
          )}

          {/* Done tasks */}
          {done.length > 0 && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>Completed ({done.length})</div>
              <div style={{ background: '#F9FAFB', border: '1px solid #F3F4F6', borderRadius: 16, padding: '4px 4px' }}>
                {done.map(t => (
                  <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderBottom: '1px solid #F3F4F6' }}>
                    <div onClick={() => toggleTask(t.id, t.is_done)} style={{ width: 20, height: 20, borderRadius: 6, border: '1.5px solid #6366F1', background: '#6366F1', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, cursor: 'pointer' }}>
                      <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 5l2.5 2.5L8 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                    </div>
                    <span style={{ fontSize: 13, color: '#9CA3AF', textDecoration: 'line-through', flex: 1 }}>{t.title}</span>
                    <button onClick={() => deleteTask(t.id)} style={{ background: 'none', border: 'none', color: '#E5E7EB', padding: 4, fontSize: 14, cursor: 'pointer' }}>×</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tasks.length === 0 && (
            <div style={{ textAlign: 'center', padding: '40px 24px', background: '#fff', border: '1px dashed #E5E7EB', borderRadius: 16 }}>
              <div style={{ fontSize: 13, color: '#9CA3AF' }}>No tasks yet — add what you'll work on today above</div>
            </div>
          )}
        </div>

        {/* Side: goals quick ref */}
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#6B7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 12 }}>Goals to focus on</div>
          {goals.map(g => (
            <div key={g.id} style={{ background: '#fff', border: '1px solid #F3F4F6', borderRadius: 12, padding: '12px 14px', marginBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 4 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: CAT_COLORS[g.category] || '#9CA3AF', flexShrink: 0 }} />
                <div style={{ fontSize: 13, fontWeight: 500, color: '#111827' }}>{g.title}</div>
              </div>
              <button onClick={() => { setNewGoalId(g.id) }} style={{ fontSize: 11, color: '#6366F1', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
                + Add task for this goal
              </button>
            </div>
          ))}
          {goals.length === 0 && <div style={{ fontSize: 12, color: '#9CA3AF' }}>Add goals first to link tasks to them</div>}
        </div>
      </div>
    </AppLayout>
  )
}
