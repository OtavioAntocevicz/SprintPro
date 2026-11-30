import { Link } from 'react-router-dom'
import { BrandLogo } from './BrandLogo'
import { logout } from '../services/auth'
import { useAuthStore } from '../store/authStore'

type Props = {
  appMode?: boolean
}

export function AppHeader({ appMode = false }: Props) {
  const appUser = useAuthStore((state) => state.appUser)

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-3">
        <Link
          to={appMode ? '/dashboard' : '/'}
          className="inline-flex items-center gap-2.5"
        >
          <BrandLogo size="md" />
        </Link>

        <nav className="hidden items-center gap-8 text-sm font-medium text-ink-muted md:flex">
          <a href="/#recursos" className="hover:text-ink">
            Recursos
          </a>
          <a href="/#como-funciona" className="hover:text-ink">
            Como funciona
          </a>
          <a href="/#planos" className="hover:text-ink">
            Planos
          </a>
          <a href="/#faq" className="hover:text-ink">
            FAQ
          </a>
        </nav>

        <div className="flex items-center gap-3">
          {!appMode && (
            <>
              <Link
                to="/login?mode=login"
                className="rounded-md px-3 py-1.5 text-sm font-semibold text-ink hover:bg-sunken"
              >
                Entrar
              </Link>
              <Link
                to="/login?mode=signup"
                className="rounded-control bg-primary px-4 py-1.5 text-sm font-semibold !text-on-primary hover:bg-primary-hover"
              >
                Criar conta
              </Link>
            </>
          )}
          {appMode && appUser && (
            <button
              type="button"
              onClick={() => logout()}
              className="rounded-control bg-primary px-4 py-1.5 text-sm font-semibold text-on-primary"
            >
              Sair
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
