import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, FlaskConical,
  DollarSign, Library, MessageSquare, Bell, Building2,
  Rocket, BookMarked, ChevronLeft, LogOut, UserCog, ClipboardPen, BarChart2, ClipboardCheck,
} from 'lucide-react'
import { useAuthStore } from '../../context/authStore'
import type { UserRole } from '../../types'

interface NavItem {
  label: string
  href: string
  icon: React.ReactNode
  roles: UserRole[]
  section?: string
}

const navItems: NavItem[] = [
  { label: 'Get Started',     href: '/get-started',   icon: <Rocket size={18} />,         roles: ['admin'],                              section: 'Setup'      },
  { label: 'Institution',     href: '/institution',   icon: <Building2 size={18} />,      roles: ['admin'],                              section: 'Setup'      },
  { label: 'Dashboard',       href: '/dashboard',     icon: <LayoutDashboard size={18} />,roles: ['admin','teacher','student','parent'],  section: 'Main'       },
  { label: 'Classes',         href: '/classes',       icon: <BookMarked size={18} />,     roles: ['admin','teacher'],                    section: 'Academic'   },
  { label: 'Subjects',        href: '/subjects',      icon: <BookOpen size={18} />,       roles: ['admin','teacher'],                    section: 'Academic'   },
  { label: 'Exams',           href: '/exams',         icon: <FlaskConical size={18} />,   roles: ['admin','teacher','student','parent'],  section: 'Academic'   },
  { label: 'Assessment',      href: '/assessment',    icon: <ClipboardPen size={18} />,   roles: ['admin','teacher'],                    section: 'Academic'   },
  { label: 'Attendance',      href: '/attendance',    icon: <ClipboardCheck size={18} />, roles: ['admin','teacher'],                    section: 'Academic'   },
  { label: 'Reports',         href: '/reports',       icon: <BarChart2 size={18} />,      roles: ['admin','teacher'],                    section: 'Academic'   },
  { label: 'Students',        href: '/students',      icon: <GraduationCap size={18} />,  roles: ['admin','teacher','parent'],           section: 'People'     },
  { label: 'Teachers',        href: '/teachers',      icon: <Users size={18} />,          roles: ['admin'],                              section: 'People'     },
  { label: 'User Management', href: '/users',         icon: <UserCog size={18} />,        roles: ['admin'],                              section: 'People'     },
  { label: 'Finance',         href: '/finance',       icon: <DollarSign size={18} />,     roles: ['admin','parent'],                     section: 'Operations' },
  { label: 'Library',         href: '/library',       icon: <Library size={18} />,        roles: ['admin','teacher','student'],          section: 'Operations' },
  { label: 'Communication',   href: '/communication', icon: <MessageSquare size={18} />,  roles: ['admin','teacher','student','parent'],  section: 'Operations' },
  { label: 'Notifications',   href: '/notifications', icon: <Bell size={18} />,           roles: ['admin','teacher','student','parent'],  section: 'Operations' },
]

interface Props {
  collapsed: boolean
  onToggle: () => void
  institutionName: string
}

export default function Sidebar({ collapsed, onToggle, institutionName }: Props) {
  const { profile, role, signOut } = useAuthStore()

  const allowed = navItems.filter(i => role && i.roles.includes(role))

  const sections: Record<string, NavItem[]> = {}
  for (const item of allowed) {
    const sec = item.section || 'Other'
    if (!sections[sec]) sections[sec] = []
    sections[sec].push(item)
  }

  return (
    <aside className={`
      fixed left-0 top-0 h-screen bg-white border-r border-surface-200 z-30 flex flex-col
      transition-all duration-300 ease-in-out
      ${collapsed ? 'w-[72px]' : 'w-64'}
    `}>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-4 border-b border-surface-100">
        <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center shrink-0 shadow-soft">
          <span className="text-white font-display font-bold text-base">P</span>
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <p className="font-display font-bold text-ink-900 text-sm leading-tight truncate">Pulse School Suite</p>
            <p className="text-[11px] text-ink-400 truncate">{institutionName}</p>
          </div>
        )}
        <button
          onClick={onToggle}
          className="ml-auto p-1 rounded-lg text-ink-300 hover:text-ink-700 hover:bg-surface-100 transition-all"
        >
          <ChevronLeft size={16} className={`transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {Object.entries(sections).map(([section, items]) => (
          <div key={section} className="mb-2">
            {!collapsed && (
              <p className="text-[10px] font-bold text-ink-300 uppercase tracking-widest px-3 py-1.5">{section}</p>
            )}
            {items.map(item => (
              <NavLink
                key={item.href}
                to={item.href}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  isActive
                    ? 'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 bg-brand-600 text-white shadow-soft'
                    : 'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 text-ink-500 hover:bg-surface-100 hover:text-ink-900'
                }
              >
                <span className="shrink-0">{item.icon}</span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="border-t border-surface-100 p-2">
        <NavLink
          to="/profile"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 cursor-pointer
             ${isActive ? 'bg-brand-50 text-brand-700' : 'hover:bg-surface-100'}`
          }
        >
          <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center shrink-0 text-brand-700 font-bold text-sm">
            {profile?.first_name?.[0]}{profile?.last_name?.[0]}
          </div>
          {!collapsed && (
            <div className="overflow-hidden flex-1">
              <p className="text-sm font-semibold text-ink-900 truncate">{profile?.first_name} {profile?.last_name}</p>
              <p className="text-xs text-ink-400 capitalize">{profile?.role}</p>
            </div>
          )}
        </NavLink>
        <button
          onClick={signOut}
          title={collapsed ? 'Sign out' : undefined}
          className="mt-1 w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-ink-500 hover:bg-danger-50 hover:text-danger-700 transition-all duration-150"
        >
          <LogOut size={16} className="shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </aside>
  )
}