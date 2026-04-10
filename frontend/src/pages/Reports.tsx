import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { FileText, RefreshCw, Eye, ChevronDown, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { PageHeader, Spinner, Modal, FormField } from '../components/ui'
import type { Class } from '../types'

// ─── Types ────────────────────────────────────────────────────────────────────
interface TermReport {
  id: string
  student_id: string
  class_id: string
  academic_year: string
  term: string
  total_marks_obtained: number
  total_marks_possible: number
  percentage: number
  overall_grade: string
  position_in_class: number
  class_size: number
  class_teacher_comment: string | null
  head_teacher_comment: string | null
  is_published: boolean
  student?: {
    id: string
    student_id?: string
    admission_number?: string
    profile: { first_name: string; last_name: string }
  }
  class?: { name: string; section: string }
}

interface AssessmentMark {
  id: string
  subject_id: string
  midterm_marks: number | null
  midterm_total: number
  endterm_marks: number | null
  endterm_total: number
  final_marks: number
  final_total: number
  grade: string
  remarks: string | null
  subject?: { name: string; code: string }
  teacher?: { profile: { first_name: string; last_name: string } }
}

interface ReportDetail {
  student: {
    id: string
    student_id?: string
    admission_number?: string
    profile: { first_name: string; last_name: string; email?: string }
    class?: { name: string; section: string; academic_year?: string }
  }
  report: TermReport | null
  marks: AssessmentMark[]
}

const TERMS = ['Term 1', 'Term 2', 'Term 3']
const YEARS = ['2023/2024', '2024/2025', '2025/2026']

function gradeColor(g: string | null | undefined) {
  if (!g) return 'text-ink-400'
  if (g === 'A') return 'text-success-700 font-bold'
  if (g === 'B') return 'text-brand-600 font-bold'
  if (g === 'C') return 'text-amber-600 font-bold'
  if (g === 'D') return 'text-orange-500 font-bold'
  return 'text-danger-600 font-bold'
}

function positionSuffix(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

export default function Reports() {
  const { role } = useAuthStore()
  const qc = useQueryClient()

  const [classId,       setClassId]       = useState('')
  const [term,          setTerm]          = useState('Term 1')
  const [academicYear,  setAcademicYear]  = useState('2024/2025')
  const [detailOpen,    setDetailOpen]    = useState(false)
  const [detailData,    setDetailData]    = useState<ReportDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [comment,       setComment]       = useState('')
  const [headComment,   setHeadComment]   = useState('')
  const [savingComment, setSavingComment] = useState(false)

  // Track which row is expanded to show subject marks inline
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null)
  const [expandedMarks,     setExpandedMarks]     = useState<Record<string, AssessmentMark[]>>({})
  const [loadingExpanded,   setLoadingExpanded]   = useState<string | null>(null)

  const { data: classes = [] } = useQuery<Class[]>({
    queryKey: ['classes'],
    queryFn:  () => api.get('/classes').then(r => r.data.data || []),
  })

  const { data: reports = [], isLoading } = useQuery<TermReport[]>({
    queryKey: ['term-reports', classId, term, academicYear],
    queryFn:  () =>
      api.get('/assessment/reports', {
        params: { class_id: classId || undefined, term, academic_year: academicYear },
      }).then(r => r.data.data || []),
    enabled: !!classId,
  })

  const generateMutation = useMutation({
    mutationFn: () =>
      api.post('/assessment/reports/generate', { class_id: classId, term, academic_year: academicYear }),
    onSuccess: (res) => {
      const count = res.data.data?.length || 0
      toast.success(`Reports generated for ${count} student${count !== 1 ? 's' : ''}`)
      qc.invalidateQueries({ queryKey: ['term-reports', classId, term, academicYear] })
    },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed to generate reports'),
  })

  // Toggle inline subject marks row
  const toggleExpanded = async (studentId: string) => {
    if (expandedStudentId === studentId) {
      setExpandedStudentId(null)
      return
    }
    // Already fetched — just show
    if (expandedMarks[studentId]) {
      setExpandedStudentId(studentId)
      return
    }
    setLoadingExpanded(studentId)
    try {
      const res = await api.get(`/assessment/reports/${studentId}/detail`, {
        params: { term, academic_year: academicYear },
      })
      const marks: AssessmentMark[] = res.data.data?.marks || []
      setExpandedMarks(prev => ({ ...prev, [studentId]: marks }))
      setExpandedStudentId(studentId)
    } catch {
      toast.error('Failed to load subject marks')
    } finally {
      setLoadingExpanded(null)
    }
  }

  // Open full detail modal
  const openDetail = async (studentId: string) => {
    setDetailLoading(true)
    setDetailOpen(true)
    setDetailData(null)
    try {
      const res = await api.get(`/assessment/reports/${studentId}/detail`, {
        params: { term, academic_year: academicYear },
      })
      const d: ReportDetail = res.data.data
      setDetailData(d)
      setComment(d.report?.class_teacher_comment || '')
      setHeadComment(d.report?.head_teacher_comment || '')
    } catch {
      toast.error('Failed to load report detail')
      setDetailOpen(false)
    } finally {
      setDetailLoading(false)
    }
  }

  const saveComment = async () => {
    if (!detailData?.report?.id) return
    setSavingComment(true)
    try {
      await api.patch(`/assessment/reports/${detailData.report.id}/comment`, {
        class_teacher_comment: comment,
        head_teacher_comment:  headComment,
      })
      toast.success('Comments saved')
      qc.invalidateQueries({ queryKey: ['term-reports', classId, term, academicYear] })
    } catch {
      toast.error('Failed to save comments')
    } finally {
      setSavingComment(false)
    }
  }

  const filtersReady = !!classId

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Reports"
        subtitle="View and generate student term performance reports"
      />

      {/* ── Filter bar ───────────────────────────────────────────────────────── */}
      <div className="card p-5">
        <p className="text-xs font-bold text-ink-500 uppercase tracking-wide mb-4">Select Class & Period</p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <FormField label="Class">
            <select className="input" value={classId} onChange={e => { setClassId(e.target.value); setExpandedStudentId(null); setExpandedMarks({}) }}>
              <option value="">— Select class —</option>
              {classes.map(c => (
                <option key={c.id} value={c.id}>{c.name} {c.section || ''}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Term">
            <select className="input" value={term} onChange={e => { setTerm(e.target.value); setExpandedStudentId(null); setExpandedMarks({}) }}>
              {TERMS.map(t => <option key={t}>{t}</option>)}
            </select>
          </FormField>
          <FormField label="Academic Year">
            <select className="input" value={academicYear} onChange={e => { setAcademicYear(e.target.value); setExpandedStudentId(null); setExpandedMarks({}) }}>
              {YEARS.map(y => <option key={y}>{y}</option>)}
            </select>
          </FormField>
        </div>
      </div>

      {/* ── Reports table ────────────────────────────────────────────────────── */}
      {!filtersReady ? (
        <div className="card p-10 text-center">
          <FileText size={32} className="text-ink-300 mx-auto mb-3" />
          <p className="text-ink-400 text-sm">Select a class to view or generate reports.</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="px-5 py-4 border-b border-surface-100 flex items-center justify-between">
            <div>
              <p className="font-display font-semibold text-ink-900">
                {classes.find(c => c.id === classId)?.name}{' '}
                {classes.find(c => c.id === classId)?.section || ''} — {term} {academicYear}
              </p>
              <p className="text-xs text-ink-400 mt-0.5">
                {reports.length} student report{reports.length !== 1 ? 's' : ''} · Click a row to expand subject marks
              </p>
            </div>
            <button
              onClick={() => generateMutation.mutate()}
              disabled={generateMutation.isPending}
              className="btn-secondary"
            >
              {generateMutation.isPending
                ? <span className="w-4 h-4 border-2 border-surface-300 border-t-brand-600 rounded-full animate-spin" />
                : <RefreshCw size={15} />}
              {generateMutation.isPending ? 'Generating…' : 'Generate / Refresh Reports'}
            </button>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
          ) : reports.length === 0 ? (
            <div className="p-10 text-center">
              <FileText size={28} className="text-ink-300 mx-auto mb-3" />
              <p className="text-sm text-ink-600 font-medium mb-1">No reports yet</p>
              <p className="text-xs text-ink-400 mb-4">
                Enter assessment marks first, then click <strong>Generate / Refresh Reports</strong>.
              </p>
              <button
                onClick={() => generateMutation.mutate()}
                disabled={generateMutation.isPending}
                className="btn-primary"
              >
                <RefreshCw size={14} /> Generate Reports
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-surface-50">
                    <th className="table-header w-8"></th>
                    <th className="table-header w-10">Pos.</th>
                    <th className="table-header">Student</th>
                    <th className="table-header text-center">Total Marks</th>
                    <th className="table-header text-center">Percentage</th>
                    <th className="table-header text-center">Grade</th>
                    <th className="table-header text-center">Status</th>
                    <th className="table-header text-center">Full Report</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map(r => (
                    <>
                      {/* ── Summary row ── */}
                      <tr
                        key={r.id}
                        className="hover:bg-surface-50 transition-colors border-b border-surface-100 cursor-pointer"
                        onClick={() => toggleExpanded(r.student_id)}
                      >
                        {/* Expand toggle */}
                        <td className="table-cell text-center">
                          {loadingExpanded === r.student_id ? (
                            <span className="w-3 h-3 border border-brand-400 border-t-transparent rounded-full animate-spin inline-block" />
                          ) : expandedStudentId === r.student_id ? (
                            <ChevronDown size={14} className="text-brand-600 mx-auto" />
                          ) : (
                            <ChevronRight size={14} className="text-ink-300 mx-auto" />
                          )}
                        </td>

                        <td className="table-cell text-center">
                          <span className="text-sm font-bold text-ink-900">
                            {r.position_in_class ? positionSuffix(r.position_in_class) : '—'}
                          </span>
                        </td>

                        <td className="table-cell">
                          <p className="font-medium text-ink-900 text-sm">
                            {r.student?.profile.first_name} {r.student?.profile.last_name}
                          </p>
                          <p className="text-[11px] text-ink-400">
                            {r.student?.student_id || r.student?.admission_number || ''}
                          </p>
                        </td>

                        <td className="table-cell text-center">
                          <span className="text-sm font-semibold text-ink-900">
                            {r.total_marks_obtained} / {r.total_marks_possible}
                          </span>
                        </td>

                        <td className="table-cell text-center">
                          <div className="flex items-center justify-center gap-2">
                            <div className="w-16 h-1.5 rounded-full bg-surface-200 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-brand-500 transition-all"
                                style={{ width: `${Math.min(r.percentage, 100)}%` }}
                              />
                            </div>
                            <span className="text-sm font-semibold text-ink-900">
                              {r.percentage.toFixed(1)}%
                            </span>
                          </div>
                        </td>

                        <td className="table-cell text-center">
                          <span className={`text-sm ${gradeColor(r.overall_grade)}`}>
                            {r.overall_grade || '—'}
                          </span>
                        </td>

                        <td className="table-cell text-center">
                          <span className={r.is_published ? 'badge-green' : 'badge-gray'}>
                            {r.is_published ? 'Published' : 'Draft'}
                          </span>
                        </td>

                        <td className="table-cell text-center" onClick={e => e.stopPropagation()}>
                          <button
                            onClick={() => openDetail(r.student_id)}
                            className="flex items-center gap-1.5 text-xs text-brand-600 hover:text-brand-800 font-medium mx-auto"
                          >
                            <Eye size={14} /> View
                          </button>
                        </td>
                      </tr>

                      {/* ── Expanded subject marks row ── */}
                      {expandedStudentId === r.student_id && (
                        <tr key={`${r.id}-expanded`} className="bg-surface-50">
                          <td colSpan={8} className="px-6 py-4">
                            {(expandedMarks[r.student_id] || []).length === 0 ? (
                              <p className="text-xs text-ink-400 py-2">
                                No subject marks saved yet for this student in {term} {academicYear}.
                              </p>
                            ) : (
                              <div>
                                <p className="text-xs font-bold text-ink-500 uppercase tracking-wide mb-3">
                                  Subject Marks — {r.student?.profile.first_name} {r.student?.profile.last_name}
                                </p>
                                <div className="overflow-x-auto rounded-xl border border-surface-200">
                                  <table className="w-full bg-white">
                                    <thead>
                                      <tr className="bg-surface-100">
                                        <th className="table-header">Subject</th>
                                        <th className="table-header text-center">
                                          Midterm<br /><span className="text-[10px] font-normal">/ 100</span>
                                        </th>
                                        <th className="table-header text-center">
                                          End of Term<br /><span className="text-[10px] font-normal">/ 100</span>
                                        </th>
                                        <th className="table-header text-center">
                                          Final<br /><span className="text-[10px] font-normal">/ 200</span>
                                        </th>
                                        <th className="table-header text-center">%</th>
                                        <th className="table-header text-center">Grade</th>
                                        <th className="table-header">Remarks</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {expandedMarks[r.student_id].map(m => {
                                        const pct = m.final_total > 0
                                          ? (m.final_marks / m.final_total) * 100
                                          : 0
                                        return (
                                          <tr key={m.id} className="border-b border-surface-100 last:border-0">
                                            <td className="table-cell">
                                              <p className="text-sm font-medium text-ink-900">{m.subject?.name}</p>
                                              <p className="text-[11px] text-ink-400 font-mono">{m.subject?.code}</p>
                                            </td>
                                            <td className="table-cell text-center text-sm">
                                              {m.midterm_marks != null
                                                ? <span className="font-semibold">{m.midterm_marks}</span>
                                                : <span className="text-ink-300">—</span>}
                                            </td>
                                            <td className="table-cell text-center text-sm">
                                              {m.endterm_marks != null
                                                ? <span className="font-semibold">{m.endterm_marks}</span>
                                                : <span className="text-ink-300">—</span>}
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
                                    {/* Totals */}
                                    <tfoot>
                                      <tr className="bg-brand-50 border-t-2 border-brand-100">
                                        <td className="px-4 py-2 text-xs font-bold text-ink-700">TOTAL</td>
                                        <td colSpan={2} />
                                        <td className="px-4 py-2 text-center text-sm font-bold text-ink-900">
                                          {r.total_marks_obtained} / {r.total_marks_possible}
                                        </td>
                                        <td className="px-4 py-2 text-center text-sm font-bold text-ink-900">
                                          {r.percentage.toFixed(1)}%
                                        </td>
                                        <td className={`px-4 py-2 text-center text-sm ${gradeColor(r.overall_grade)}`}>
                                          {r.overall_grade}
                                        </td>
                                        <td />
                                      </tr>
                                    </tfoot>
                                  </table>
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Full student report card modal ───────────────────────────────────── */}
      <Modal open={detailOpen} onClose={() => setDetailOpen(false)} title="Student Report Card" size="xl">
        {detailLoading ? (
          <div className="flex items-center justify-center py-16"><Spinner size={28} /></div>
        ) : !detailData ? null : (
          <div className="space-y-6">
            {/* Student header */}
            <div className="flex items-center gap-4 p-4 rounded-xl bg-brand-50 border border-brand-100">
              <div className="w-14 h-14 rounded-2xl bg-brand-600 flex items-center justify-center text-white font-bold text-xl font-display">
                {detailData.student.profile.first_name[0]}{detailData.student.profile.last_name[0]}
              </div>
              <div>
                <h3 className="font-display font-bold text-ink-900 text-lg">
                  {detailData.student.profile.first_name} {detailData.student.profile.last_name}
                </h3>
                <p className="text-sm text-ink-500">
                  {detailData.student.class?.name} {detailData.student.class?.section || ''} · {term} · {academicYear}
                </p>
                <p className="text-xs text-ink-400">
                  {detailData.student.student_id
                    ? `ID: ${detailData.student.student_id}`
                    : detailData.student.admission_number
                      ? `Adm: ${detailData.student.admission_number}`
                      : ''}
                </p>
              </div>
              {detailData.report && (
                <div className="ml-auto text-right">
                  <p className="text-xs text-ink-400">Position</p>
                  <p className="text-2xl font-bold font-display text-brand-600">
                    {detailData.report.position_in_class
                      ? positionSuffix(detailData.report.position_in_class)
                      : '—'}
                  </p>
                  <p className="text-xs text-ink-400">of {detailData.report.class_size}</p>
                </div>
              )}
            </div>

            {/* Summary cards */}
            {detailData.report && (
              <div className="grid grid-cols-3 gap-3">
                {[
                  ['Total Marks',  `${detailData.report.total_marks_obtained} / ${detailData.report.total_marks_possible}`],
                  ['Percentage',   `${detailData.report.percentage.toFixed(1)}%`],
                  ['Overall Grade', detailData.report.overall_grade || '—'],
                ].map(([label, value]) => (
                  <div key={label} className="p-4 rounded-xl border border-surface-200 text-center">
                    <p className="text-xs text-ink-400 mb-1">{label}</p>
                    <p className={`text-xl font-bold font-display ${label === 'Overall Grade' ? gradeColor(detailData.report?.overall_grade) : 'text-ink-900'}`}>
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Subject breakdown */}
            <div>
              <h4 className="font-display font-semibold text-ink-900 mb-3">Subject Breakdown</h4>
              {detailData.marks.length === 0 ? (
                <p className="text-sm text-ink-400 py-4 text-center">No marks entered for this term yet.</p>
              ) : (
                <div className="card overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-surface-50">
                        <th className="table-header">Subject</th>
                        <th className="table-header text-center">Midterm<br /><span className="font-normal text-[10px]">/ 100</span></th>
                        <th className="table-header text-center">End of Term<br /><span className="font-normal text-[10px]">/ 100</span></th>
                        <th className="table-header text-center">Final<br /><span className="font-normal text-[10px]">/ 200</span></th>
                        <th className="table-header text-center">%</th>
                        <th className="table-header text-center">Grade</th>
                        <th className="table-header">Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailData.marks.map(m => {
                        const pct = m.final_total > 0 ? (m.final_marks / m.final_total) * 100 : 0
                        return (
                          <tr key={m.id} className="border-b border-surface-100 last:border-0 hover:bg-surface-50">
                            <td className="table-cell">
                              <p className="font-medium text-ink-900 text-sm">{m.subject?.name}</p>
                              <p className="text-[11px] text-ink-400 font-mono">{m.subject?.code}</p>
                            </td>
                            <td className="table-cell text-center text-sm">
                              {m.midterm_marks != null ? m.midterm_marks : <span className="text-ink-300">—</span>}
                            </td>
                            <td className="table-cell text-center text-sm">
                              {m.endterm_marks != null ? m.endterm_marks : <span className="text-ink-300">—</span>}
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
                    {detailData.report && (
                      <tfoot>
                        <tr className="bg-brand-50 border-t-2 border-brand-100">
                          <td className="px-4 py-3 font-bold text-sm text-ink-900">TOTAL</td>
                          <td colSpan={2} />
                          <td className="px-4 py-3 text-center font-bold text-sm text-ink-900">
                            {detailData.report.total_marks_obtained} / {detailData.report.total_marks_possible}
                          </td>
                          <td className="px-4 py-3 text-center font-bold text-sm text-ink-900">
                            {detailData.report.percentage.toFixed(1)}%
                          </td>
                          <td className={`px-4 py-3 text-center text-sm ${gradeColor(detailData.report.overall_grade)}`}>
                            {detailData.report.overall_grade}
                          </td>
                          <td />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              )}
            </div>

            {/* Teacher comments */}
            <div className="space-y-3">
              <h4 className="font-display font-semibold text-ink-900">Teacher Comments</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label="Class Teacher's Comment">
                  <textarea
                    className="input resize-none"
                    rows={3}
                    placeholder="Comment on the student's performance…"
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                  />
                </FormField>
                <FormField label="Head Teacher's Comment">
                  <textarea
                    className="input resize-none"
                    rows={3}
                    placeholder="Head teacher's remark…"
                    value={headComment}
                    onChange={e => setHeadComment(e.target.value)}
                    disabled={role !== 'admin'}
                  />
                </FormField>
              </div>
              {detailData.report && (
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="publish"
                      checked={detailData.report.is_published}
                      onChange={async (e) => {
                        try {
                          await api.patch(`/assessment/reports/${detailData.report!.id}/comment`, {
                            is_published: e.target.checked,
                          })
                          toast.success(e.target.checked ? 'Report published' : 'Report unpublished')
                          setDetailData(prev => prev ? {
                            ...prev,
                            report: prev.report ? { ...prev.report, is_published: e.target.checked } : null,
                          } : null)
                          qc.invalidateQueries({ queryKey: ['term-reports', classId, term, academicYear] })
                        } catch {
                          toast.error('Failed to update publish status')
                        }
                      }}
                      className="accent-brand-600 w-4 h-4"
                    />
                    <label htmlFor="publish" className="text-sm text-ink-700 cursor-pointer">
                      Mark as Published
                    </label>
                  </div>
                  <button
                    onClick={saveComment}
                    disabled={savingComment || !detailData.report}
                    className="btn-primary"
                  >
                    {savingComment
                      ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      : null}
                    Save Comments
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}