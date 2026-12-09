import { randomUUID } from 'node:crypto'
import express from 'express'
import { deleteObject, deleteObjectsQuietly, getObject, isR2Enabled, putObject } from './storage.mjs'

/** Limite por arquivo: abaixo do teto de 4,5 MB de corpo das funções da Vercel. */
export const MAX_ATTACHMENT_BYTES = 4 * 1024 * 1024
export const MAX_ATTACHMENTS_PER_TASK = 10

/** Tipos aceitos. HTML/SVG ficam de fora: seriam servidos na mesma origem do app. */
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
])

/** Tipos que o navegador pode abrir direto (o resto vai como download). */
const INLINE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'application/pdf'])

export function isAllowedMimeType(mime) {
  return ALLOWED_MIME_TYPES.has(String(mime || '').toLowerCase())
}

/** Nome seguro para guardar e devolver em Content-Disposition. */
export function sanitizeFileName(raw, mimeType) {
  let name = ''
  try {
    name = decodeURIComponent(String(raw || ''))
  } catch {
    name = String(raw || '')
  }
  name = name
    .replace(/[\\/]/g, '_')
    .replace(/[\u0000-\u001f\u007f"]/g, '')
    .trim()
    .slice(0, 180)
  if (!name) {
    const ext = String(mimeType || '').split('/')[1]?.split('+')[0] || 'bin'
    name = `arquivo.${ext === 'jpeg' ? 'jpg' : ext}`
  }
  return name
}

let schemaReady = null

/** Cria a tabela de anexos na primeira vez (mesmo padrão das demais tabelas novas). */
export function ensureAttachmentsSchema(pool) {
  if (!schemaReady) {
    schemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS task_attachments (
          id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          task_id           uuid NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
          organization_id   uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
          uploaded_by       text REFERENCES users (id) ON DELETE SET NULL,
          file_name         text NOT NULL,
          mime_type         text NOT NULL,
          size_bytes        integer NOT NULL,
          data              bytea NOT NULL,
          created_at        timestamptz NOT NULL DEFAULT now()
        );
      `)
      await pool.query(
        'CREATE INDEX IF NOT EXISTS idx_task_attachments_task ON task_attachments (task_id);',
      )
      // Migração 2: anexos no Cloudflare R2. `data` passa a ser opcional; quando o
      // arquivo está no R2, a linha guarda só a chave do objeto.
      await pool.query(`
        ALTER TABLE task_attachments
          ADD COLUMN IF NOT EXISTS storage_provider text NOT NULL DEFAULT 'db',
          ADD COLUMN IF NOT EXISTS storage_key text,
          ALTER COLUMN data DROP NOT NULL;
      `)
      await pool.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'task_attachments_storage_check'
          ) THEN
            ALTER TABLE task_attachments ADD CONSTRAINT task_attachments_storage_check CHECK (
              (storage_provider = 'db' AND data IS NOT NULL)
              OR (storage_provider = 'r2' AND storage_key IS NOT NULL)
            );
          END IF;
        END $$;
      `)
    })().catch((err) => {
      schemaReady = null
      throw err
    })
  }
  return schemaReady
}

/**
 * Chaves R2 dos anexos que o DELETE vai apagar em cascata. Use antes de excluir
 * tarefa/quadro/organização e passe o resultado para `purgeR2Keys` depois.
 */
export async function collectR2Keys(pool, whereSql, params) {
  if (!isR2Enabled()) return []
  await ensureAttachmentsSchema(pool)
  const { rows } = await pool.query(
    `SELECT storage_key FROM task_attachments
     WHERE storage_provider = 'r2' AND storage_key IS NOT NULL AND ${whereSql}`,
    params,
  )
  return rows.map((r) => r.storage_key)
}

export const purgeR2Keys = deleteObjectsQuietly

function toIso(v) {
  return v instanceof Date ? v.toISOString() : String(v)
}

export function mapAttachment(r) {
  return {
    id: r.id,
    taskId: r.task_id,
    fileName: r.file_name,
    mimeType: r.mime_type,
    sizeBytes: Number(r.size_bytes),
    uploadedBy: r.uploaded_by ?? null,
    storage: r.storage_provider === 'r2' ? 'r2' : 'db',
    createdAt: toIso(r.created_at),
  }
}

const META_COLUMNS =
  'id, task_id, file_name, mime_type, size_bytes, uploaded_by, storage_provider, created_at'

export function registerAttachmentRoutes(app, { pool, authRequired }) {
  async function findTask(req, res) {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!uuid.test(req.params.id) || (req.params.attachmentId && !uuid.test(req.params.attachmentId))) {
      res.status(404).json({ error: 'Não encontrado.' })
      return null
    }
    await ensureAttachmentsSchema(pool)
    const { rows } = await pool.query(
      'SELECT id FROM tasks WHERE id = $1 AND organization_id = $2',
      [req.params.id, req.user.orgId],
    )
    if (!rows[0]) {
      res.status(404).json({ error: 'Tarefa não encontrada.' })
      return null
    }
    return rows[0]
  }

  app.get('/api/tasks/:id/attachments', authRequired, async (req, res) => {
    try {
      if (!(await findTask(req, res))) return
      const { rows } = await pool.query(
        `SELECT ${META_COLUMNS} FROM task_attachments
         WHERE task_id = $1 AND organization_id = $2
         ORDER BY created_at ASC`,
        [req.params.id, req.user.orgId],
      )
      return res.json(rows.map(mapAttachment))
    } catch (e) {
      console.error(e)
      return res.status(500).json({ error: 'Erro ao listar anexos.' })
    }
  })

  // Corpo bruto (o próprio arquivo); nome vai no header X-File-Name (URL-encoded).
  app.post(
    '/api/tasks/:id/attachments',
    authRequired,
    express.raw({ type: () => true, limit: MAX_ATTACHMENT_BYTES }),
    async (req, res) => {
      const mimeType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()
      if (!isAllowedMimeType(mimeType)) {
        return res.status(415).json({
          error: 'Tipo de arquivo não permitido. Use imagens, PDF, TXT, CSV, ZIP, DOCX ou XLSX.',
        })
      }
      const data = req.body
      if (!Buffer.isBuffer(data) || data.length === 0) {
        return res.status(400).json({ error: 'Arquivo vazio.' })
      }
      try {
        if (!(await findTask(req, res))) return
        const count = await pool.query(
          'SELECT COUNT(*)::int AS n FROM task_attachments WHERE task_id = $1',
          [req.params.id],
        )
        if (count.rows[0].n >= MAX_ATTACHMENTS_PER_TASK) {
          return res
            .status(400)
            .json({ error: `Limite de ${MAX_ATTACHMENTS_PER_TASK} anexos por tarefa.` })
        }
        const fileName = sanitizeFileName(req.headers['x-file-name'], mimeType)
        let storageKey = null
        if (isR2Enabled()) {
          storageKey = `${req.user.orgId}/${req.params.id}/${randomUUID()}`
          await putObject(storageKey, data, mimeType)
        }
        let rows
        try {
          ;({ rows } = await pool.query(
            `INSERT INTO task_attachments
               (task_id, organization_id, uploaded_by, file_name, mime_type, size_bytes,
                data, storage_provider, storage_key)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING ${META_COLUMNS}`,
            [
              req.params.id,
              req.user.orgId,
              req.user.sub,
              fileName,
              mimeType,
              data.length,
              storageKey ? null : data,
              storageKey ? 'r2' : 'db',
              storageKey,
            ],
          ))
        } catch (err) {
          if (storageKey) await purgeR2Keys([storageKey])
          throw err
        }
        return res.status(201).json(mapAttachment(rows[0]))
      } catch (e) {
        console.error(e)
        return res.status(500).json({ error: 'Erro ao salvar anexo.' })
      }
    },
  )

  app.get('/api/tasks/:id/attachments/:attachmentId', authRequired, async (req, res) => {
    try {
      if (!(await findTask(req, res))) return
      const { rows } = await pool.query(
        `SELECT file_name, mime_type, data, storage_provider, storage_key FROM task_attachments
         WHERE id = $1 AND task_id = $2 AND organization_id = $3`,
        [req.params.attachmentId, req.params.id, req.user.orgId],
      )
      const att = rows[0]
      if (!att) return res.status(404).json({ error: 'Anexo não encontrado.' })
      let content = att.data
      if (att.storage_provider === 'r2') {
        if (!isR2Enabled()) {
          return res.status(503).json({ error: 'Armazenamento de anexos (R2) não configurado.' })
        }
        content = await getObject(att.storage_key)
        if (!content) return res.status(404).json({ error: 'Arquivo do anexo não encontrado.' })
      }
      const disposition = INLINE_MIME_TYPES.has(att.mime_type) ? 'inline' : 'attachment'
      res.setHeader('Content-Type', att.mime_type)
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Cache-Control', 'private, max-age=3600')
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename*=UTF-8''${encodeURIComponent(att.file_name)}`,
      )
      return res.send(Buffer.from(content))
    } catch (e) {
      console.error(e)
      return res.status(500).json({ error: 'Erro ao baixar anexo.' })
    }
  })

  app.delete('/api/tasks/:id/attachments/:attachmentId', authRequired, async (req, res) => {
    try {
      if (!(await findTask(req, res))) return
      const { rows } = await pool.query(
        'SELECT uploaded_by, storage_provider, storage_key FROM task_attachments WHERE id = $1 AND task_id = $2 AND organization_id = $3',
        [req.params.attachmentId, req.params.id, req.user.orgId],
      )
      if (!rows[0]) return res.status(404).json({ error: 'Anexo não encontrado.' })
      if (rows[0].uploaded_by !== req.user.sub && req.user.role !== 'owner') {
        return res.status(403).json({ error: 'Sem permissão para excluir este anexo.' })
      }
      await pool.query('DELETE FROM task_attachments WHERE id = $1', [req.params.attachmentId])
      if (rows[0].storage_provider === 'r2' && rows[0].storage_key && isR2Enabled()) {
        await deleteObject(rows[0].storage_key).catch((err) =>
          console.error('[R2] Falha ao apagar', rows[0].storage_key, err?.message || err),
        )
      }
      return res.status(204).send()
    } catch (e) {
      console.error(e)
      return res.status(500).json({ error: 'Erro ao excluir anexo.' })
    }
  })
}
