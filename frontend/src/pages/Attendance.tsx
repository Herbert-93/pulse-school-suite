import { useState, useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ClipboardCheck, Save, BarChart2, CheckCircle, XCircle, Clock, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { PageHeader, Spinner, FormField } from '../components/ui'
import type { Class } from '../types'

// ─── Types ────────────────────────────────────────────────────────────────────
type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused'

interface StudentRecord {
  id: string
  student_id?: string
  admission_number?: string
  profile: { first_name: string; last_name: string }
}

interface AttendanceDraft {
  student_id: string
  status: AttendanceStatus
  notes: string
}

interface SummaryRow {
  student: StudentRecord
  present: number
  absent: number
  late: number
  excused: number
  total: number
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const STATUS_OPTIONS: { value: AttendanceStatus; label: string; color: string; icon: React.ReactNode }[] = [
  { value: 'present', label: 'Present', color: 'bg-success-50 text-success-700 border-success-200', icon: <CheckCircle size={14} /> },
  { value: 'absent',  label: 'Absent',  color: 'bg-danger-50  text-danger-700  border-danger-200',  icon: <XCircle    size={14} /> },
  { value: 'late',    label: 'Late',    color: 'bg-amber-50   text-amber-600   border-amber-200',   icon: <Clock      size={14} /> },
  { value: 'excused', label: 'Excused', color: 'bg-violet-50  text-violet-600  border-violet-200',  icon: <AlertCircle size={14} /> },
]

function statusStyle(s: AttendanceStatus) {
  return STATUS_OPTIONS.find(o => o.value === s)?.color || ''
}

function todayString() {
  return format(new Date(), 'yyyy-MM-dd')
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Attendance() {
  const { role } = useAuthStore()
  const qc = useQueryClient()

  const [classId,    setClassId]    = useState('')
  const [date,       setDate]       = useState(todayString())
  const [tab,        setTab]        = useState<'rollcall' | 'summary'>('rollcall')
  const [drafts,     setDrafts]     = useState<Record<string, AttendanceDraft>>({})
  const [saving,     setSaving]     = useState(false)
  const [markAll,    setMarkAll]    = useState<AttendanceStatus | ''>('')

  // ── Fetch classes ─────────────────────────────────────────────────────────
  const { data: classes = [] } = useQuery<Class[]>({
    queryKey: ['classes'],
    queryFn:  () => api.get('/classes').then(r => r.data.data || []),
  })

  // ── Fetch students in selected class ──────────────────────────────────────
  const { data: studentsData, isLoading: loadingStudents } = useQuery<StudentRecord[]>({
    queryKey: ['students-for-attendance', classId],
    queryFn:  () =>
      api.get('/students', { params: { class_id: classId, limit: 200 } })
        .then(r => (r.data.data || []).map((s: any) => ({
          id:               s.id,
          student_id:       s.student_id,
          admission_number: s.admission_number,
          profile:          s.profile,
        }))),
    enabled: !!classId,
  })

  // ── Fetch existing attendance for selected class + date ───────────────────
  const { data: existingAttendance = [], isLoading: loadingExisting } = useQuery<any[]>({
    queryKey: ['attendance', classId, date],
    queryFn:  () =>
      api.get('/attendance', { params: { class_id: classId, date } })
        .then(r => r.data.data || []),
    enabled: !!classId && !!date,
  })

  // ── Fetch summary ─────────────────────────────────────────────────────────
  const { data: summaryData = [], isLoading: loadingSummary } = useQuery<SummaryRow[]>({
    queryKey: ['attendance-summary', classId],
    queryFn:  () =>
      api.get('/attendance/summary', { params: { class_id: classId } })
        .then(r => r.data.data || []),
    enabled: !!classId && tab === 'summary',
  })

  const students: StudentRecord[] = studentsData || []

  // ── Initialise drafts whenever students or existing attendance changes ─────
  useEffect(() => {
    if (students.length === 0) return

    // Build lookup from existing records
    const existingMap: Record<string, any> = {}
    for (const rec of existingAttendance) {
      if (rec.student?.id) existingMap[rec.student.id] = rec
    }

    const next: Record<string, AttendanceDraft> = {}
    for (const s of students) {
      const existing = existingMap[s.id]
      next[s.id] = {
        student_id: s.id,
        status:     existing?.status || 'present',
        notes:      existing?.notes  || '',
      }
    }
    setDrafts(next)
    setMarkAll('')
  }, [students.length, existingAttendance.length, classId, date])

  // ── Mark all students with same status ────────────────────────────────────
  const handleMarkAll = (status: AttendanceStatus) => {
    setMarkAll(status)
    setDrafts(prev => {
      const next = { ...prev }
      for (const id of Object.keys(next)) {
        next[id] = { ...next[id], status }
      }
      return next
    })
  }

  // ── Update one student ────────────────────────────────────────────────────
  const updateDraft = (studentId: string, field: 'status' | 'notes', value: string) => {
    setDrafts(prev => ({
      ...prev,
      [studentId]: { ...prev[studentId], [field]: value },
    }))
    setMarkAll('')
  }

  // ── Save attendance ───────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!classId) { toast.error('Please select a class'); return }
    if (!date)    { toast.error('Please select a date');  return }

    const records = Object.values(drafts).map(d => ({
      student_id: d.student_id,
      status:     d.status,
      notes:      d.notes || null,
    }))

    if (records.length === 0) {
      toast.error('No students found in this class')
      return
    }

    setSaving(true)
    try {
      await api.post('/attendance', { class_id: classId, date, records })
      toast.success(`Attendance saved for ${records.length} student${records.length !== 1 ? 's' : ''}`)
      qc.invalidateQueries({ queryKey: ['attendance', classId, date] })
      qc.invalidateQueries({ queryKey: ['attendance-summary', classId] })
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to save attendance')
    } finally {
      setSaving(false)
    }
  }

  // ── Counts for the header summary ─────────────────────────────────────────
  const counts = Object.values(drafts).reduce(
    (acc, d) => { acc[d.status] = (acc[d.status] || 0) + 1; return acc },
    {} as Record<string, number>,
  )

  const filtersReady    = !!classId
  const alreadyMarked   = existingAttendance.length > 0
  const selectedClass   = classes.find(c => c.id === classId)

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Attendance"
        subtitle="Take daily roll call for your class"
      />

      {/* ── Filter bar ───────────────────────────────────────────────────────── */}
      <div className="card p-5">
        <p className="text-xs font-bold text-ink-500 uppercase tracking-wide mb-4">Select Class & Date</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-xl">
          <FormField label="Class">
            <select
              className="input"
              value={classId}
              onChange={e => { setClassId(e.target.value); setDrafts({}) }}
            >
              <option value="">— Select class —</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>{c.name} {c.section || ''}</option>
              ))}
            </select>
          </FormField>

          <FormField label="Date">
            <input
              type="date"
              className="input"
              value={date}
              onChange={e => setDate(e.target.value)}
              max={todayString()}
            />
          </FormField>
        </div>
      </div>

      {/* ── Tabs ─────────────────────────────────────────────────────────────── */}
      {filtersReady && (
        <div className="flex gap-1 p-1 bg-surface-100 rounded-xl w-fit">
          {[
            { id: 'rollcall', label: 'Roll Call',        icon: <ClipboardCheck size={15} /> },
            { id: 'summary',  label: 'Attendance Summary', icon: <BarChart2 size={15} /> },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === t.id ? 'bg-white text-ink-900 shadow-soft' : 'text-ink-500 hover:text-ink-700'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      )}

      {/* ── Roll Call Tab ─────────────────────────────────────────────────────── */}
      {tab === 'rollcall' && (
        <>
          {!filtersReady ? (
            <div className="card p-10 text-center">
              <ClipboardCheck size={32} className="text-ink-300 mx-auto mb-3" />
              <p className="text-ink-400 text-sm">Select a class and date above to take attendance.</p>
            </div>
          ) : (loadingStudents || loadingExisting) ? (
            <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
          ) : students.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="text-ink-400 text-sm">No active students found in this class.</p>
            </div>
          ) : (
            <div className="card overflow-hidden">
              {/* Card header */}
              <div className="px-5 py-4 border-b border-surface-100">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-display font-semibold text-ink-900">
                      {selectedClass?.name} {selectedClass?.section || ''} — {format(new Date(date + 'T00:00:00'), 'EEEE, dd MMMM yyyy')}
                    </p>
                    <p className="text-xs text-ink-400 mt-0.5">
                      {students.length} students · {alreadyMarked ? 'Attendance already taken — you can update it below' : 'Not yet marked today'}
                    </p>
                  </div>

                  {/* Live counts */}
                  <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                    {STATUS_OPTIONS.map(opt => (
                      <span key={opt.value} className={`badge border ${statusStyle(opt.value)} text-xs`}>
                        {opt.icon}
                        {counts[opt.value] || 0} {opt.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Mark all buttons */}
                <div className="mt-4 flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-ink-500 font-medium mr-1">Mark all as:</span>
                  {STATUS_OPTIONS.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => handleMarkAll(opt.value)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        markAll === opt.value
                          ? opt.color + ' ring-2 ring-offset-1 ring-current'
                          : 'border-surface-200 text-ink-500 hover:border-surface-300 hover:bg-surface-50'
                      }`}
                    >
                      {opt.icon} {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Student rows */}
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-surface-50">
                      <th className="table-header w-8">#</th>
                      <th className="table-header">Student</th>
                      <th className="table-header text-center">Status</th>
                      <th className="table-header">Notes (optional)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s, idx) => {
                      const d = drafts[s.id]
                      if (!d) return null
                      return (
                        <tr
                          key={s.id}
                          className="border-b border-surface-100 last:border-0 hover:bg-surface-50 transition-colors"
                        >
                          <td className="table-cell text-xs text-ink-400">{idx + 1}</td>
                          <td className="table-cell">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-bold text-xs shrink-0">
                                {s.profile.first_name[0]}{s.profile.last_name[0]}
                              </div>
                              <div>
                                <p className="font-medium text-ink-900 text-sm">
                                  {s.profile.first_name} {s.profile.last_name}
                                </p>
                                <p className="text-[11px] text-ink-400">
                                  {s.student_id || s.admission_number || ''}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="table-cell text-center">
                            {/* Status toggle buttons */}
                            <div className="flex items-center justify-center gap-1">
                              {STATUS_OPTIONS.map(opt => (
                                <button
                                  key={opt.value}
                                  title={opt.label}
                                  onClick={() => updateDraft(s.id, 'status', opt.value)}
                                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                                    d.status === opt.value
                                      ? opt.color
                                      : 'border-surface-200 text-ink-400 hover:bg-surface-100'
                                  }`}
                                >
                                  {opt.icon}
                                  <span className="hidden sm:inline">{opt.label}</span>
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="table-cell">
                            <input
                              type="text"
                              placeholder="Add a note…"
                              value={d.notes}
                              onChange={e => updateDraft(s.id, 'notes', e.target.value)}
                              className="w-full px-2.5 py-1.5 text-sm rounded-lg border border-surface-200 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500 transition-all"
                            />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Footer save button */}
              <div className="px-5 py-4 bg-surface-50 border-t border-surface-100 flex items-center justify-between">
                <p className="text-xs text-ink-400">
                  {alreadyMarked
                    ? 'Saving will overwrite today\'s existing attendance records.'
                    : 'All students are set to Present by default. Adjust as needed then save.'}
                </p>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="btn-primary"
                >
                  {saving
                    ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    : <Save size={15} />}
                  {saving ? 'Saving…' : alreadyMarked ? 'Update Attendance' : 'Save Attendance'}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Summary Tab ──────────────────────────────────────────────────────── */}
      {tab === 'summary' && (
        <>
          {!filtersReady ? (
            <div className="card p-10 text-center">
              <BarChart2 size={32} className="text-ink-300 mx-auto mb-3" />
              <p className="text-ink-400 text-sm">Select a class to view the attendance summary.</p>
            </div>
          ) : loadingSummary ? (
            <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
          ) : summaryData.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="text-sm text-ink-500 font-medium mb-1">No attendance records yet</p>
              <p className="text-xs text-ink-400">
                Take roll call first using the Roll Call tab, then come back here to see the summary.
              </p>
            </div>
          ) : (
            <div className="card overflow-hidden">
              <div className="px-5 py-4 border-b border-surface-100">
                <p className="font-display font-semibold text-ink-900">
                  Attendance Summary — {selectedClass?.name} {selectedClass?.section || ''}
                </p>
                <p className="text-xs text-ink-400 mt-0.5">All time · {summaryData.length} students</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-surface-50">
                      <th className="table-header">#</th>
                      <th className="table-header">Student</th>
                      <th className="table-header text-center">Total Days</th>
                      <th className="table-header text-center">
                        <span className="text-success-700">Present</span>
                      </th>
                      <th className="table-header text-center">
                        <span className="text-danger-600">Absent</span>
                      </th>
                      <th className="table-header text-center">
                        <span className="text-amber-600">Late</span>
                      </th>
                      <th className="table-header text-center">
                        <span className="text-violet-600">Excused</span>
                      </th>
                      <th className="table-header text-center">Attendance %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaryData
                      .sort((a, b) => {
                        const nameA = `${a.student?.profile?.first_name} ${a.student?.profile?.last_name}`
                        const nameB = `${b.student?.profile?.first_name} ${b.student?.profile?.last_name}`
                        return nameA.localeCompare(nameB)
                      })
                      .map((row, idx) => {
                        const pct = row.total > 0
                          ? (((row.present + row.late) / row.total) * 100).toFixed(1)
                          : '0.0'
                        const pctNum = Number(pct)
                        return (
                          <tr key={row.student?.id || idx} className="border-b border-surface-100 last:border-0 hover:bg-surface-50">
                            <td className="table-cell text-xs text-ink-400">{idx + 1}</td>
                            <td className="table-cell">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-bold text-xs shrink-0">
                                  {row.student?.profile?.first_name?.[0]}{row.student?.profile?.last_name?.[0]}
                                </div>
                                <div>
                                  <p className="font-medium text-ink-900 text-sm">
                                    {row.student?.profile?.first_name} {row.student?.profile?.last_name}
                                  </p>
                                  <p className="text-[11px] text-ink-400">
                                    {row.student?.student_id || row.student?.admission_number || ''}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="table-cell text-center text-sm font-semibold text-ink-900">{row.total}</td>
                            <td className="table-cell text-center">
                              <span className="badge-green">{row.present}</span>
                            </td>
                            <td className="table-cell text-center">
                              <span className={row.absent > 0 ? 'badge-red' : 'badge-gray'}>{row.absent}</span>
                            </td>
                            <td className="table-cell text-center">
                              <span className={row.late > 0 ? 'badge-amber' : 'badge-gray'}>{row.late}</span>
                            </td>
                            <td className="table-cell text-center">
                              <span className={row.excused > 0 ? 'badge-violet' : 'badge-gray'}>{row.excused}</span>
                            </td>
                            <td className="table-cell text-center">
                              <div className="flex items-center justify-center gap-2">
                                <div className="w-16 h-1.5 rounded-full bg-surface-200 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${pctNum >= 75 ? 'bg-success-500' : pctNum >= 50 ? 'bg-amber-500' : 'bg-danger-500'}`}
                                    style={{ width: `${Math.min(pctNum, 100)}%` }}
                                  />
                                </div>
                                <span className={`text-sm font-semibold ${pctNum >= 75 ? 'text-success-700' : pctNum >= 50 ? 'text-amber-600' : 'text-danger-600'}`}>
                                  {pct}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}