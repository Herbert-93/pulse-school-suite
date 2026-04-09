import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, FlaskConical, Calendar, CheckCircle2 } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { Modal, PageHeader, EmptyState, Spinner, FormField } from '../components/ui'
import type { Exam, Class, Subject } from '../types'

const typeColors: Record<string, string> = {
  quiz: 'badge-blue', midterm: 'badge-amber', final: 'badge-red',
  assignment: 'badge-green', project: 'badge-violet',
}

export default function Exams() {
  const { role } = useAuthStore()
  const qc = useQueryClient()
  const [showAdd, setShowAdd] = useState(false)
  const [form, setForm] = useState({
    name: '', exam_type: 'quiz', class_id: '', subject_id: '',
    date: '', start_time: '', end_time: '', total_marks: '100', pass_marks: '50', instructions: '', academic_year: '2024/2025'
  })

  const { data: exams = [], isLoading } = useQuery<Exam[]>({
    queryKey: ['exams'],
    queryFn: () => api.get('/exams').then(r => r.data.data || []),
  })
  const { data: classes = [] } = useQuery<Class[]>({ queryKey: ['classes'], queryFn: () => api.get('/classes').then(r => r.data.data || []) })
  const { data: subjects = [] } = useQuery<Subject[]>({ queryKey: ['subjects'], queryFn: () => api.get('/subjects').then(r => r.data.data || []) })

  const createMutation = useMutation({
    mutationFn: (d: object) => api.post('/exams', d),
    onSuccess: () => { toast.success('Exam created'); qc.invalidateQueries({ queryKey: ['exams'] }); setShowAdd(false) },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed'),
  })

  const publishMutation = useMutation({
    mutationFn: (id: string) => api.put(`/exams/${id}`, { is_published: true }),
    onSuccess: () => { toast.success('Exam published'); qc.invalidateQueries({ queryKey: ['exams'] }) },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    createMutation.mutate({ ...form, total_marks: Number(form.total_marks), pass_marks: Number(form.pass_marks) })
  }

  const grouped = exams.reduce((acc, ex) => {
    const type = ex.exam_type
    if (!acc[type]) acc[type] = []
    acc[type].push(ex)
    return acc
  }, {} as Record<string, Exam[]>)

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Exams"
        subtitle={`${exams.length} exams scheduled`}
        action={(role === 'admin' || role === 'teacher') && (
          <button className="btn-primary" onClick={() => setShowAdd(true)}>
            <Plus size={16} /> Schedule Exam
          </button>
        )}
      />

      {isLoading ? <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
        : exams.length === 0 ? <EmptyState icon={<FlaskConical size={28} />} title="No exams yet" description="Schedule your first exam" action={(role === 'admin' || role === 'teacher') ? <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={14} /> Schedule Exam</button> : undefined} />
        : (
          <div className="space-y-6">
            {Object.entries(grouped).map(([type, items]) => (
              <div key={type}>
                <h3 className="font-display font-semibold text-ink-700 mb-3 capitalize">{type}s</h3>
                <div className="card overflow-hidden">
                  <table className="w-full">
                    <thead><tr>
                      {['Exam Name', 'Class', 'Subject', 'Date', 'Marks', 'Status', (role === 'admin' || role === 'teacher') ? 'Actions' : ''].map(h => h && <th key={h} className="table-header">{h}</th>)}
                    </tr></thead>
                    <tbody>
                      {items.map(ex => (
                        <tr key={ex.id} className="hover:bg-surface-50 transition-colors">
                          <td className="table-cell">
                            <p className="font-medium text-ink-900">{ex.name}</p>
                            {ex.start_time && <p className="text-xs text-ink-400">{ex.start_time} – {ex.end_time}</p>}
                          </td>
                          <td className="table-cell text-xs">{ex.class?.name || '—'}</td>
                          <td className="table-cell text-xs">{ex.subject?.name || '—'}</td>
                          <td className="table-cell text-xs">{ex.date ? format(new Date(ex.date), 'dd MMM yyyy') : '—'}</td>
                          <td className="table-cell">
                            <span className="text-sm font-mono">{ex.total_marks}</span>
                            <span className="text-xs text-ink-400"> / pass {ex.pass_marks}</span>
                          </td>
                          <td className="table-cell">
                            <span className={ex.is_published ? 'badge-green' : 'badge-gray'}>
                              {ex.is_published ? 'Published' : 'Draft'}
                            </span>
                          </td>
                          {(role === 'admin' || role === 'teacher') && (
                            <td className="table-cell">
                              {!ex.is_published && (
                                <button onClick={() => publishMutation.mutate(ex.id)} className="flex items-center gap-1 text-xs text-success-700 hover:underline">
                                  <CheckCircle2 size={13} /> Publish
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Schedule Exam" size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Exam Name"><input className="input" required placeholder="e.g. Mid-term Mathematics" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} /></FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Type">
              <select className="input" value={form.exam_type} onChange={e => setForm(f => ({ ...f, exam_type: e.target.value }))}>
                {['quiz', 'midterm', 'final', 'assignment', 'project'].map(t => <option key={t} value={t} className="capitalize">{t}</option>)}
              </select>
            </FormField>
            <FormField label="Academic Year"><input className="input" value={form.academic_year} onChange={e => setForm(f => ({ ...f, academic_year: e.target.value }))} /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Class">
              <select className="input" value={form.class_id} onChange={e => setForm(f => ({ ...f, class_id: e.target.value }))}>
                <option value="">All classes</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
              </select>
            </FormField>
            <FormField label="Subject">
              <select className="input" value={form.subject_id} onChange={e => setForm(f => ({ ...f, subject_id: e.target.value }))}>
                <option value="">Select subject</option>
                {subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Date"><input className="input" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} /></FormField>
            <FormField label="Start Time"><input className="input" type="time" value={form.start_time} onChange={e => setForm(f => ({ ...f, start_time: e.target.value }))} /></FormField>
            <FormField label="End Time"><input className="input" type="time" value={form.end_time} onChange={e => setForm(f => ({ ...f, end_time: e.target.value }))} /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Total Marks"><input className="input" type="number" value={form.total_marks} onChange={e => setForm(f => ({ ...f, total_marks: e.target.value }))} /></FormField>
            <FormField label="Pass Marks"><input className="input" type="number" value={form.pass_marks} onChange={e => setForm(f => ({ ...f, pass_marks: e.target.value }))} /></FormField>
          </div>
          <FormField label="Instructions"><textarea className="input resize-none" rows={3} placeholder="Exam instructions…" value={form.instructions} onChange={e => setForm(f => ({ ...f, instructions: e.target.value }))} /></FormField>
          <div className="flex gap-3 justify-end pt-2">
            <button type="button" className="btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={createMutation.isPending}>
              {createMutation.isPending ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Calendar size={15} />} Schedule Exam
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
