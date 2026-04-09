import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, BookOpen, Edit3, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { Modal, PageHeader, EmptyState, Spinner, FormField, ConfirmDialog } from '../components/ui'
import type { Subject } from '../types'

export default function Subjects() {
  const { role } = useAuthStore()
  const qc = useQueryClient()
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState<Subject | null>(null)
  const [deleting, setDeleting] = useState<Subject | null>(null)
  const [form, setForm] = useState({ name: '', code: '', description: '', credit_hours: '1' })

  const { data: subjects = [], isLoading } = useQuery<Subject[]>({
    queryKey: ['subjects'],
    queryFn: () => api.get('/subjects').then(r => r.data.data || []),
  })

  const resetForm = () => setForm({ name: '', code: '', description: '', credit_hours: '1' })

  const createMutation = useMutation({
    mutationFn: (d: object) => api.post('/subjects', d),
    onSuccess: () => { toast.success('Subject created'); qc.invalidateQueries({ queryKey: ['subjects'] }); setShowAdd(false); resetForm() },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, ...d }: { id: string } & object) => api.put(`/subjects/${id}`, d),
    onSuccess: () => { toast.success('Updated'); qc.invalidateQueries({ queryKey: ['subjects'] }); setEditing(null); setShowAdd(false) },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/subjects/${id}`),
    onSuccess: () => { toast.success('Subject removed'); qc.invalidateQueries({ queryKey: ['subjects'] }); setDeleting(null) },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const payload = { ...form, credit_hours: Number(form.credit_hours) }
    if (editing) updateMutation.mutate({ id: editing.id, ...payload })
    else createMutation.mutate(payload)
  }

  const openEdit = (s: Subject) => { setEditing(s); setForm({ name: s.name, code: s.code, description: s.description || '', credit_hours: String(s.credit_hours) }); setShowAdd(true) }

  const colors = ['bg-brand-50 text-brand-600', 'bg-violet-50 text-violet-600', 'bg-success-50 text-success-700', 'bg-warning-50 text-warning-700', 'bg-danger-50 text-danger-700']

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Subjects"
        subtitle={`${subjects.length} subjects configured`}
        action={role === 'admin' && (
          <button className="btn-primary" onClick={() => { resetForm(); setEditing(null); setShowAdd(true) }}>
            <Plus size={16} /> Add Subject
          </button>
        )}
      />

      {isLoading ? <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
        : subjects.length === 0 ? <EmptyState icon={<BookOpen size={28} />} title="No subjects yet" description="Add subjects to assign to classes" action={role === 'admin' ? <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={14} />Add Subject</button> : undefined} />
        : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {subjects.map((s, i) => (
              <div key={s.id} className="card p-5 hover:shadow-card transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className={`px-2.5 py-1 rounded-lg text-xs font-bold font-mono ${colors[i % colors.length]}`}>{s.code}</div>
                  {role === 'admin' && (
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(s)} className="p-1.5 rounded-lg hover:bg-surface-100 text-ink-400 hover:text-brand-600 transition-colors"><Edit3 size={14} /></button>
                      <button onClick={() => setDeleting(s)} className="p-1.5 rounded-lg hover:bg-danger-50 text-ink-400 hover:text-danger-600 transition-colors"><Trash2 size={14} /></button>
                    </div>
                  )}
                </div>
                <h3 className="font-display font-bold text-ink-900">{s.name}</h3>
                {s.description && <p className="text-xs text-ink-400 mt-1 line-clamp-2">{s.description}</p>}
                <p className="text-xs text-ink-300 mt-3">{s.credit_hours} credit hour{s.credit_hours !== 1 ? 's' : ''}</p>
              </div>
            ))}
          </div>
        )}

      <Modal open={showAdd} onClose={() => { setShowAdd(false); setEditing(null) }} title={editing ? 'Edit Subject' : 'Add Subject'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Subject Name"><input className="input" required placeholder="e.g. Mathematics" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Subject Code"><input className="input" required placeholder="e.g. MATH101" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))} /></FormField>
            <FormField label="Credit Hours"><input className="input" type="number" min="1" max="10" value={form.credit_hours} onChange={e => setForm(f => ({ ...f, credit_hours: e.target.value }))} /></FormField>
          </div>
          <FormField label="Description"><textarea className="input resize-none" rows={3} placeholder="Brief description…" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></FormField>
          <div className="flex gap-3 justify-end pt-2">
            <button type="button" className="btn-secondary" onClick={() => { setShowAdd(false); setEditing(null) }}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={createMutation.isPending || updateMutation.isPending}>{editing ? 'Save' : 'Add Subject'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={() => deleting && deleteMutation.mutate(deleting.id)} loading={deleteMutation.isPending} title="Remove Subject" message={`Remove ${deleting?.name}?`} />
    </div>
  )
}
