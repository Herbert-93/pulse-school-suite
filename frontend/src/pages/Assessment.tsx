import { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Save, ClipboardList, List, X } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { PageHeader, Spinner, FormField, Modal } from '../components/ui'
import type { Class, Subject, Teacher } from '../types'

// ─── Types ────────────────────────────────────────────────────────────────────
interface StudentRow {
  id: string
  student_id?: string
  admission_number?: string
  profile: { first_name: string; last_name: string }
}

interface MarkDraft {
  student_id: string
  midterm_marks: string
  endterm_marks: string
  remarks: string
  saved_midterm?: number | null
  saved_endterm?: number | null
  saved_final?: number | null
  saved_grade?: string | null
}

interface SavedMark {
  id: string
  student_id: string
  midterm_marks: number | null
  midterm_total: number
  endterm_marks: number | null
  endterm_total: number
  final_marks: number
  final_total: number
  grade: string
  remarks: string | null
  student?: {
    id: string
    student_id?: string
    admission_number?: string
    profile: { first_name: string; last_name: string }
  }
  subject?: { name: string; code: string }
}

const TERMS = ['Term 1', 'Term 2', 'Term 3']
const YEARS = ['2023/2024', '2024/2025', '2025/2026']

function localGrade(pct: number) {
  if (pct >= 80) return 'A'
  if (pct >= 70) return 'B'
  if (pct >= 60) return 'C'
  if (pct >= 50) return 'D'
  if (pct >= 40) return 'E'
  return 'F'
}

function gradeColor(g: string | null | undefined) {
  if (!g) return 'text-ink-400'
  if (g === 'A') return 'text-success-700 font-bold'
  if (g === 'B') return 'text-brand-600 font-bold'
  if (g === 'C') return 'text-amber-600 font-bold'
  if (g === 'D') return 'text-orange-500 font-bold'
  return 'text-danger-600 font-bold'
}

export default function Assessment() {
  const { role } = useAuthStore()
  const qc = useQueryClient()

  const [classId,      setClassId]      = useState('')
  const [subjectId,    setSubjectId]    = useState('')
  const [term,         setTerm]         = useState('Term 1')
  const [academicYear, setAcademicYear] = useState('2024/2025')
  const [teacherId,    setTeacherId]    = useState('')
  const [drafts,       setDrafts]       = useState<Record<string, MarkDraft>>({})
  const [saving,       setSaving]       = useState(false)

  // ── Saved marks list modal ───────────────────────────────────────────────────
  const [showSavedMarks,    setShowSavedMarks]    = useState(false)
  const [savedMarks,        setSavedMarks]        = useState<SavedMark[]>([])
  const [loadingSavedMarks, setLoadingSavedMarks] = useState(false)

  // ── Fetches ───────────────────────────────────────────────────────────────────
  const { data: classes = [] } = useQuery<Class[]>({
    queryKey: ['classes'],
    queryFn:  () => api.get('/classes').then(r => r.data.data || []),
  })

  const { data: subjects = [] } = useQuery<Subject[]>({
    queryKey: ['subjects'],
    queryFn:  () => api.get('/subjects').then(r => r.data.data || []),
  })

  const { data: teachers = [] } = useQuery<Teacher[]>({
    queryKey: ['teachers'],
    queryFn:  () => api.get('/teachers').then(r => r.data.data || []),
    enabled:  role === 'admin',
  })

  const { data: classData, isLoading: loadingClass } = useQuery({
    queryKey: ['class-marks', classId, subjectId, term, academicYear],
    queryFn:  () =>
      api.get(`/assessment/marks/class/${classId}`, {
        params: { term, academic_year: academicYear, subject_id: subjectId || undefined },
      }).then(r => r.data.data),
    enabled: !!classId,
  })

  // Initialise drafts from existing saved marks whenever classData changes
  useEffect(() => {
    if (!classData) return
    const { students, marks } = classData as { students: StudentRow[]; marks: any[] }

    const markMap: Record<string, any> = {}
    for (const m of (marks || [])) {
      markMap[`${m.student_id}__${m.subject_id}`] = m
    }

    const next: Record<string, MarkDraft> = {}
    for (const s of (students || [])) {
      const key      = `${s.id}__${subjectId}`
      const existing = markMap[key]
      next[s.id] = {
        student_id:    s.id,
        midterm_marks: existing?.midterm_marks != null ? String(existing.midterm_marks) : '',
        endterm_marks: existing?.endterm_marks != null ? String(existing.endterm_marks) : '',
        remarks:       existing?.remarks || '',
        saved_midterm: existing?.midterm_marks,
        saved_endterm: existing?.endterm_marks,
        saved_final:   existing?.final_marks,
        saved_grade:   existing?.grade,
      }
    }
    setDrafts(next)
  }, [classData, subjectId])

  const updateDraft = (studentId: string, field: keyof MarkDraft, value: string) => {
    setDrafts(prev => ({ ...prev, [studentId]: { ...prev[studentId], [field]: value } }))
  }

  // ── Save bulk marks ───────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!classId || !subjectId || !term || !academicYear) {
      toast.error('Please select class, subject, term and year first')
      return
    }
    if (role === 'admin' && !teacherId) {
      toast.error('Please select the teacher whose marks you are entering')
      return
    }

    const rows = Object.values(drafts)
      .filter(d => d.midterm_marks !== '' || d.endterm_marks !== '')
      .map(d => ({
        student_id:    d.student_id,
        midterm_marks: d.midterm_marks !== '' ? Number(d.midterm_marks) : null,
        endterm_marks: d.endterm_marks !== '' ? Number(d.endterm_marks) : null,
        remarks:       d.remarks || null,
      }))

    if (rows.length === 0) {
      toast.error('No marks entered yet')
      return
    }

    setSaving(true)
    try {
      await api.post('/assessment/marks/bulk', {
        class_id:      classId,
        subject_id:    subjectId,
        academic_year: academicYear,
        term,
        teacher_id:    role === 'admin' ? teacherId : undefined,
        rows,
      })
      toast.success(`Marks saved for ${rows.length} student${rows.length > 1 ? 's' : ''}`)
      qc.invalidateQueries({ queryKey: ['class-marks', classId, subjectId, term, academicYear] })
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to save marks')
    } finally {
      setSaving(false)
    }
  }

  // ── View saved marks for the selected class/subject/term/year ─────────────────
  const handleViewSavedMarks = async () => {
    if (!classId || !term || !academicYear) {
      toast.error('Please select a class, term and year first')
      return
    }
    setLoadingSavedMarks(true)
    setShowSavedMarks(true)
    try {
      const res = await api.get('/assessment/marks', {
        params: {
          class_id:      classId,
          subject_id:    subjectId || undefined,
          term,
          academic_year: academicYear,
        },
      })
      setSavedMarks(res.data.data || [])
    } catch {
      toast.error('Failed to load saved marks')
      setShowSavedMarks(false)
    } finally {
      setLoadingSavedMarks(false)
    }
  }

  const students: StudentRow[] = (classData as any)?.students || []
  const filtersReady = !!classId && !!subjectId

  const previewGrade = (d: MarkDraft) => {
    if (d.midterm_marks === '' && d.endterm_marks === '') return null
    const mid = d.midterm_marks !== '' ? Number(d.midterm_marks) : 0
    const end = d.endterm_marks !== '' ? Number(d.endterm_marks) : 0
    return localGrade(((mid + end) / 200) * 100)
  }

  const selectedClassName  = classes.find(c => c.id === classId)
  const selectedSubjectName = subjects.find(s => s.id === subjectId)?.name || 'All subjects'

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Assessment"
        subtitle="Enter midterm and end-of-term marks for each student per subject"
      />

      {/* ── Filter bar ───────────────────────────────────────────────────────── */}
      <div className="card p-5">
        <p className="text-xs font-bold text-ink-500 uppercase tracking-wide mb-4">Select Class & Subject</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <FormField label="Class">
            <select className="input" value={classId} onChange={e => { setClassId(e.target.value); setDrafts({}) }}>
              <option value="">— Select class —</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>{c.name} {c.section || ''}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Subject">
            <select className="input" value={subjectId} onChange={e => { setSubjectId(e.target.value); setDrafts({}) }}>
              <option value="">— Select subject —</option>
              {subjects.map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Term">
            <select className="input" value={term} onChange={e => { setTerm(e.target.value); setDrafts({}) }}>
              {TERMS.map(t => <option key={t}>{t}</option>)}
            </select>
          </FormField>

          <FormField label="Academic Year">
            <select className="input" value={academicYear} onChange={e => { setAcademicYear(e.target.value); setDrafts({}) }}>
              {YEARS.map(y => <option key={y}>{y}</option>)}
            </select>
          </FormField>
        </div>

        {role === 'admin' && (
          <div className="mt-4 max-w-xs">
            <FormField label="Teacher entering marks">
              <select className="input" value={teacherId} onChange={e => setTeacherId(e.target.value)}>
                <option value="">— Select teacher —</option>
                {teachers.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.profile?.first_name} {t.profile?.last_name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
        )}

        {/* View Saved Marks button — visible whenever a class is selected */}
        {classId && (
          <div className="mt-4 pt-4 border-t border-surface-100">
            <button
              onClick={handleViewSavedMarks}
              className="btn-secondary"
            >
              <List size={15} />
              View Saved Assessment Marks
              {subjectId ? ` — ${selectedSubjectName}` : ' — All Subjects'}
            </button>
          </div>
        )}
      </div>

      {/* ── Mark entry table ─────────────────────────────────────────────────── */}
      {!filtersReady ? (
        <div className="card p-10 text-center">
          <ClipboardList size={32} className="text-ink-300 mx-auto mb-3" />
          <p className="text-ink-400 text-sm">Select a class and subject above to start entering marks.</p>
        </div>
      ) : loadingClass ? (
        <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
      ) : students.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-ink-400 text-sm">No active students found in this class.</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-surface-100 flex items-center justify-between">
            <div>
              <p className="font-display font-semibold text-ink-900">
                {selectedClassName?.name} {selectedClassName?.section || ''} — {selectedSubjectName}
              </p>
              <p className="text-xs text-ink-400 mt-0.5">{term} · {academicYear} · {students.length} students</p>
            </div>
            <button onClick={handleSave} disabled={saving} className="btn-primary">
              {saving
                ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                : <Save size={15} />}
              {saving ? 'Saving…' : 'Save All Marks'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-surface-50">
                  <th className="table-header w-8">#</th>
                  <th className="table-header">Student</th>
                  <th className="table-header text-center">
                    Midterm<br /><span className="text-[10px] font-normal text-ink-400">out of 100</span>
                  </th>
                  <th className="table-header text-center">
                    End of Term<br /><span className="text-[10px] font-normal text-ink-400">out of 100</span>
                  </th>
                  <th className="table-header text-center">
                    Final<br /><span className="text-[10px] font-normal text-ink-400">out of 200</span>
                  </th>
                  <th className="table-header text-center">Grade</th>
                  <th className="table-header">Remarks</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, idx) => {
                  const d = drafts[s.id]
                  if (!d) return null
                  const mid    = d.midterm_marks !== '' ? Number(d.midterm_marks) : null
                  const end    = d.endterm_marks !== '' ? Number(d.endterm_marks) : null
                  const final_ = (mid ?? 0) + (end ?? 0)
                  const pg     = previewGrade(d)

                  return (
                    <tr key={s.id} className="hover:bg-surface-50 transition-colors border-b border-surface-100 last:border-0">
                      <td className="table-cell text-xs text-ink-400 w-8">{idx + 1}</td>
                      <td className="table-cell">
                        <p className="font-medium text-ink-900 text-sm">{s.profile.first_name} {s.profile.last_name}</p>
                        <p className="text-[11px] text-ink-400">{s.student_id || s.admission_number || ''}</p>
                      </td>
                      <td className="table-cell text-center">
                        <input
                          type="number" min="0" max="100" step="0.5" placeholder="—"
                          value={d.midterm_marks}
                          onChange={e => updateDraft(s.id, 'midterm_marks', e.target.value)}
                          className="w-20 px-2 py-1.5 text-center text-sm rounded-lg border border-surface-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all"
                        />
                        {d.saved_midterm != null && d.midterm_marks === String(d.saved_midterm) && (
                          <p className="text-[10px] text-success-600 mt-0.5">Saved</p>
                        )}
                      </td>
                      <td className="table-cell text-center">
                        <input
                          type="number" min="0" max="100" step="0.5" placeholder="—"
                          value={d.endterm_marks}
                          onChange={e => updateDraft(s.id, 'endterm_marks', e.target.value)}
                          className="w-20 px-2 py-1.5 text-center text-sm rounded-lg border border-surface-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all"
                        />
                        {d.saved_endterm != null && d.endterm_marks === String(d.saved_endterm) && (
                          <p className="text-[10px] text-success-600 mt-0.5">Saved</p>
                        )}
                      </td>
                      <td className="table-cell text-center">
                        <span className="text-sm font-semibold text-ink-900">
                          {(d.midterm_marks !== '' || d.endterm_marks !== '') ? final_ : '—'}
                        </span>
                      </td>
                      <td className="table-cell text-center">
                        <span className={`text-sm ${gradeColor(pg)}`}>{pg || '—'}</span>
                      </td>
                      <td className="table-cell">
                        <input
                          type="text" placeholder="Optional remark…"
                          value={d.remarks}
                          onChange={e => updateDraft(s.id, 'remarks', e.target.value)}
                          className="w-full px-2 py-1.5 text-sm rounded-lg border border-surface-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all"
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3 bg-surface-50 border-t border-surface-100 flex items-center justify-between">
            <p className="text-xs text-ink-400">
              Grade scale: A ≥ 80% · B ≥ 70% · C ≥ 60% · D ≥ 50% · E ≥ 40% · F &lt; 40%
            </p>
            <button onClick={handleSave} disabled={saving} className="btn-primary">
              {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save size={14} />}
              {saving ? 'Saving…' : 'Save All Marks'}
            </button>
          </div>
        </div>
      )}

      {/* ── Saved Assessment Marks Modal ─────────────────────────────────────── */}
      <Modal
        open={showSavedMarks}
        onClose={() => setShowSavedMarks(false)}
        title={`Saved Assessment Marks — ${selectedClassName?.name || ''} ${selectedClassName?.section || ''} · ${term} · ${academicYear}`}
        size="xl"
      >
        {loadingSavedMarks ? (
          <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
        ) : savedMarks.length === 0 ? (
          <div className="py-12 text-center">
            <ClipboardList size={32} className="text-ink-300 mx-auto mb-3" />
            <p className="text-ink-500 font-medium mb-1">No saved marks found</p>
            <p className="text-xs text-ink-400">
              Marks will appear here after you enter and save them in the form above.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-ink-400">{savedMarks.length} record{savedMarks.length !== 1 ? 's' : ''} found</p>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-surface-50">
                    <th className="table-header">#</th>
                    <th className="table-header">Student</th>
                    <th className="table-header">Subject</th>
                    <th className="table-header text-center">
                      Midterm<br /><span className="text-[10px] font-normal text-ink-400">/ 100</span>
                    </th>
                    <th className="table-header text-center">
                      End of Term<br /><span className="text-[10px] font-normal text-ink-400">/ 100</span>
                    </th>
                    <th className="table-header text-center">
                      Final<br /><span className="text-[10px] font-normal text-ink-400">/ 200</span>
                    </th>
                    <th className="table-header text-center">%</th>
                    <th className="table-header text-center">Grade</th>
                    <th className="table-header">Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {savedMarks.map((m, idx) => {
                    const pct = m.final_total > 0 ? (m.final_marks / m.final_total) * 100 : 0
                    return (
                      <tr key={m.id} className="border-b border-surface-100 last:border-0 hover:bg-surface-50">
                        <td className="table-cell text-xs text-ink-400">{idx + 1}</td>
                        <td className="table-cell">
                          <p className="font-medium text-ink-900 text-sm">
                            {m.student?.profile.first_name} {m.student?.profile.last_name}
                          </p>
                          <p className="text-[11px] text-ink-400">
                            {m.student?.student_id || m.student?.admission_number || ''}
                          </p>
                        </td>
                        <td className="table-cell">
                          <p className="text-sm font-medium text-ink-900">{m.subject?.name || '—'}</p>
                          <p className="text-[11px] text-ink-400 font-mono">{m.subject?.code || ''}</p>
                        </td>
                        <td className="table-cell text-center text-sm">
                          {m.midterm_marks != null ? (
                            <span className="font-semibold">{m.midterm_marks}</span>
                          ) : <span className="text-ink-300">—</span>}
                        </td>
                        <td className="table-cell text-center text-sm">
                          {m.endterm_marks != null ? (
                            <span className="font-semibold">{m.endterm_marks}</span>
                          ) : <span className="text-ink-300">—</span>}
                        </td>
                        <td className="table-cell text-center">
                          <span className="text-sm font-semibold text-ink-900">{m.final_marks}</span>
                        </td>
                        <td className="table-cell text-center text-sm">{pct.toFixed(1)}%</td>
                        <td className="table-cell text-center">
                          <span className={`text-sm ${gradeColor(m.grade)}`}>{m.grade || '—'}</span>
                        </td>
                        <td className="table-cell text-xs text-ink-500">{m.remarks || '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}