import { apiFetchJson, apiFetchRaw } from '../lib/apiClient'
import type {
  AgentConnection,
  AppUser,
  Board,
  Invite,
  Task,
  TaskAttachment,
  TaskCategory,
  TaskNote,
  TaskStatus,
  UserRole,
} from '../types'

export async function fetchBoards() {
  return apiFetchJson<Board[]>('GET', '/api/boards')
}

export async function createBoard(name: string, organizationId: string) {
  void organizationId
  return apiFetchJson<Board>('POST', '/api/boards', { name })
}

export async function updateBoardFeatured(boardId: string, featured: boolean) {
  return apiFetchJson<Board>('PATCH', `/api/boards/${boardId}/featured`, { featured })
}

export async function updateBoard(boardId: string, name: string) {
  return apiFetchJson<Board>('PATCH', `/api/boards/${boardId}`, { name })
}

export async function deleteBoard(boardId: string) {
  return apiFetchJson<void>('DELETE', `/api/boards/${boardId}`)
}

export async function fetchBoardTasks(organizationId: string, boardId: string) {
  void organizationId
  return apiFetchJson<Task[]>('GET', `/api/boards/${boardId}/tasks`)
}

export async function fetchOrganizationTasks() {
  return apiFetchJson<Task[]>('GET', '/api/organization/tasks')
}

export async function fetchCompletedTasks() {
  return apiFetchJson<Task[]>('GET', '/api/organization/completed-tasks')
}

export async function createTask(params: {
  title: string
  description: string
  label?: string
  priority?: 'low' | 'medium' | 'high'
  dueDate?: string
  assigneeName?: string
  boardId: string
  organizationId: string
  assignedTo: string
}) {
  void params.organizationId
  return apiFetchJson<Task>('POST', '/api/tasks', {
    title: params.title,
    description: params.description,
    label: params.label,
    priority: params.priority,
    dueDate: params.dueDate,
    assigneeName: params.assigneeName,
    assignedTo: params.assignedTo,
    boardId: params.boardId,
  })
}

export async function updateTaskStatus(taskId: string, status: TaskStatus) {
  return apiFetchJson<Task>('PATCH', `/api/tasks/${taskId}`, { status })
}

export async function updateTaskFavorite(taskId: string, favorite: boolean) {
  return apiFetchJson<Task>('PATCH', `/api/tasks/${taskId}`, { favorite })
}

export async function updateTask(
  taskId: string,
  patch: {
    title?: string
    description?: string
    label?: string
    priority?: 'low' | 'medium' | 'high' | null
    dueDate?: string | null
    assignedTo?: string
    assigneeName?: string
    boardId?: string
  },
) {
  return apiFetchJson<Task>('PATCH', `/api/tasks/${taskId}`, patch)
}

export async function fetchTaskNotes(taskId: string) {
  return apiFetchJson<TaskNote[]>('GET', `/api/tasks/${taskId}/notes`)
}

export async function addTaskNote(taskId: string, content: string) {
  return apiFetchJson<TaskNote>('POST', `/api/tasks/${taskId}/notes`, { content })
}

export async function deleteTaskNote(taskId: string, noteId: string) {
  return apiFetchJson<void>('DELETE', `/api/tasks/${taskId}/notes/${noteId}`)
}

export async function deleteTask(taskId: string) {
  return apiFetchJson<void>('DELETE', `/api/tasks/${taskId}`)
}

export async function fetchMembers() {
  return apiFetchJson<AppUser[]>('GET', '/api/organization/members')
}

export async function fetchCategories() {
  return apiFetchJson<TaskCategory[]>('GET', '/api/organization/categories')
}

export async function createCategory(name: string) {
  return apiFetchJson<TaskCategory>('POST', '/api/organization/categories', { name })
}

export async function updateCategory(categoryId: string, name: string) {
  return apiFetchJson<TaskCategory>('PATCH', `/api/organization/categories/${categoryId}`, { name })
}

export async function deleteCategory(categoryId: string) {
  return apiFetchJson<void>('DELETE', `/api/organization/categories/${categoryId}`)
}

export async function fetchInvites() {
  return apiFetchJson<Invite[]>('GET', '/api/organization/invites')
}

export async function createInvite(params: { email: string; organizationId: string; role: UserRole }) {
  void params.organizationId
  return apiFetchJson<Invite>('POST', '/api/invites', { email: params.email, role: params.role })
}

export async function revokeInvite(inviteId: string) {
  return apiFetchJson<void>('DELETE', `/api/invites/${inviteId}`)
}

export async function updateMemberFavoritePermission(memberId: string, canFavorite: boolean) {
  return apiFetchJson<AppUser>('PATCH', `/api/organization/members/${memberId}/favorite-permission`, {
    canFavorite,
  })
}

export async function deleteMember(memberId: string) {
  return apiFetchJson<void>('DELETE', `/api/organization/members/${memberId}`)
}

export async function updateProfile(fullName: string) {
  return apiFetchJson<AppUser>('PATCH', '/api/settings/profile', { fullName })
}

export async function updateOrganization(name: string) {
  return apiFetchJson<{ id: string; name: string }>('PATCH', '/api/settings/organization', { name })
}

export async function changePassword(currentPassword: string, newPassword: string) {
  return apiFetchJson<{ ok: true }>('POST', '/api/settings/change-password', {
    currentPassword,
    newPassword,
  })
}

export type AgentMcpCreateResponse = {
  token: string
  expiresInDays: number
  connection: AgentConnection
  apiUrlHint?: string
  mcpEnv: {
    SPRINTPRO_TOKEN: string
    SPRINTPRO_API_URL: string
  }
}

export type AgentConnectionsListResponse = {
  connections: AgentConnection[]
  counts: { total: number; active: number }
}

export async function fetchAgentConnections() {
  return apiFetchJson<AgentConnectionsListResponse>('GET', '/api/settings/agent-connections')
}

export async function createAgentConnection(label: string) {
  return apiFetchJson<AgentMcpCreateResponse>('POST', '/api/settings/agent-connections', { label })
}

export async function setAgentConnectionActive(connectionId: string, active: boolean) {
  return apiFetchJson<{ connection: AgentConnection }>('PATCH', `/api/settings/agent-connections/${connectionId}`, {
    active,
  })
}

export async function deleteAgentConnection(connectionId: string) {
  return apiFetchJson<void>('DELETE', `/api/settings/agent-connections/${connectionId}`)
}

export async function regenerateAgentConnectionToken(connectionId: string) {
  return apiFetchJson<AgentMcpCreateResponse>(
    'POST',
    `/api/settings/agent-connections/${connectionId}/token`,
  )
}

/** @deprecated Use createAgentConnection */
export async function issueAgentToken(label?: string) {
  return apiFetchJson<AgentMcpCreateResponse>('POST', '/api/settings/agent-token', {
    label: label ?? 'Conexão MCP',
  })
}

export async function deleteMainAccount() {
  return apiFetchJson<void>('DELETE', '/api/settings/account', { confirm: 'EXCLUIR' })
}

export async function sendPresenceHeartbeat() {
  return apiFetchJson<{ ok: true }>('POST', '/api/presence/heartbeat')
}

export async function fetchOnlineUsers() {
  return apiFetchJson<AppUser[]>('GET', '/api/presence/online')
}

export async function fetchTaskAttachments(taskId: string) {
  return apiFetchJson<TaskAttachment[]>('GET', `/api/tasks/${taskId}/attachments`)
}

export async function uploadTaskAttachment(taskId: string, file: File) {
  const res = await apiFetchRaw('POST', `/api/tasks/${taskId}/attachments`, {
    body: file,
    headers: {
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name),
    },
  })
  return (await res.json()) as TaskAttachment
}

export async function fetchTaskAttachmentBlob(taskId: string, attachmentId: string) {
  const res = await apiFetchRaw('GET', `/api/tasks/${taskId}/attachments/${attachmentId}`)
  return res.blob()
}

export async function deleteTaskAttachment(taskId: string, attachmentId: string) {
  await apiFetchRaw('DELETE', `/api/tasks/${taskId}/attachments/${attachmentId}`)
}
