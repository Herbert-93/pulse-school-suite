import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, DollarSign, TrendingUp, AlertCircle, CheckCircle } from 'lucide-react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import api from '../lib/api'
import { useAuthStore } from '../context/authStore'
import { Modal, PageHeader, Spinner, FormField, StatCard } from '../components/ui'
import type { FeeStructure, FeePayment, Student, Class } from '../types'

export default function Finance() {
  const { role } = useAuthStore()
  const qc = useQueryClient()
  const [tab, setTab] = useState<'overview' | 'structures' | 'payments'>('overview')
  const [showAddStructure, setShowAddStructure] = useState(false)
  const [showAddPayment, setShowAddPayment] = useState(false)
  const [feeForm, setFeeForm] = useState({ name: '', class_id: '', amount: '', due_date: '', academic_year: '2024/2025', term: 'Term 1', description: '' })
  const [payForm, setPayForm] = useState({ student_id: '', fee_structure_id: '', amount_paid: '', payment_method: 'cash', reference_number: '', notes: '' })

  const { data: summary } = useQuery({
    queryKey: ['finance-summary'],
    queryFn: () => api.get('/finance/summary').then(r => r.data.data),
  })
  const { data: structures = [], isLoading: loadingStructures } = useQuery<FeeStructure[]>({
    queryKey: ['fee-structures'],
    queryFn: () => api.get('/finance/fee-structures').then(r => r.data.data || []),
  })
  const { data: payments = [], isLoading: loadingPayments } = useQuery<FeePayment[]>({
    queryKey: ['fee-payments'],
    queryFn: () => api.get('/finance/payments').then(r => r.data.data || []),
    enabled: role === 'admin',
  })
  const { data: students = [] } = useQuery<Student[]>({
    queryKey: ['students'],
    queryFn: () => api.get('/students').then(r => r.data.data || []),
    enabled: role === 'admin',
  })
  const { data: classes = [] } = useQuery<Class[]>({
    queryKey: ['classes'],
    queryFn: () => api.get('/classes').then(r => r.data.data || []),
  })

  const addStructureMutation = useMutation({
    mutationFn: (d: object) => api.post('/finance/fee-structures', d),
    onSuccess: () => { toast.success('Fee structure created'); qc.invalidateQueries({ queryKey: ['fee-structures'] }); setShowAddStructure(false) },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed'),
  })
  const addPaymentMutation = useMutation({
    mutationFn: (d: object) => api.post('/finance/payments', d),
    onSuccess: () => { toast.success('Payment recorded'); qc.invalidateQueries({ queryKey: ['fee-payments', 'finance-summary'] }); setShowAddPayment(false) },
    onError: (e: any) => toast.error(e.response?.data?.error || 'Failed'),
  })

  const fmt = (n: number) => new Intl.NumberFormat('en-UG', { style: 'currency', currency: 'UGX', maximumFractionDigits: 0 }).format(n)

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader title="Finance" subtitle="Fee management and payments" />

      {/* Summary stats */}
      {summary && role === 'admin' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Monthly Collection" value={fmt(summary.monthly_revenue)} icon={<DollarSign size={22} />} color="green" />
          <StatCard label="Total Collected" value={fmt(summary.total_collected)} icon={<TrendingUp size={22} />} color="blue" />
          <StatCard label="Outstanding" value={fmt(summary.outstanding)} icon={<AlertCircle size={22} />} color="amber" />
          <StatCard label="Collection Rate" value={`${summary.collection_rate}%`} icon={<CheckCircle size={22} />} color="violet" />
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-surface-100 rounded-xl w-fit">
        {['overview', 'structures', ...(role === 'admin' ? ['payments'] : [])].map(t => (
          <button key={t} onClick={() => setTab(t as any)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all capitalize ${tab === t ? 'bg-white text-ink-900 shadow-soft' : 'text-ink-500 hover:text-ink-700'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'structures' && (
        <div className="space-y-4">
          {role === 'admin' && (
            <div className="flex justify-end">
              <button className="btn-primary" onClick={() => setShowAddStructure(true)}><Plus size={16} /> Add Fee Structure</button>
            </div>
          )}
          {loadingStructures ? <div className="flex items-center justify-center py-16"><Spinner /></div> : (
            <div className="card overflow-hidden">
              <table className="w-full">
                <thead><tr>{['Name', 'Class', 'Amount', 'Due Date', 'Term', 'Year'].map(h => <th key={h} className="table-header">{h}</th>)}</tr></thead>
                <tbody>
                  {structures.map(s => (
                    <tr key={s.id} className="hover:bg-surface-50">
                      <td className="table-cell font-medium">{s.name}</td>
                      <td className="table-cell text-xs">{s.class?.name || 'All classes'}</td>
                      <td className="table-cell font-mono font-semibold text-success-700">{fmt(s.amount)}</td>
                      <td className="table-cell text-xs">{s.due_date ? format(new Date(s.due_date), 'dd MMM yyyy') : '—'}</td>
                      <td className="table-cell"><span className="badge-blue">{s.term}</span></td>
                      <td className="table-cell text-xs">{s.academic_year}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {structures.length === 0 && <p className="text-center text-sm text-ink-400 py-12">No fee structures yet</p>}
            </div>
          )}
        </div>
      )}

      {tab === 'payments' && role === 'admin' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button className="btn-primary" onClick={() => setShowAddPayment(true)}><Plus size={16} /> Record Payment</button>
          </div>
          {loadingPayments ? <div className="flex items-center justify-center py-16"><Spinner /></div> : (
            <div className="card overflow-hidden">
              <table className="w-full">
                <thead><tr>{['Student', 'Fee', 'Amount Paid', 'Method', 'Date', 'Status'].map(h => <th key={h} className="table-header">{h}</th>)}</tr></thead>
                <tbody>
                  {payments.map(p => (
                    <tr key={p.id} className="hover:bg-surface-50">
                      <td className="table-cell">
                        <p className="font-medium">{p.student?.profile?.first_name} {p.student?.profile?.last_name}</p>
                      </td>
                      <td className="table-cell text-xs">{p.fee_structure?.name || '—'}</td>
                      <td className="table-cell font-mono font-semibold text-success-700">{fmt(p.amount_paid)}</td>
                      <td className="table-cell text-xs capitalize">{p.payment_method}</td>
                      <td className="table-cell text-xs">{format(new Date(p.payment_date), 'dd MMM yyyy')}</td>
                      <td className="table-cell"><span className={p.status === 'paid' ? 'badge-green' : p.status === 'overdue' ? 'badge-red' : 'badge-amber'}>{p.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {payments.length === 0 && <p className="text-center text-sm text-ink-400 py-12">No payments recorded yet</p>}
            </div>
          )}
        </div>
      )}

      {tab === 'overview' && (
        <div className="card p-6">
          <h3 className="font-display font-semibold text-ink-900 mb-4">Financial Overview</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {structures.slice(0, 6).map(s => (
              <div key={s.id} className="p-4 rounded-xl border border-surface-200 hover:border-brand-200 transition-colors">
                <p className="font-semibold text-ink-900 text-sm">{s.name}</p>
                <p className="text-2xl font-bold font-display text-success-700 mt-1">{fmt(s.amount)}</p>
                <p className="text-xs text-ink-400 mt-1">{s.term} · {s.academic_year}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Fee Structure Modal */}
      <Modal open={showAddStructure} onClose={() => setShowAddStructure(false)} title="Add Fee Structure">
        <form onSubmit={e => { e.preventDefault(); addStructureMutation.mutate({ ...feeForm, amount: Number(feeForm.amount) }) }} className="space-y-4">
          <FormField label="Name"><input className="input" required placeholder="e.g. Term 1 School Fees" value={feeForm.name} onChange={e => setFeeForm(f => ({ ...f, name: e.target.value }))} /></FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Class (optional)">
              <select className="input" value={feeForm.class_id} onChange={e => setFeeForm(f => ({ ...f, class_id: e.target.value }))}>
                <option value="">All Classes</option>
                {classes.map(c => <option key={c.id} value={c.id}>{c.name} {c.section}</option>)}
              </select>
            </FormField>
            <FormField label="Amount (UGX)"><input className="input" type="number" required value={feeForm.amount} onChange={e => setFeeForm(f => ({ ...f, amount: e.target.value }))} /></FormField>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Term">
              <select className="input" value={feeForm.term} onChange={e => setFeeForm(f => ({ ...f, term: e.target.value }))}>
                {['Term 1', 'Term 2', 'Term 3'].map(t => <option key={t}>{t}</option>)}
              </select>
            </FormField>
            <FormField label="Due Date"><input className="input" type="date" value={feeForm.due_date} onChange={e => setFeeForm(f => ({ ...f, due_date: e.target.value }))} /></FormField>
          </div>
          <div className="flex gap-3 justify-end">
            <button type="button" className="btn-secondary" onClick={() => setShowAddStructure(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={addStructureMutation.isPending}>Create</button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal open={showAddPayment} onClose={() => setShowAddPayment(false)} title="Record Payment">
        <form onSubmit={e => { e.preventDefault(); addPaymentMutation.mutate({ ...payForm, amount_paid: Number(payForm.amount_paid) }) }} className="space-y-4">
          <FormField label="Student">
            <select className="input" required value={payForm.student_id} onChange={e => setPayForm(f => ({ ...f, student_id: e.target.value }))}>
              <option value="">Select student…</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.profile?.first_name} {s.profile?.last_name}</option>)}
            </select>
          </FormField>
          <FormField label="Fee Structure">
            <select className="input" value={payForm.fee_structure_id} onChange={e => setPayForm(f => ({ ...f, fee_structure_id: e.target.value }))}>
              <option value="">Select fee…</option>
              {structures.map(s => <option key={s.id} value={s.id}>{s.name} — {fmt(s.amount)}</option>)}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Amount Paid (UGX)"><input className="input" type="number" required value={payForm.amount_paid} onChange={e => setPayForm(f => ({ ...f, amount_paid: e.target.value }))} /></FormField>
            <FormField label="Payment Method">
              <select className="input" value={payForm.payment_method} onChange={e => setPayForm(f => ({ ...f, payment_method: e.target.value }))}>
                {['cash', 'bank_transfer', 'mobile_money', 'cheque'].map(m => <option key={m} value={m} className="capitalize">{m.replace('_', ' ')}</option>)}
              </select>
            </FormField>
          </div>
          <FormField label="Reference Number"><input className="input" placeholder="Transaction ref…" value={payForm.reference_number} onChange={e => setPayForm(f => ({ ...f, reference_number: e.target.value }))} /></FormField>
          <div className="flex gap-3 justify-end">
            <button type="button" className="btn-secondary" onClick={() => setShowAddPayment(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={addPaymentMutation.isPending}>Record Payment</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
