-- =============================================================================
-- SprintPro – script único completo para o SQL Editor do Neon
-- =============================================================================
-- Opção 1) Base vazia (projeto novo): cola tudo a partir de "ESQUEMA" e Run.
-- Opção 2) Queres apagar TUDO o que está no `public` e recriar: descomenta o
--          bloco "LIMPEZA TOTAL" abaixo, Run uma vez; depois comenta de novo
--          essas linhas (ou apaga) e executa o resto, OU executa tudo de uma
--          vez (limpeza + esquema) num único Run.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- LIMPEZA TOTAL (opcional) — apaga TODAS as tabelas, tipos e dados em `public`
-- -----------------------------------------------------------------------------
-- Descomente as 4 linhas seguintes se quiseres recomeçar do zero:
--
-- DROP SCHEMA public CASCADE;
-- CREATE SCHEMA public;
-- GRANT ALL ON SCHEMA public TO public;
-- GRANT ALL ON SCHEMA public TO neondb_owner;
--
-- (Se "neondb_owner" der erro de role, apaga a linha do GRANT e deixa só
--  GRANT ALL ON SCHEMA public TO public;)
-- -----------------------------------------------------------------------------


-- =============================================================================
-- ESQUEMA
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ENUMs: evita 42710 "type already exists" se correres o script outra vez
DO $$ BEGIN CREATE TYPE user_role AS ENUM ('owner', 'member'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE invite_status AS ENUM ('pending', 'accepted'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE task_status AS ENUM ('todo', 'doing', 'done'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Organização (workspace)
CREATE TABLE IF NOT EXISTS organizations (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  owner_id   text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Utilizadores (id = UUID em texto, gerado pela API; password_hash = bcrypt)
CREATE TABLE IF NOT EXISTS users (
  id                text PRIMARY KEY,
  full_name         text NOT NULL,
  email             text NOT NULL,
  organization_id   uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  role              user_role NOT NULL,
  password_hash     text,
  can_favorite      boolean NOT NULL DEFAULT false,
  last_seen_at      timestamptz,
  token_version     integer NOT NULL DEFAULT 0,
  password_reset_jti text,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_org ON users (organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email ON users (email);

-- Quadros
CREATE TABLE IF NOT EXISTS boards (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name              text NOT NULL,
  featured          boolean NOT NULL DEFAULT false,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_boards_org ON boards (organization_id);

-- Tarefas
CREATE TABLE IF NOT EXISTS tasks (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  board_id          uuid NOT NULL REFERENCES boards (id) ON DELETE CASCADE,
  title             text NOT NULL,
  description       text NOT NULL DEFAULT '',
  status            task_status NOT NULL DEFAULT 'todo',
  label             text,
  priority          task_priority,
  due_date          date,
  assignee_name     text,
  assigned_to       text,
  favorite          boolean NOT NULL DEFAULT false,
  notes             text NOT NULL DEFAULT '',
  completed_at      timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tasks_board ON tasks (board_id);
CREATE INDEX IF NOT EXISTS idx_tasks_org ON tasks (organization_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks (status);

-- Convites
CREATE TABLE IF NOT EXISTS invites (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email             text NOT NULL,
  organization_id   uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  role              user_role NOT NULL,
  status            invite_status NOT NULL DEFAULT 'pending',
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invites_org ON invites (organization_id);
CREATE INDEX IF NOT EXISTS idx_invites_email ON invites (email);

-- Se a tabela `users` for antiga (sem password_hash), acrescenta a coluna
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS can_favorite boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS favorite boolean NOT NULL DEFAULT false;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT '';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS completed_at timestamptz;
UPDATE tasks SET completed_at = COALESCE(completed_at, created_at) WHERE status = 'done' AND completed_at IS NULL;

-- Histórico de anotações por tarefa (tópicos com autor e data/hora)
CREATE TABLE IF NOT EXISTS task_notes (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id           uuid NOT NULL REFERENCES tasks (id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  author_id         text REFERENCES users (id) ON DELETE SET NULL,
  author_name       text NOT NULL,
  content           text NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_task_notes_task ON task_notes (task_id);
CREATE INDEX IF NOT EXISTS idx_task_notes_org ON task_notes (organization_id);

-- Migra o bloco de notas antigo como primeira entrada do histórico (roda uma única vez)
INSERT INTO task_notes (task_id, organization_id, author_id, author_name, content, created_at)
SELECT t.id, t.organization_id, NULL, 'Anotação anterior', t.notes, t.created_at
FROM tasks t
WHERE btrim(coalesce(t.notes, '')) <> ''
  AND NOT EXISTS (SELECT 1 FROM task_notes tn WHERE tn.task_id = t.id);

-- Categorias pré-definidas por organização (select na criação de tarefas)
CREATE TABLE IF NOT EXISTS task_categories (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  name              text NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, name)
);

CREATE INDEX IF NOT EXISTS idx_task_categories_org ON task_categories (organization_id);

-- Conexões MCP / agentes (tokens revogáveis por usuário)
CREATE TABLE IF NOT EXISTS agent_connections (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           text NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  label             text NOT NULL,
  active            boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  last_used_at      timestamptz,
  revoked_at        timestamptz,
  token_version     integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_agent_connections_user ON agent_connections (user_id);
CREATE INDEX IF NOT EXISTS idx_agent_connections_org ON agent_connections (organization_id);
ALTER TABLE agent_connections ADD COLUMN IF NOT EXISTS token_version integer NOT NULL DEFAULT 0;

-- Migrações idempotentes (bases já existentes)
ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version integer NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_jti text;

-- Fim. Regista utilizadores e dados só pela aplicação (API), não inserir à mão
-- salvo testes com os INSERT comentados abaixo.
--
-- Exemplo (opcional) — normalmente NÃO usas, o registo é via app:
-- INSERT INTO organizations (name, owner_id) VALUES ('Teste', '00000000-0000-0000-0000-000000000001') RETURNING id;
-- INSERT INTO users (id, full_name, email, organization_id, role, password_hash)
--   VALUES ('00000000-0000-0000-0000-000000000001', 'Teste', 'teste@exemplo.com', '<uuid-da-org-acima>', 'owner', 'hash_bcrypt_aqui');

-- Anexos de tarefas (prints/arquivos). A API também cria esta tabela sozinha no primeiro uso.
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
CREATE INDEX IF NOT EXISTS idx_task_attachments_task ON task_attachments (task_id);

-- Anexos no Cloudflare R2: o arquivo pode ficar no R2 (só a chave no banco) ou no próprio banco.
ALTER TABLE task_attachments
  ADD COLUMN IF NOT EXISTS storage_provider text NOT NULL DEFAULT 'db',
  ADD COLUMN IF NOT EXISTS storage_key text,
  ALTER COLUMN data DROP NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'task_attachments_storage_check') THEN
    ALTER TABLE task_attachments ADD CONSTRAINT task_attachments_storage_check CHECK (
      (storage_provider = 'db' AND data IS NOT NULL)
      OR (storage_provider = 'r2' AND storage_key IS NOT NULL)
    );
  END IF;
END $$;
