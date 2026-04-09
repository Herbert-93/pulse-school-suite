import { X, AlertCircle, Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'

// ─── Modal ───────────────────────────────────────────────────────────────────
interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}
export function Modal({ open, onClose, title, children, size = 'md' }: ModalProps) {
  if (!open) return null
  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-ink-900/40 backdrop-blur-sm" />
      <div
        className={`relative w-full ${widths[size]} bg-white rounded-xl2 shadow-pop animate-slide-up max-h-[90vh] flex flex-col`}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-100">
          <h2 className="font-display font-semibold text-lg text-ink-900">{title}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg text-ink-300 hover:text-ink-700 hover:bg-surface-100 transition-all">
            <X size={16} />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-6">{children}</div>
      </div>
    </div>
  )
}

// ─── Spinner ─────────────────────────────────────────────────────────────────
export function Spinner({ size = 20 }: { size?: number }) {
  return <Loader2 size={size} className="animate-spin text-brand-500" />
}

// ─── Empty State ─────────────────────────────────────────────────────────────
export function EmptyState({ icon, title, description, action }: {
  icon: ReactNode; title: string; description?: string; action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="w-14 h-14 rounded-xl2 bg-surface-100 flex items-center justify-center text-ink-300 mb-4">{icon}</div>
      <p className="font-display font-semibold text-ink-900 text-base mb-1">{title}</p>
      {description && <p className="text-sm text-ink-400 mb-4 max-w-xs">{description}</p>}
      {action}
    </div>
  )
}

// ─── Stat Card ────────────────────────────────────────────────────────────────
export function StatCard({ label, value, icon, color, trend }: {
  label: string; value: string | number; icon: ReactNode
  color: 'blue' | 'green' | 'amber' | 'violet' | 'red'
  trend?: { value: string; up: boolean }
}) {
  const colors = {
    blue:   'bg-brand-50 text-brand-600',
    green:  'bg-success-50 text-success-700',
    amber:  'bg-warning-50 text-warning-700',
    violet: 'bg-violet-50 text-violet-700',
    red:    'bg-danger-50 text-danger-700',
  }
  return (
    <div className="stat-card">
      <div className={`stat-icon ${colors[color]}`}>{icon}</div>
      <div>
        <p className="text-xs text-ink-400 font-medium">{label}</p>
        <p className="text-2xl font-bold font-display text-ink-900 mt-0.5">{value}</p>
        {trend && (
          <p className={`text-xs mt-1 font-medium ${trend.up ? 'text-success-700' : 'text-danger-500'}`}>
            {trend.up ? '↑' : '↓'} {trend.value}
          </p>
        )}
      </div>
    </div>
  )
}

// ─── Page Header ─────────────────────────────────────────────────────────────
export function PageHeader({ title, subtitle, action }: {
  title: string; subtitle?: string; action?: ReactNode
}) {
  return (
    <div className="page-header flex items-start justify-between">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-sub">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

// ─── Error Alert ─────────────────────────────────────────────────────────────
export function ErrorAlert({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-3 p-4 rounded-xl bg-danger-50 border border-danger-200 text-danger-700">
      <AlertCircle size={18} className="shrink-0" />
      <p className="text-sm">{message}</p>
    </div>
  )
}

// ─── Badge helpers ───────────────────────────────────────────────────────────
export function RoleBadge({ role }: { role: string }) {
  const map: Record<string, string> = {
    admin:   'badge-violet',
    teacher: 'badge-blue',
    student: 'badge-green',
    parent:  'badge-amber',
  }
  return <span className={map[role] || 'badge-gray'}>{role}</span>
}

export function StatusBadge({ active }: { active: boolean }) {
  return active
    ? <span className="badge-green">Active</span>
    : <span className="badge-gray">Inactive</span>
}

// ─── Form Field ───────────────────────────────────────────────────────────────
export function FormField({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="label">{label}</label>
      {children}
      {error && <p className="text-xs text-danger-500">{error}</p>}
    </div>
  )
}

// ─── Confirm Dialog ──────────────────────────────────────────────────────────
export function ConfirmDialog({ open, onClose, onConfirm, title, message, loading }: {
  open: boolean; onClose: () => void; onConfirm: () => void
  title: string; message: string; loading?: boolean
}) {
  if (!open) return null
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-sm text-ink-600 mb-6">{message}</p>
      <div className="flex gap-3 justify-end">
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-danger" onClick={onConfirm} disabled={loading}>
          {loading ? <Spinner size={14} /> : null}
          Confirm
        </button>
      </div>
    </Modal>
  )
}

// ─── Select ──────────────────────────────────────────────────────────────────
export function Select({ value, onChange, options, placeholder, className = '' }: {
  value: string; onChange: (v: string) => void
  options: { value: string; label: string }[]
  placeholder?: string; className?: string
}) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className={`input ${className}`}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}
