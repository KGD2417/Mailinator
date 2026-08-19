import { NavLink } from 'react-router-dom';
import {
  BarChart3, FileText, LayoutDashboard, ListTree, Mail, PenSquare, Send, Settings, Users,
} from 'lucide-react';
import { useApi } from '@/lib/api';
import type { BrevoStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/lists', label: 'Lists', icon: ListTree },
  { to: '/campaigns', label: 'Campaigns', icon: Send },
  { to: '/templates', label: 'Templates', icon: FileText },
  { to: '/compose', label: 'Compose', icon: PenSquare },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const { data: status } = useApi<BrevoStatus>('/brevo/status');

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-surface">
      <div className="flex items-center gap-2.5 px-4 py-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-ink text-white">
          <Mail className="size-4" />
        </div>
        <div className="leading-tight">
          <div className="text-[13px] font-semibold text-ink">TriSparc Mail</div>
          <div className="text-[11px] text-muted">Local workspace</div>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 px-2 py-2">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                'focus-ring flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                isActive ? 'bg-ink/[0.06] text-ink' : 'text-muted hover:bg-ink/[0.03] hover:text-ink',
              )
            }
          >
            <Icon className="size-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-line p-3">
        <NavLink
          to="/settings"
          className="focus-ring flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-ink/[0.03]"
        >
          <span
            className={cn(
              'size-1.5 shrink-0 rounded-full',
              status?.connected ? 'bg-emerald-500' : status === undefined ? 'bg-ink/20' : 'bg-red-500',
            )}
          />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[12px] font-medium text-ink">
              {status?.connected ? 'Brevo connected' : status ? 'Brevo offline' : 'Checking…'}
            </span>
            <span className="block truncate text-[11px] text-muted">
              {status?.sender.email ?? 'contact@trisparc.co'}
            </span>
          </span>
        </NavLink>
      </div>
    </aside>
  );
}
