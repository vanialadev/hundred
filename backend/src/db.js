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
