import {
  DndContext,
  DragOverlay,
  type DragEndEvent,
  type DragStartEvent,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { updateTask, updateTaskFavorite, updateTaskStatus } from '../services/apiData'
import { PaperclipIcon } from './TaskAttachments'
import { TaskEditModal } from './TaskEditModal'
import { TaskNotesModal } from './TaskNotesModal'
import { useAuthStore } from '../store/authStore'
import type { AppUser, Board, Task, TaskCategory, TaskStatus } from '../types'
import type { TaskLocalPatch } from '../hooks/useTasks'
import { taskPriorityLabel } from '../utils/taskPriorityLabel'
import { taskPhase } from '../utils/taskStatus'
import { dueTone, relativeDueLabel, type DueTone } from '../utils/taskDue'
import { Avatar } from './ui'

const COL = {
  todo: 'col-todo',
  doing: 'col-doing',
  done: 'col-done',
} as const

const ORDER: { key: keyof typeof COL; title: string; status: TaskStatus }[] = [
  { key: 'todo', title: 'A fazer', status: 'todo' },
  { key: 'doing', title: 'Em progresso', status: 'doing' },
  { key: 'done', title: 'Concluído', status: 'done' },
]

type Props = {
  tasks: { todo: Task[]; doing: Task[]; done: Task[] }
  allTasks: Task[]
  members: AppUser[]
  categories: TaskCategory[]
  boards?: Board[]
  onLocalPatch: (taskId: string, patch: TaskLocalPatch) => void
  onLocalRemove: (taskId: string) => void
  onRefetch: () => void
}

const iconBtn =
  'grid h-7 w-7 place-items-center rounded-md text-ink-subtle transition hover:bg-sunken hover:text-ink'

function stop(e: React.SyntheticEvent) {
  e.stopPropagation()
}

const PRIORITY_LEVEL = { low: 1, medium: 2, high: 3 } as const

const PRIORITY_COLOR = {
  low: 'text-prio-low',
  medium: 'text-prio-medium',
  high: 'text-prio-high',
} as const

/** Prioridade como "barras de sinal": verde (baixa), amarelo (média), vermelho (alta). */
function PriorityBars({ priority }: { priority: 'low' | 'medium' | 'high' }) {
  const level = PRIORITY_LEVEL[priority]
  const label = `Prioridade ${taskPriorityLabel(priority).toLowerCase()}`
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`inline-flex shrink-0 ${PRIORITY_COLOR[priority]}`}
    >
      <svg viewBox="0 0 14 12" className="h-3 w-3.5" fill="currentColor" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <rect
            key={i}
            x={i * 5}
            y={8 - i * 4}
            width="3.5"
            height={4 + i * 4}
            rx="1"
            opacity={i < level ? 1 : 0.22}
          />
        ))}
      </svg>
    </span>
  )
}

const DUE_TEXT: Record<DueTone, string> = {
  none: 'text-ink-subtle',
  later: 'text-ink-subtle',
  soon: 'text-ink-muted',
  today: 'font-semibold text-ink',
  overdue: 'font-semibold text-overdue',
}

function TaskCard({
  task,
  onToggleFavorite,
  canFavorite,
  onOpenNotes,
  onOpenEdit,
}: {
  task: Task
  onToggleFavorite: (task: Task) => void
  canFavorite: boolean
  onOpenNotes: (task: Task) => void
  onOpenEdit: (task: Task) => void
}) {
  const notesCount = task.notesCount ?? 0
  const hasNotes = notesCount > 0
  const attachmentsCount = task.attachmentsCount ?? 0
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
  })
  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined
  const tone = dueTone(task)
  const isDone = task.status === 'done'

  return (
    <article
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`group relative shrink-0 cursor-grab touch-manipulation rounded-card border border-line bg-raised p-3 transition active:cursor-grabbing ${
        isDragging
          ? 'opacity-40 ring-2 ring-focus'
          : 'hover:border-line-strong'
      }`}
    >
      <div className="mb-1.5 flex h-6 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {task.priority && !isDone && <PriorityBars priority={task.priority} />}
          {task.label && (
            <span className="truncate text-[11px] font-semibold text-ink-subtle">
              {task.label}
            </span>
          )}
        </div>
        <div className="-mr-1 -mt-1 flex shrink-0 items-center">
          <button
            type="button"
            onMouseDown={stop}
            onPointerDown={stop}
            onClick={() => onOpenEdit(task)}
            title="Editar tarefa"
            aria-label={`Editar tarefa ${task.title}`}
            className={`${iconBtn} opacity-0 focus-visible:opacity-100 group-hover:opacity-100`}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          </button>
          {canFavorite && (
            <button
              type="button"
              onMouseDown={stop}
              onPointerDown={stop}
              onClick={() => onToggleFavorite(task)}
              title={task.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
              aria-label={task.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
              aria-pressed={Boolean(task.favorite)}
              className={`grid h-7 w-7 place-items-center rounded-md text-base leading-none transition hover:bg-sunken ${
                task.favorite
                  ? 'text-amber-500'
                  : 'text-ink-subtle opacity-0 hover:text-amber-500 focus-visible:opacity-100 group-hover:opacity-100'
              }`}
            >
              ★
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        onMouseDown={stop}
        onPointerDown={stop}
        onClick={() => onOpenNotes(task)}
        className="w-full text-left"
        title={hasNotes ? 'Ver anotações' : 'Adicionar anotações'}
      >
        <h3
          className={`font-medium leading-snug ${
            isDone ? 'text-ink-subtle' : 'text-ink'
          }`}
        >
          {task.title}
        </h3>
        {task.description && (
          <p className="mt-1 line-clamp-2 text-sm text-ink-subtle">{task.description}</p>
        )}
      </button>
      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <div className="flex min-w-0 items-center gap-1.5 text-ink-muted">
          {task.assigneeName ? (
            <>
              <Avatar name={task.assigneeName} size="xs" />
              <span className="truncate">{task.assigneeName.split(' ')[0]}</span>
            </>
          ) : (
            <span className="text-ink-subtle">Sem responsável</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {attachmentsCount > 0 && (
            <button
              type="button"
              onMouseDown={stop}
              onPointerDown={stop}
              onClick={() => onOpenEdit(task)}
              title={`${attachmentsCount} anexo(s)`}
              aria-label={`Ver ${attachmentsCount} anexos`}
              className="flex items-center gap-1 rounded-md px-1 py-0.5 text-ink hover:bg-sunken"
            >
              <PaperclipIcon className="h-3.5 w-3.5" />
              <span className="font-medium">{attachmentsCount}</span>
            </button>
          )}
          <button
            type="button"
            onMouseDown={stop}
            onPointerDown={stop}
            onClick={() => onOpenNotes(task)}
            title={hasNotes ? `${notesCount} anotação(ões)` : 'Adicionar anotação'}
            aria-label={hasNotes ? `Ver ${notesCount} anotações` : 'Adicionar anotação'}
            className={`flex items-center gap-1 rounded-md px-1 py-0.5 hover:bg-sunken ${
              hasNotes ? 'text-ink' : 'text-ink-subtle'
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            {hasNotes && <span className="font-medium">{notesCount}</span>}
          </button>
          {task.dueDate && (
            <span
              title={`Prazo: ${new Date(`${task.dueDate.slice(0, 10)}T00:00:00`).toLocaleDateString('pt-BR')}`}
              className={`flex items-center gap-1 px-1 ${DUE_TEXT[tone]}`}
            >
              {tone === 'overdue' && (
                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              )}
              {relativeDueLabel(task)}
            </span>
          )}
        </div>
      </div>
    </article>
  )
}

function taskCardStatic(task: Task) {
  return (
    <article className="rotate-1 cursor-grabbing rounded-card border border-line-strong bg-surface p-3 shadow-xl ring-2 ring-focus">
      <h3 className="font-medium text-ink">{task.title}</h3>
      {task.description && (
        <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{task.description}</p>
      )}
    </article>
  )
}

/** Status por forma, não por cor: ○ a fazer, ◑ em progresso, ● concluído. */
function StatusGlyph({ status }: { status: TaskStatus }) {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 shrink-0 text-ink" aria-hidden="true">
      {status === 'done' ? (
        <>
          <circle cx="8" cy="8" r="7" fill="currentColor" />
          <path
            d="m5 8.2 2 2 4-4.4"
            fill="none"
            className="stroke-sunken"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.6" />
          {status === 'doing' && <path d="M8 2a6 6 0 0 1 0 12Z" fill="currentColor" />}
        </>
      )}
    </svg>
  )
}

function Column({
  colId,
  title,
  status,
  list,
  dragging,
  onToggleFavorite,
  canFavorite,
  onOpenNotes,
  onOpenEdit,
}: {
  colId: string
  title: string
  status: TaskStatus
  list: Task[]
  dragging: boolean
  onToggleFavorite: (task: Task) => void
  canFavorite: boolean
  onOpenNotes: (task: Task) => void
  onOpenEdit: (task: Task) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: colId, data: { type: 'column', status } })

  return (
    <section
      ref={setNodeRef}
      aria-label={`Coluna ${title}`}
      className={`flex min-h-[min(50vh,480px)] flex-col rounded-panel border-2 p-3 transition-colors ${
        isOver
          ? 'border-dashed border-ink bg-sunken/80'
          : dragging
            ? 'border-dashed border-line bg-sunken'
            : 'border-transparent bg-sunken'
      }`}
    >
      <div className="mb-3 flex-shrink-0 px-1">
        <div className="flex items-center gap-2">
          <StatusGlyph status={status} />
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          <span className="ml-auto text-xs font-semibold text-ink-subtle">{list.length}</span>
        </div>
        {status === 'done' && (
          <p className="mt-1 text-xs text-ink-subtle">Visíveis por 24h; histórico em Concluídos</p>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 pb-1">
        {list.length === 0 ? (
          <div className="grid flex-1 place-items-center rounded-card border border-dashed border-line px-4 py-8 text-center text-sm text-ink-subtle">
            {status === 'done' ? 'Arraste aqui o que foi concluído' : 'Nenhuma tarefa. Arraste uma para cá.'}
          </div>
        ) : (
          list.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onToggleFavorite={onToggleFavorite}
              canFavorite={canFavorite}
              onOpenNotes={onOpenNotes}
              onOpenEdit={onOpenEdit}
            />
          ))
        )}
      </div>
    </section>
  )
}

export function KanbanSection({
  tasks,
  allTasks,
  members,
  categories,
  boards = [],
  onLocalPatch,
  onLocalRemove,
  onRefetch,
}: Props) {
  const [active, setActive] = useState<Task | null>(null)
  const [notesTask, setNotesTask] = useState<Task | null>(null)
  const [editTask, setEditTask] = useState<Task | null>(null)
  const [feedback, setFeedback] = useState('')
  const [moved, setMoved] = useState<{ task: Task; fromBoardId: string; toBoardId: string } | null>(null)
  const [undoing, setUndoing] = useState(false)

  useEffect(() => {
    if (!moved || undoing) return
    const timer = window.setTimeout(() => setMoved(null), 10000)
    return () => window.clearTimeout(timer)
  }, [moved, undoing])

  function onTaskSaved(previous: Task, updated: Task) {
    if (updated.boardId && updated.boardId !== previous.boardId) {
      onLocalRemove(updated.id)
      setMoved({ task: updated, fromBoardId: previous.boardId, toBoardId: updated.boardId })
      return
    }
    onLocalPatch(updated.id, {
      title: updated.title,
      description: updated.description,
      label: updated.label,
      priority: updated.priority,
      dueDate: updated.dueDate,
      assigneeName: updated.assigneeName,
      assignedTo: updated.assignedTo,
    })
  }

  async function undoMove() {
    if (!moved) return
    setUndoing(true)
    setFeedback('')
    try {
      await updateTask(moved.task.id, { boardId: moved.fromBoardId })
      setMoved(null)
      onRefetch()
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Não foi possível desfazer a mudança de quadro.')
    } finally {
      setUndoing(false)
    }
  }

  const movedToName = moved ? boards.find((b) => b.id === moved.toBoardId)?.name ?? 'outro quadro' : ''
  const appUser = useAuthStore((s) => s.appUser)
  const canFavorite = appUser?.role === 'owner' || appUser?.canFavorite === true
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  function onDragStart(e: DragStartEvent) {
    const id = String(e.active.id)
    setActive(allTasks.find((t) => t.id === id) ?? null)
  }

  function onDragEnd(e: DragEndEvent) {
    setFeedback('')
    setActive(null)
    const { active, over } = e
    if (!over) return
    const taskId = String(active.id)
    const t = allTasks.find((x) => x.id === taskId)
    if (!t) return

    let newStatus: TaskStatus | null = null
    const o = over.id
    if (o === COL.todo) newStatus = 'todo'
    else if (o === COL.doing) newStatus = 'doing'
    else if (o === COL.done) newStatus = 'done'
    const data = over.data.current as { type?: string; status?: TaskStatus } | undefined
    if (!newStatus && data?.type === 'column' && data.status) {
      newStatus = data.status
    }

    if (!newStatus) return
    if (taskPhase(t.status) === newStatus) return

    const previousCompletedAt = t.completedAt
    const previousFavorite = t.favorite
    onLocalPatch(taskId, {
      status: newStatus,
      completedAt: newStatus === 'done' ? new Date().toISOString() : undefined,
      ...(newStatus === 'done' ? { favorite: false } : {}),
    })
    void (async () => {
      try {
        await updateTaskStatus(taskId, newStatus)
      } catch (err) {
        onLocalPatch(taskId, {
          status: t.status,
          completedAt: previousCompletedAt,
          favorite: previousFavorite,
        })
        setFeedback(err instanceof Error ? err.message : 'Não foi possível alterar a coluna. Tente de novo.')
      }
    })()
  }

  function onToggleFavorite(task: Task) {
    if (!canFavorite) return
    const next = !task.favorite
    onLocalPatch(task.id, { favorite: next })
    void (async () => {
      try {
        await updateTaskFavorite(task.id, next)
      } catch (err) {
        onLocalPatch(task.id, { favorite: task.favorite ?? false })
        setFeedback(err instanceof Error ? err.message : 'Não foi possível atualizar favorito.')
      }
    })()
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      {feedback && (
        <p className="mb-3 rounded-control border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {feedback}
        </p>
      )}
      {moved && (
        <div
          role="status"
          className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control border border-line-strong bg-sunken px-3 py-2 text-sm text-ink"
        >
          <span className="min-w-0 flex-1">
            <strong className="font-semibold">{moved.task.title}</strong> foi movida para{' '}
            <strong className="font-semibold">{movedToName}</strong>.
          </span>
          <Link
            to={`/boards/${moved.toBoardId}`}
            onClick={() => setMoved(null)}
            className="font-medium text-ink underline-offset-2 hover:underline"
          >
            Abrir quadro
          </Link>
          <button
            type="button"
            onClick={() => void undoMove()}
            disabled={undoing}
            className="font-medium text-ink underline-offset-2 hover:underline disabled:opacity-60"
          >
            {undoing ? 'Desfazendo...' : 'Desfazer'}
          </button>
          <button
            type="button"
            onClick={() => setMoved(null)}
            aria-label="Fechar aviso"
            className="grid h-6 w-6 place-items-center rounded text-ink hover:bg-sunken"
          >
            ×
          </button>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        {ORDER.map((col) => (
          <Column
            key={col.key}
            colId={COL[col.key]}
            dragging={active !== null}
            title={col.title}
            status={col.status}
            list={tasks[col.key]}
            onToggleFavorite={onToggleFavorite}
            canFavorite={canFavorite}
            onOpenNotes={setNotesTask}
            onOpenEdit={setEditTask}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>{active ? taskCardStatic(active) : null}</DragOverlay>
      <TaskNotesModal
        task={notesTask}
        open={notesTask !== null}
        onClose={() => setNotesTask(null)}
        onNotesCountChange={(taskId, notesCount) => onLocalPatch(taskId, { notesCount })}
      />
      <TaskEditModal
        task={editTask}
        open={editTask !== null}
        members={members}
        categories={categories}
        boards={boards}
        onClose={() => setEditTask(null)}
        canDelete={appUser?.role === 'owner'}
        onDeleted={onLocalRemove}
        onAttachmentsCountChange={(taskId, attachmentsCount) => onLocalPatch(taskId, { attachmentsCount })}
        onSaved={(updated) => {
          if (editTask) onTaskSaved(editTask, updated)
        }}
      />
    </DndContext>
  )
}
