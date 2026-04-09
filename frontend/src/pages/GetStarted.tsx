import { useQuery } from '@tanstack/react-query'
import { CheckCircle, Circle, ArrowRight, Building2, Users, BookMarked, BookOpen, GraduationCap } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../lib/api'
import { PageHeader } from '../components/ui'
import type { Institution, Class, Subject, Teacher, Student } from '../types'

export default function GetStarted() {
  const { data: institution } = useQuery<Institution>({ queryKey: ['institution'], queryFn: () => api.get('/institution').then(r => r.data.data) })
  const { data: classes = [] } = useQuery<Class[]>({ queryKey: ['classes'], queryFn: () => api.get('/classes').then(r => r.data.data || []) })
  const { data: subjects = [] } = useQuery<Subject[]>({ queryKey: ['subjects'], queryFn: () => api.get('/subjects').then(r => r.data.data || []) })
  const { data: teachers = [] } = useQuery<Teacher[]>({ queryKey: ['teachers'], queryFn: () => api.get('/teachers').then(r => r.data.data || []) })
  const { data: students = [] } = useQuery<Student[]>({ queryKey: ['students'], queryFn: () => api.get('/students').then(r => r.data.data || []) })

  const steps = [
    {
      icon: <Building2 size={22} />, title: 'Set up Institution Profile', description: 'Add your school name, logo, contact info, and motto.',
      href: '/institution', done: !!(institution?.phone && institution?.address), color: 'brand',
    },
    {
      icon: <BookOpen size={22} />, title: 'Add Subjects', description: 'Configure the subjects taught at your school.',
      href: '/subjects', done: subjects.length > 0, color: 'violet',
    },
    {
      icon: <BookMarked size={22} />, title: 'Create Classes', description: 'Set up your grade levels and class sections.',
      href: '/classes', done: classes.length > 0, color: 'amber',
    },
    {
      icon: <Users size={22} />, title: 'Invite Teachers', description: 'Send invitation links to your teaching staff.',
      href: '/users', done: teachers.length > 0, color: 'green',
    },
    {
      icon: <GraduationCap size={22} />, title: 'Enroll Students', description: 'Invite students and assign them to their classes.',
      href: '/users', done: students.length > 0, color: 'red',
    },
  ]

  const completed = steps.filter(s => s.done).length
  const pct = Math.round((completed / steps.length) * 100)

  const colorMap: Record<string, string> = {
    brand: 'bg-brand-50 text-brand-600', violet: 'bg-violet-50 text-violet-600',
    amber: 'bg-amber-50 text-amber-600', green: 'bg-success-50 text-success-700', red: 'bg-danger-50 text-danger-700',
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      <PageHeader title="Get Started" subtitle="Follow these steps to set up Pulse School Suite" />

      {/* Progress */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-2">
          <p className="text-sm font-semibold text-ink-700">Setup Progress</p>
          <p className="text-sm font-bold text-brand-600">{completed}/{steps.length} complete</p>
        </div>
        <div className="h-3 bg-surface-200 rounded-full overflow-hidden">
          <div className="h-full bg-brand-500 rounded-full transition-all duration-700" style={{ width: `${pct}%` }} />
        </div>
        {pct === 100 && (
          <p className="text-sm text-success-700 font-medium mt-3 flex items-center gap-2">
            <CheckCircle size={16} /> You're all set! Your school is ready to use.
          </p>
        )}
      </div>

      {/* Steps */}
      <div className="space-y-3">
        {steps.map((step, i) => (
          <Link key={i} to={step.done ? '#' : step.href}
            className={`card p-5 flex items-center gap-4 transition-all ${step.done ? 'opacity-60' : 'hover:shadow-card hover:border-brand-200'}`}>
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${step.done ? 'bg-success-50 text-success-700' : colorMap[step.color]}`}>
              {step.done ? <CheckCircle size={22} /> : step.icon}
            </div>
            <div className="flex-1 min-w-0">
              <p className={`font-display font-semibold ${step.done ? 'line-through text-ink-400' : 'text-ink-900'}`}>{step.title}</p>
              <p className="text-sm text-ink-400 mt-0.5">{step.description}</p>
            </div>
            {step.done ? (
              <span className="badge-green shrink-0">Done</span>
            ) : (
              <ArrowRight size={18} className="text-ink-300 shrink-0" />
            )}
          </Link>
        ))}
      </div>
    </div>
  )
}
