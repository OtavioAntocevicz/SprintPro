import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorBlock, LoadingBlock } from '../components/AsyncState'
import { FavoriteTaskCard } from '../components/FavoriteTaskCard'
import { Layout } from '../components/Layout'
import { useFavoriteTasks } from '../hooks/useFavoriteTasks'
import { useBoards } from '../hooks/useBoards'
import { useOrgTaskStats } from '../hooks/useOrgTaskStats'
import { useAuthStore } from '../store/authStore'
import { taskPriorityLabel } from '../utils/taskPriorityLabel'
import type { Task } from '../types'
import { Avatar, PageHeader, SectionTitle } from '../components/ui'
import { cardClass } from '../components/uiStyles'
import { formatDueDate } from '../utils/taskDue'

function DueTaskRow({ task, tone }: { task: Task; tone: 'overdue' | 'upcoming' }) {
  return (
    <article className="flex items-start justify-between gap-3 border-b border-line py-3 last:border-0">
      <div className="flex min-w-0 items-start gap-2.5">
        <Avatar name={task.assigneeName} size="md" className="mt-0.5" />
        <div className="min-w-0">
        <p className="truncate font-medium text-ink">{task.title}</p>
        <p className="mt-0.5 text-xs text-ink-subtle">
          {task.assigneeName ?? 'Sem responsável'}
          {task.label ? ` · ${task.label}` : ''}
        </p>
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={`text-sm font-semibold ${
            tone === 'overdue' ? 'text-overdue' : 'text-upcoming'
          }`}
        >
          {formatDueDate(task.dueDate)}
        </p>
        {task.priority && (
          <p className="text-[11px] text-ink-subtle">{taskPriorityLabel(task.priority)}</p>
        )}
      </div>
    </article>
  )
}

/** Uma célula da faixa de números do topo do Dashboard. */
function StatCell({
  to,
  label,
  value,
  extra,
}: {
  to: string
  label: string
  value: number
  extra?: React.ReactNode
}) {
  return (
    <article className="relative px-6 py-5 transition-colors hover:bg-sunken/45">
      <p className="font-medium text-ink-muted">
        <Link
          to={to}
          className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus"
        >
          {label}
        </Link>
      </p>
      <p className="mt-1.5 text-[44px] font-medium leading-none tracking-[-0.04em] text-ink">{value}</p>
      {extra && <div className="relative z-10 mt-2.5">{extra}</div>}
    </article>
  )
}

export function DashboardPage() {
  const appUser = useAuthStore((state) => state.appUser)
  const stats = useOrgTaskStats(appUser?.organizationId)
  const { favorites, loading: favLoading, error: favError, refetch: refetchFav } = useFavoriteTasks(
    appUser?.organizationId,
  )
  const { boards, loading: boardsLoading } = useBoards(appUser?.organizationId)
  const [hiddenFavoriteIds, setHiddenFavoriteIds] = useState<Set<string>>(() => new Set())
  const [favoriteActionError, setFavoriteActionError] = useState('')

  const canFavorite = appUser?.role === 'owner' || Boolean(appUser?.canFavorite)
  const visibleFavorites = useMemo(
    () => favorites.filter((task) => !hiddenFavoriteIds.has(task.id)),
    [favorites, hiddenFavoriteIds],
  )

  const handleFavoriteRemoved = useCallback((taskId: string) => {
    setFavoriteActionError('')
    setHiddenFavoriteIds((prev) => new Set(prev).add(taskId))
  }, [])

  const handleFavoriteRemoveSuccess = useCallback(() => {
    void refetchFav()
  }, [refetchFav])

  const handleFavoriteRemoveError = useCallback((taskId: string, message: string) => {
    setHiddenFavoriteIds((prev) => {
      const next = new Set(prev)
      next.delete(taskId)
      return next
    })
    setFavoriteActionError(message)
  }, [])

  const featuredBoards = boards.filter((b) => b.featured)
  const quickBoards = featuredBoards.length > 0 ? featuredBoards : boards.slice(0, 3)

  return (
    <Layout searchPlaceholder="Buscar tarefas...">
      <PageHeader
        className="mb-0"
        title={`Olá, ${appUser?.fullName?.split(' ')[0] ?? 'Gestor'}`}
        subtitle="Resumo do workspace e prazos que pedem atenção."
      />

      {stats.error && (
        <div className="mt-4">
          <ErrorBlock message={stats.error} onRetry={() => void stats.refetch()} />
        </div>
      )}

      {stats.loading ? (
        <div className="mt-6">
          <LoadingBlock label="Carregando resumo..." />
        </div>
      ) : (
        <>
          <section className="mt-6 grid divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface md:grid-cols-3 md:divide-x md:divide-y-0">
            <StatCell to="/boards" label="Tarefas ativas" value={stats.totalActiveTasks} />
            <StatCell
              to="/boards?prazo=next-7-days"
              label="Próximos 7 dias"
              value={stats.upcomingDeadlines}
              extra={
                stats.overdueCount > 0 ? (
                  <Link
                    to="/boards?prazo=overdue"
                    className="text-sm font-semibold text-overdue hover:underline"
                  >
                    {stats.overdueCount} atrasada{stats.overdueCount === 1 ? '' : 's'}
                  </Link>
                ) : null
              }
            />
            <StatCell to="/boards" label="Em progresso" value={stats.inProgressCount} />
          </section>

          {!boardsLoading && quickBoards.length > 0 && (
            <section className="mt-7">
              <SectionTitle title="Quadros" />
              <div className="flex flex-wrap gap-2">
                {quickBoards.map((board) => (
                  <Link
                    key={board.id}
                    to={`/boards/${board.id}`}
                    className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-medium text-ink hover:border-ink"
                  >
                    {board.name}
                    {board.featured ? ' ★' : ''}
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="mt-7 grid gap-4 lg:grid-cols-2">
            <article className={cardClass}>
              <SectionTitle
                title="Atrasadas"
                subtitle="Prazos já vencidos"
                action={
                  <Link
                    to="/boards?prazo=overdue"
                    className="text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                  >
                    Ver todas
                  </Link>
                }
              />
              {stats.overdueTasks.length === 0 ? (
                <p className="py-6 text-sm text-ink-subtle">Nenhuma tarefa atrasada.</p>
              ) : (
                <div>
                  {stats.overdueTasks.slice(0, 6).map((task) => (
                    <DueTaskRow key={task.id} task={task} tone="overdue" />
                  ))}
                </div>
              )}
            </article>

            <article className={cardClass}>
              <SectionTitle
                title="Próximos prazos"
                subtitle="Nos próximos 7 dias"
                action={
                  <Link
                    to="/boards?prazo=next-7-days"
                    className="text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink"
                  >
                    Ver todas
                  </Link>
                }
              />
              {stats.upcomingTasks.length === 0 ? (
                <p className="py-6 text-sm text-ink-subtle">Nenhum prazo nos próximos 7 dias.</p>
              ) : (
                <div>
                  {stats.upcomingTasks.slice(0, 6).map((task) => (
                    <DueTaskRow key={task.id} task={task} tone="upcoming" />
                  ))}
                </div>
              )}
            </article>
          </section>
        </>
      )}

      <section className="mt-7">
        <SectionTitle title="Favoritos" subtitle="Tarefas marcadas com estrela para acesso rápido." />

        {favError && <ErrorBlock message={favError} onRetry={() => void refetchFav()} className="mb-4" />}
        {favoriteActionError && (
          <ErrorBlock message={favoriteActionError} onRetry={() => setFavoriteActionError('')} className="mb-4" />
        )}
        {favLoading ? (
          <LoadingBlock label="Carregando favoritos..." />
        ) : visibleFavorites.length === 0 ? (
          <div className="grid place-items-center rounded-panel border-2 border-dashed border-line bg-surface p-10 text-center text-ink-subtle">
            <p>Nenhuma tarefa favorita ainda.</p>
            <p className="mt-2 text-sm">
              Em <strong>Quadros</strong>, clique na estrela do card para destacar e ela aparecer aqui.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleFavorites.map((task) => (
              <FavoriteTaskCard
                key={task.id}
                task={task}
                canFavorite={canFavorite}
                onRemoved={() => handleFavoriteRemoved(task.id)}
                onSuccess={handleFavoriteRemoveSuccess}
                onError={(message) => handleFavoriteRemoveError(task.id, message)}
              />
            ))}
          </div>
        )}
      </section>
    </Layout>
  )
}
