import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, BookMarked, Edit3, Trash2, Users } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { Modal, PageHeader, EmptyState, Spinner, FormField, ConfirmDialog } from '../components/ui'
import type { Class, Teacher } from '../types'

export default function Classes() {
  const { role } = useAuthStore()
  const qc = useQueryClient()
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState<Class | null>(null)
  const [deleting, setDeleting] = useState<Class | null>(null)
  const [form, setForm] = useState({ name: '', section: '', grade_level: '', class_teacher_id: '', room_number: '', max_students: '40', academic_year: '2024/2025' })

  const { data: classes = [], isLoading } = useQuery<Class[]>({
    queryKey: ['classes'],
    queryFn: () => api.get('/classes').then(r => r.data.data || []),
  })

  const { data: teachers = [] } = useQuery<Teacher[]>({
    queryKey: ['teachers'],
    queryFn: () => api.get('/teachers').then(r => r.data.data || []),
  })

  const resetForm = () => setForm({ name: '', section: '', grade_level: '', class_teacher_id: '', room_number: '', max_students: '40', academic_year: '2024/2025' })

  const createMutation = useMutation({
    mutationFn: (data: object) => api.post('/classes', data),
    onSuccess: () => { toast.success('Class created'); qc.invalidateQueries({ queryKey: ['classes'] }); setShowAdd(false); resetForm() },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed to create class'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, ...data }: { id: string } & object) => api.put(`/classes/${id}`, data),
    onSuccess: () => { toast.success('Class updated'); qc.invalidateQueries({ queryKey: ['classes'] }); setEditing(null) },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed to update class'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/classes/${id}`),
    onSuccess: () => { toast.success('Class removed'); qc.invalidateQueries({ queryKey: ['classes'] }); setDeleting(null) },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const payload = { ...form, grade_level: Number(form.grade_level), max_students: Number(form.max_students) }
    if (editing) updateMutation.mutate({ id: editing.id, ...payload })
    else createMutation.mutate(payload)
  }

  const openEdit = (c: Class) => {
    setEditing(c)
    setForm({ name: c.name, section: c.section || '', grade_level: String(c.grade_level || ''), class_teacher_id: c.class_teacher_id || '', room_number: c.room_number || '', max_students: String(c.max_students), academic_year: c.academic_year || '2024/2025' })
    setShowAdd(true)
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Classes"
        subtitle={`${classes.length} active classes`}
        action={role === 'admin' && (
          <button className="btn-primary" onClick={() => { resetForm(); setEditing(null); setShowAdd(true) }}>
            <Plus size={16} /> New Class
          </button>
        )}
      />

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
      ) : classes.length === 0 ? (
        <EmptyState icon={<BookMarked size={28} />} title="No classes yet" description="Create your first class to get started" action={role === 'admin' ? <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={14} />New Class</button> : undefined} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {classes.map(c => (
            <div key={c.id} className="card p-5 hover:shadow-card transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center text-brand-600">
                  <BookMarked size={20} />
                </div>
                {role === 'admin' && (
                  <div className="flex gap-1">
                    <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg hover:bg-surface-100 text-ink-400 hover:text-brand-600 transition-colors"><Edit3 size={14} /></button>
                    <button onClick={() => setDeleting(c)} className="p-1.5 rounded-lg hover:bg-danger-50 text-ink-400 hover:text-danger-600 transition-colors"><Trash2 size={14} /></button>
                  </div>
                )}
              </div>
              <h3 className="font-display font-bold text-ink-900">{c.name} {c.section}</h3>
              <p className="text-xs text-ink-400 mt-0.5">{c.academic_year} · Room {c.room_number || '—'}</p>
              <div className="mt-3 pt-3 border-t border-surface-100 flex items-center gap-2 text-xs text-ink-500">
                <Users size={13} />
                <span>Max {c.max_students} students</span>
              </div>
              {c.class_teacher && (
                <p className="text-xs text-ink-400 mt-1">Teacher: {c.class_teacher.first_name} {c.class_teacher.last_name}</p>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={showAdd} onClose={() => { setShowAdd(false); setEditing(null) }} title={editing ? 'Edit Class' : 'New Class'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Class Name">
              <input className="input" required placeholder="e.g. Primary 4" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            </FormField>
            <FormField label="Section">
              <input className="input" placeholder="e.g. A, B, North" value={form.section} onChange={e => setForm(f => ({ ...f, section: e.target.value }))} />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Grade Level">
              <input className="input" type="number" min="1" max="13" placeholder="e.g. 4" value={form.grade_level} onChange={e => setForm(f => ({ ...f, grade_level: e.target.value }))} />
            </FormField>
            <FormField label="Max Students">
              <input className="input" type="number" min="1" value={form.max_students} onChange={e => setForm(f => ({ ...f, max_students: e.target.value }))} />
            </FormField>
          </div>
          <FormField label="Class Teacher">
            <select className="input" value={form.class_teacher_id} onChange={e => setForm(f => ({ ...f, class_teacher_id: e.target.value }))}>
              <option value="">Select teacher…</option>
              {teachers.map(t => <option key={t.id} value={t.profile_id}>{t.profile?.first_name} {t.profile?.last_name}</option>)}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Room Number">
              <input className="input" placeholder="e.g. 101" value={form.room_number} onChange={e => setForm(f => ({ ...f, room_number: e.target.value }))} />
            </FormField>
            <FormField label="Academic Year">
              <input className="input" placeholder="2024/2025" value={form.academic_year} onChange={e => setForm(f => ({ ...f, academic_year: e.target.value }))} />
            </FormField>
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <button type="button" className="btn-secondary" onClick={() => { setShowAdd(false); setEditing(null) }}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={createMutation.isPending || updateMutation.isPending}>
              {(createMutation.isPending || updateMutation.isPending) ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : null}
              {editing ? 'Save Changes' : 'Create Class'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && deleteMutation.mutate(deleting.id)} loading={deleteMutation.isPending} title="Remove Class" message={`Remove ${deleting?.name} ${deleting?.section || ''}? This will not delete student records.`} />
    </div>
  )
}
