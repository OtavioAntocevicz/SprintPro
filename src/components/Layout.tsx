import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useOnlineUsers } from '../hooks/useOnlineUsers'
import { logout } from '../services/auth'
import { useAuthStore } from '../store/authStore'
import { useHeaderSearchStore } from '../store/headerSearchStore'
import { useSidebarStore } from '../store/sidebarStore'
import { useThemeStore } from '../store/themeStore'
import { userRoleLabel } from '../utils/userRoleLabel'
import {
  IconCompleted,
  IconDashboard,
  IconKanban,
  IconLogout,
  IconMembers,
  IconReports,
  IconSettings,
} from './AppIcons'
import { BrandLogo } from './BrandLogo'
import { Avatar, DropdownMenu } from './ui'
import { initialsOf } from './uiStyles'

type Props = {
  searchPlaceholder?: string
  showSearch?: boolean
  children: React.ReactNode
}

const navItems = [
  { icon: IconDashboard, label: 'Dashboard', to: '/dashboard' },
  { icon: IconKanban, label: 'Quadros', to: '/boards' },
  { icon: IconCompleted, label: 'Concluídos', to: '/completed' },
  { icon: IconMembers, label: 'Membros', to: '/members' },
  { icon: IconReports, label: 'Relatórios', to: '/reports' },
  { icon: IconSettings, label: 'Configurações', to: '/settings' },
]

function SidebarToggleIcon({ collapsed }: { collapsed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
      {collapsed ? (
        <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  )
}

export function Layout({ searchPlaceholder = 'Buscar tarefas...', showSearch = true, children }: Props) {
  const navigate = useNavigate()
  const appUser = useAuthStore((state) => state.appUser)
  const theme = useThemeStore((state) => state.theme)
  const toggleTheme = useThemeStore((state) => state.toggleTheme)
  const collapsed = useSidebarStore((state) => state.collapsed)
  const toggleCollapsed = useSidebarStore((state) => state.toggleCollapsed)
  const onlineUsers = useOnlineUsers(appUser?.organizationId)
  const query = useHeaderSearchStore((s) => s.query)
  const setQuery = useHeaderSearchStore((s) => s.setQuery)
  const location = useLocation()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [lastPath, setLastPath] = useState(location.pathname)

  // Fecha a gaveta mobile ao trocar de rota.
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setMobileNavOpen(false)
  }

  useEffect(() => {
    if (!mobileNavOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false)
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [mobileNavOpen])

  useEffect(() => {
    document.body.dataset.theme = theme
    return () => {
      delete document.body.dataset.theme
    }
  }, [theme])

  const initials = initialsOf(appUser?.fullName || appUser?.email)

  const navLinkClass = (isActive: boolean) =>
    `flex items-center rounded-control text-sm font-medium transition-colors ${
      collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2'
    } ${
      isActive
        ? 'bg-primary text-on-primary'
        : 'text-ink-muted hover:bg-sunken hover:text-ink'
    }`

  function onSearchSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (query.trim()) {
      navigate('/boards')
    }
  }

  return (
    <div
      className={`min-h-screen bg-canvas text-ink ${
        theme === 'dark' ? 'dark' : ''
      }`}
    >
      <div className="flex min-h-screen">
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <button
              type="button"
              aria-label="Fechar menu"
              onClick={() => setMobileNavOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
            />
            <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-line bg-canvas p-5 shadow-xl">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <Link to="/dashboard" className="inline-flex">
                    <BrandLogo size="lg" />
                  </Link>
                  <p className="truncate text-sm text-ink-subtle">
                    {appUser?.organizationName ?? 'Workspace'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Fechar menu"
                  autoFocus
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-ink-subtle hover:bg-sunken hover:text-ink"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              <nav aria-label="Navegação principal" className="mt-8 flex-1 space-y-1 overflow-y-auto">
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-control px-3 py-3 text-base font-medium transition-colors ${
                        isActive ? 'bg-primary text-on-primary' : 'text-ink-muted hover:bg-sunken hover:text-ink'
                      }`
                    }
                  >
                    <item.icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>
          </div>
        )}

        <aside
          className={`sticky top-0 hidden h-screen shrink-0 flex-col md:flex border-r border-line bg-canvas transition-[width,padding] duration-200 ${
            collapsed ? 'w-[4.5rem] px-2 py-4' : 'w-60 p-5'
          }`}
        >
          <div
            className={`flex shrink-0 ${collapsed ? 'flex-col items-center gap-2' : 'items-start justify-between gap-2'}`}
          >
            {collapsed ? (
              <Link to="/dashboard" title="SprintPro" className="block">
                <img
                  src="/logo.svg"
                  alt="SprintPro"
                  className="mx-auto h-8 w-8 rounded-[22%] dark:ring-1 dark:ring-line"
                />
              </Link>
            ) : (
              <div className="min-w-0 flex-1">
                <Link to="/dashboard" className="inline-flex">
                  <BrandLogo size="lg" />
                </Link>
                <p className="truncate text-sm text-ink-subtle">
                  {appUser?.organizationName ?? 'Workspace'}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={toggleCollapsed}
              title={collapsed ? 'Expandir menu' : 'Recolher menu'}
              aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
              aria-expanded={!collapsed}
              className={`grid shrink-0 place-items-center rounded-md text-ink-subtle hover:bg-sunken hover:text-ink-muted ${
                collapsed ? 'h-8 w-8' : 'h-8 w-8 self-start'
              }`}
            >
              <SidebarToggleIcon collapsed={collapsed} />
            </button>
          </div>

          <nav aria-label="Navegação principal" className={`flex-1 space-y-1 overflow-y-auto ${collapsed ? 'mt-4' : 'mt-8'}`}>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={({ isActive }) => navLinkClass(isActive)}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            ))}
          </nav>

        </aside>

        <main className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-10 border-b border-line/80 bg-surface/90 px-3 py-2.5 backdrop-blur-md sm:px-6 sm:py-3">
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Abrir menu"
                aria-expanded={mobileNavOpen}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-card border border-line bg-surface text-ink-muted transition hover:bg-canvas md:hidden"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
                </svg>
              </button>
              {showSearch ? (
                <form onSubmit={onSearchSubmit} className="relative min-w-0 flex-1">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3-3" strokeLinecap="round" />
                  </svg>
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={searchPlaceholder}
                    aria-label="Buscar tarefas"
                    className="w-full rounded-card border border-line bg-canvas py-2.5 pl-10 pr-4 text-sm text-ink outline-none transition placeholder:text-ink-subtle focus:border-focus focus:bg-surface focus:ring-2 focus:ring-focus/20"
                  />
                </form>
              ) : (
                <div className="min-w-0 flex-1" />
              )}

              <div
                className="hidden items-center gap-2 rounded-card border border-line bg-canvas px-3 py-2 sm:flex"
                title={
                  onlineUsers.length
                    ? `Online agora: ${onlineUsers.map((u) => u.fullName || u.email).join(', ')}`
                    : 'Ninguém online agora'
                }
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-medium text-ink-muted">
                  {onlineUsers.length} online
                </span>
                <div className="flex -space-x-1.5">
                  {onlineUsers.slice(0, 3).map((user) => (
                    <Avatar
                      key={user.id}
                      name={user.fullName || user.email}
                      size="sm"
                      className="border border-surface"
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
                aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-card border border-line bg-surface text-ink-muted transition hover:bg-canvas"
              >
                {theme === 'dark' ? (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
                  </svg>
                )}
              </button>

              <div className="shrink-0 sm:border-l sm:border-line sm:pl-3">
                <DropdownMenu
                  triggerLabel="Menu da conta"
                  triggerClassName="flex items-center gap-1.5 rounded-card py-1 pl-1 pr-1 sm:gap-2.5 sm:pl-2 text-left transition hover:bg-sunken"
                  trigger={
                    <>
                      <span className="hidden text-right sm:block">
                        <span className="block text-sm font-semibold text-ink">
                          {appUser?.fullName ?? 'Usuário'}
                        </span>
                        <span className="block text-xs text-ink-subtle">
                          {userRoleLabel(appUser?.role)}
                        </span>
                      </span>
                      <span className="grid h-10 w-10 place-items-center rounded-full bg-primary text-xs font-semibold text-on-primary">
                        {initials}
                      </span>
                      <svg viewBox="0 0 24 24" className="hidden h-4 w-4 text-ink-subtle sm:block" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                        <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </>
                  }
                  header={
                    <>
                      <p className="truncate text-sm font-semibold text-ink">
                        {appUser?.fullName ?? 'Usuário'}
                      </p>
                      <p className="truncate text-xs text-ink-subtle">{appUser?.email}</p>
                    </>
                  }
                  items={[
                    {
                      label: 'Configurações',
                      icon: <IconSettings className="h-4 w-4" />,
                      onSelect: () => navigate('/settings'),
                    },
                    {
                      label: 'Sair',
                      tone: 'danger',
                      icon: <IconLogout className="h-4 w-4" />,
                      onSelect: () => void logout(),
                    },
                  ]}
                />
              </div>
            </div>
          </header>

          <section className="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-6">{children}</section>
        </main>
      </div>
    </div>
  )
}
