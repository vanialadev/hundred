// Com DATABASE_URL usa um PostgreSQL de verdade. Sem ela, usa o PGlite (Postgres embutido) para desenvolver e testar.
// A senha e o login ficam no Firebase Auth. Aqui fica só o que é do app.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  uid        text PRIMARY KEY,
  name       text NOT NULL DEFAULT '',
  email      text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
-- O que a pessoa escolheu: com quem faz as atividades e de que assuntos gosta.
ALTER TABLE users ADD COLUMN IF NOT EXISTS premium_until timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS handle text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS users_handle ON users (handle);
CREATE TABLE IF NOT EXISTS follows (
  follower text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  followee text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  PRIMARY KEY (follower, followee)
);
CREATE TABLE IF NOT EXISTS blocks (
  uid     text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  blocked text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  PRIMARY KEY (uid, blocked)
);
-- Pontos extras: bônus de desafio, de trilha etc. A chave única impede ganhar duas vezes pelo mesmo motivo.
CREATE TABLE IF NOT EXISTS bonuses (
  uid        text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  kind       text NOT NULL,
  ref        text NOT NULL,
  points     integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (uid, kind, ref)
);
-- Atividades antigas refeitas: valem metade dos pontos e não contam na sequência.
CREATE TABLE IF NOT EXISTS replays (
  uid         text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  day         date NOT NULL,
  activity_id integer NOT NULL,
  done_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (uid, day)
);
-- Atividades sugeridas por pessoas e aprovadas na curadoria. Os ids começam em 1000 para nunca colidir com as do banco fixo.
CREATE TABLE IF NOT EXISTS custom_activities (
  id       integer GENERATED ALWAYS AS IDENTITY (START WITH 1000) PRIMARY KEY,
  theme    text NOT NULL,
  minutes  integer NOT NULL,
  contexts text[] NOT NULL,
  title    text NOT NULL,
  author   text REFERENCES users(uid) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS suggestions (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uid         text REFERENCES users(uid) ON DELETE SET NULL,
  title       text NOT NULL,
  theme       text NOT NULL,
  contexts    text[] NOT NULL,
  minutes     integer NOT NULL,
  status      text NOT NULL DEFAULT 'pending',
  activity_id integer,
  created_at  timestamptz NOT NULL DEFAULT now()
);
-- Trilhas de 7 dias. Terminar uma dá medalha e bônus.
CREATE TABLE IF NOT EXISTS trail_runs (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  uid         text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  trail_id    text NOT NULL,
  status      text NOT NULL DEFAULT 'active',
  started_day date NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS trail_runs_active ON trail_runs (uid) WHERE status = 'active';
-- Desafio: dois amigos fazem a mesma atividade no mesmo dia e, se os dois fizerem, cada um ganha bônus.
CREATE TABLE IF NOT EXISTS challenges (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  from_uid    text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  to_uid      text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  day         date NOT NULL,
  activity_id integer NOT NULL,
  status      text NOT NULL DEFAULT 'pending',
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (from_uid, to_uid, day)
);
-- Aparelhos que aceitaram notificações (token do Firebase Cloud Messaging).
CREATE TABLE IF NOT EXISTS devices (
  token      text PRIMARY KEY,
  uid        text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  platform   text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE devices ADD COLUMN IF NOT EXISTS apns text;
CREATE INDEX IF NOT EXISTS devices_uid ON devices (uid);
CREATE TABLE IF NOT EXISTS reports (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reporter   text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  target     text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  reason     text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS reactions (
  uid   text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  owner text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  day   date NOT NULL,
  kind  text NOT NULL,
  PRIMARY KEY (uid, owner, day)
);
CREATE TABLE IF NOT EXISTS user_prefs (
  uid      text PRIMARY KEY REFERENCES users(uid) ON DELETE CASCADE,
  contexts text[] NOT NULL,
  themes   text[] NOT NULL
);
-- A atividade que cada pessoa recebeu em cada dia.
CREATE TABLE IF NOT EXISTS daily_picks (
  uid         text NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  day         date NOT NULL,
  activity_id integer NOT NULL,
  swaps       integer NOT NULL DEFAULT 0,
  done_at     timestamptz,
  PRIMARY KEY (uid, day)
);
ALTER TABLE daily_picks ADD COLUMN IF NOT EXISTS trail_run integer;
ALTER TABLE daily_picks ADD COLUMN IF NOT EXISTS bonus_swaps integer NOT NULL DEFAULT 0;
`;

export async function openDb({ url, dataDir } = {}) {
  const db = url ? await postgres(url) : await embedded(dataDir);
  await db.exec(SCHEMA);
  return db;
}

async function postgres(url) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url });
  return {
    query: (text, params) => pool.query(text, params),
    exec: (text) => pool.query(text),
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(client);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

async function embedded(dataDir) {
  const { PGlite } = await import('@electric-sql/pglite');
  const lite = await PGlite.create(dataDir);
  return {
    query: (text, params) => lite.query(text, params),
    exec: (text) => lite.exec(text),
    tx: (fn) => lite.transaction(fn),
    close: () => lite.close(),
  };
}
