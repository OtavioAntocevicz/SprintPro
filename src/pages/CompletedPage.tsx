import { useCallback, useEffect, useMemo, useState } from 'react'
import { Layout } from '../components/Layout'
import { TaskNotesModal } from '../components/TaskNotesModal'
import { useMembersCount } from '../hooks/useMembersCount'
import { deleteTask, fetchCategories, fetchCompletedTasks } from '../services/apiData'
import { useAuthStore } from '../store/authStore'
import { useHeaderSearchStore } from '../store/headerSearchStore'
import { pollIntervalForMemberCount } from '../utils/pollInterval'
import { taskPriorityLabel } from '../utils/taskPriorityLabel'
import type { Task, TaskCategory } from '../types'

type CompletedSort = 'completed-desc' | 'completed-asc' | 'title-asc' | 'title-desc'
type NotesFilter = 'all' | 'with-notes' | 'without-notes'

type CompletedFilters = {
  query: string
  label: string
  notes: NotesFilter
  sort: CompletedSort
}

const defaultFilters: CompletedFilters = {
  query: '',
  label: '',
  notes: 'all',
  sort: 'completed-desc',
}

const selectClass =
  'min-w-[7rem] rounded-control border border-line-strong bg-surface py-1.5 pl-2 pr-7 text-sm font-medium text-ink outline-none focus:border-focus focus:ring-2 focus:ring-focus/20'

function formatCompletedAt(iso?: string) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('pt-BR')
}

function completedTime(task: Task) {
  if (!task.completedAt) return 0
  const t = new Date(task.completedAt).getTime()
  return Number.isFinite(t) ? t : 0
}

export function CompletedPage() {
  const appUser = useAuthStore((s) => s.appUser)
  const isOwner = appUser?.role === 'owner'
  const memberCount = useMembersCount(appUser?.organizationId)
  const pollMs = pollIntervalForMemberCount(memberCount)
  const headerQuery = useHeaderSearchStore((s) => s.query)
  const setHeaderQuery = useHeaderSearchStore((s) => s.setQuery)
  const [tasks, setTasks] = useState<Task[]>([])
  const [categories, setCategories] = useState<TaskCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [notesTask, setNotesTask] = useState<Task | null>(null)
  const [filters, setFilters] = useState<CompletedFilters>(defaultFilters)

  useEffect(() => {
    setFilters((prev) => (prev.query === headerQuery ? prev : { ...prev, query: headerQuery }))
  }, [headerQuery])

  const load = useCallback(async () => {
    if (!appUser?.organizationId) return
    try {
      const [data, cats] = await Promise.all([fetchCompletedTasks(), fetchCategories()])
      setTasks(data)
      setCategories(cats)
    } catch (e) {
      console.error(e)
      setFeedback(e instanceof Error ? e.message : 'Não foi possível carregar o histórico.')
    } finally {
      setLoading(false)
    }
  }, [appUser?.organizationId])

  useEffect(() => {
    void load()
    const id = window.setInterval(() => void load(), pollMs)
    return () => window.clearInterval(id)
  }, [load, pollMs])

  const labelOptions = useMemo(() => {
    const names = new Set<string>()
    for (const category of categories) {
      if (category.name.trim()) names.add(category.name.trim())
    }
    for (const task of tasks) {
      const label = task.label?.trim()
      if (label) names.add(label)
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [categories, tasks])

  const filtered = useMemo(() => {
    const q = filters.query.trim().toLowerCase()
    let result = tasks.filter((task) => {
      if (q) {
        const inTitle = task.title.toLowerCase().includes(q)
        const inDescription = task.description?.toLowerCase().includes(q)
        const inLabel = task.label?.toLowerCase().includes(q)
        const inAssignee = task.assigneeName?.toLowerCase().includes(q)
        if (!inTitle && !inDescription && !inLabel && !inAssignee) return false
      }
      if (filters.label && (task.label ?? '') !== filters.label) return false
      const notesCount = task.notesCount ?? 0
      if (filters.notes === 'with-notes' && notesCount <= 0) return false
      if (filters.notes === 'without-notes' && notesCount > 0) return false
      return true
    })

    result = [...result]
    switch (filters.sort) {
      case 'completed-asc':
        result.sort((a, b) => completedTime(a) - completedTime(b))
        break
      case 'title-asc':
        result.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
        break
      case 'title-desc':
        result.sort((a, b) => b.title.localeCompare(a.title, 'pt-BR'))
        break
      case 'completed-desc':
      default:
        result.sort((a, b) => completedTime(b) - completedTime(a))
        break
    }
    return result
  }, [tasks, filters])

  const filtersActive =
    filters.query.trim() !== '' ||
    filters.label !== '' ||
    filters.notes !== 'all' ||
    filters.sort !== 'completed-desc'

  function patchFilters(partial: Partial<CompletedFilters>) {
    setFilters((prev) => {
      const next = { ...prev, ...partial }
      if (partial.query !== undefined && partial.query !== headerQuery) {
        setHeaderQuery(partial.query)
      }
      return next
    })
  }

  async function onDelete(task: Task) {
    if (!isOwner) return
    const ok = window.confirm(`Excluir permanentemente a tarefa "${task.title}"?`)
    if (!ok) return
    setDeletingId(task.id)
    setFeedback('')
    try {
      await deleteTask(task.id)
      setTasks((prev) => prev.filter((t) => t.id !== task.id))
      if (notesTask?.id === task.id) setNotesTask(null)
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : 'Não foi possível excluir a tarefa.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <Layout searchPlaceholder="Buscar em concluídos...">
      <section className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Concluídos</h1>
        <p className="mt-2 text-ink-subtle">
          Histórico de tarefas finalizadas. No quadro, concluídas ficam visíveis por 24 horas.
        </p>
      </section>

      <section className="mb-5">
        <div className="flex flex-wrap items-center gap-2 rounded-panel border border-line/80 bg-surface/80 px-3 py-2 shadow-sm backdrop-blur">
          <span className="px-2 text-xs font-semibold text-ink-subtle">Filtros</span>
          <div className="h-5 w-px bg-sunken" />

          <label className="flex min-w-[12rem] flex-1 items-center gap-1.5 rounded-control px-2">
            <span className="text-xs text-ink-subtle">Título/texto</span>
            <input
              type="search"
              value={filters.query}
              onChange={(e) => patchFilters({ query: e.target.value })}
              placeholder="Buscar..."
              className="w-full min-w-[8rem] rounded-control border border-line-strong bg-surface px-2 py-1.5 text-sm text-ink outline-none focus:border-focus focus:ring-2 focus:ring-focus/20"
            />
          </label>

          <label className="flex items-center gap-1.5 rounded-control px-2">
            <span className="text-xs text-ink-subtle">Categoria</span>
            <select
              value={filters.label}
              onChange={(e) => patchFilters({ label: e.target.value })}
              className={selectClass}
            >
              <option value="">Todas</option>
              {labelOptions.map((label) => (
                <option key={label} value={label}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1.5 rounded-control px-2">
            <span className="text-xs text-ink-subtle">Anotações</span>
            <select
              value={filters.notes}
              onChange={(e) => patchFilters({ notes: e.target.value as NotesFilter })}
              className={selectClass}
            >
              <option value="all">Todas</option>
              <option value="with-notes">Com anotações</option>
              <option value="without-notes">Sem anotações</option>
            </select>
          </label>

          <label className="flex items-center gap-1.5 rounded-control px-2">
            <span className="text-xs text-ink-subtle">Ordenar</span>
            <select
              value={filters.sort}
              onChange={(e) => patchFilters({ sort: e.target.value as CompletedSort })}
              className={selectClass}
            >
              <option value="completed-desc">Concluídas (mais recentes)</option>
              <option value="completed-asc">Concluídas (mais antigas)</option>
              <option value="title-asc">Alfabética (A–Z)</option>
              <option value="title-desc">Alfabética (Z–A)</option>
            </select>
          </label>

          <div className="ml-auto flex items-center gap-3">
            {filtersActive && (
              <button
                type="button"
                onClick={() => {
                  setFilters(defaultFilters)
                  setHeaderQuery('')
                }}
                className="text-xs font-medium text-ink hover:underline"
              >
                Limpar
              </button>
            )}
            <p className="text-xs text-ink-subtle">
              {filtered.length === tasks.length
                ? `${tasks.length} concluída${tasks.length === 1 ? '' : 's'}`
                : `${filtered.length} de ${tasks.length}`}
            </p>
          </div>
        </div>
      </section>

      {feedback && (
        <p className="mb-4 rounded-control border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {feedback}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-ink-subtle">Carregando histórico...</p>
      ) : filtered.length === 0 ? (
        <div className="grid place-items-center rounded-panel border-2 border-dashed border-line bg-surface p-10 text-center text-ink-subtle">
          <p>
            {tasks.length === 0
              ? 'Nenhuma tarefa concluída ainda.'
              : 'Nenhuma tarefa encontrada com esses filtros.'}
          </p>
          {tasks.length === 0 && (
            <p className="mt-2 text-sm">
              Quando uma tarefa for movida para Concluído, ela aparece aqui no histórico.
            </p>
          )}
        </div>
      ) : (
        <section className="overflow-hidden rounded-panel border border-line bg-surface">
          <div className="hidden grid-cols-12 gap-3 border-b border-line px-5 py-3 text-xs font-semibold text-ink-subtle md:grid">
            <p className="col-span-4">Tarefa</p>
            <p className="col-span-2">Categoria</p>
            <p className="col-span-2">Responsável</p>
            <p className="col-span-2">Concluída em</p>
            <p className="col-span-2 text-right">Ações</p>
          </div>
          <ul>
            {filtered.map((task) => {
              const hasNotes = (task.notesCount ?? 0) > 0
              return (
                <li
                  key={task.id}
                  className="grid gap-2 border-b border-line px-5 py-4 last:border-0 md:grid-cols-12 md:items-center md:gap-3"
                >
                  <div className="md:col-span-4">
                    <button
                      type="button"
                      onClick={() => setNotesTask(task)}
                      className="text-left"
                      title="Ver anotações"
                    >
                      <p className="font-medium text-ink hover:text-ink">
                        {task.title}
                      </p>
                    </button>
                    {task.priority && (
                      <p className="mt-0.5 text-xs text-ink-subtle">
                        {taskPriorityLabel(task.priority)}
                      </p>
                    )}
                  </div>
                  <p className="text-sm text-ink-muted md:col-span-2">
                    {task.label || '—'}
                  </p>
                  <p className="text-sm text-ink-muted md:col-span-2">
                    {task.assigneeName || '—'}
                  </p>
                  <p className="text-sm text-ink-subtle md:col-span-2">
                    {formatCompletedAt(task.completedAt)}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 md:col-span-2 md:justify-end">
                    <button
                      type="button"
                      onClick={() => setNotesTask(task)}
                      title={hasNotes ? 'Ver anotações' : 'Adicionar anotações'}
                      className={`rounded-control border px-3 py-1.5 text-xs font-medium ${
                        hasNotes
                          ? 'border-line-strong bg-sunken text-ink'
                          : 'border-line text-ink-muted hover:bg-canvas'
                      }`}
                    >
                      Anotações
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        disabled={deletingId === task.id}
                        onClick={() => void onDelete(task)}
                        className="rounded-control bg-red-50 px-3 py-1.5 text-xs font-medium text-red-600 disabled:opacity-60 dark:bg-red-950 dark:text-red-400"
                      >
                        {deletingId === task.id ? 'Excluindo...' : 'Excluir'}
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <TaskNotesModal
        task={notesTask}
        open={notesTask !== null}
        onClose={() => setNotesTask(null)}
        onNotesCountChange={(taskId, notesCount) => {
          setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, notesCount } : t)))
          setNotesTask((prev) => (prev?.id === taskId ? { ...prev, notesCount } : prev))
        }}
      />
    </Layout>
  )
}
