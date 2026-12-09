import { createHash } from 'node:crypto';
import { ACTIVITIES, CONTEXTS, THEMES } from './activities.js';
import { planOf, unlimited } from './plan.js';

/** Trocas por dia no plano grátis. O teste e o Premium não têm limite. */
export const FREE_SWAPS = 1;
export const UNLIMITED_SWAPS = 99;
const TIMEZONE = 'America/Sao_Paulo';

export const dayOf = (date = new Date(), timeZone = TIMEZONE) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);

const unique = (list) => [...new Set(list)];
const list = (allowed) => ({ type: 'array', maxItems: allowed.length, items: { type: 'string', enum: allowed } });

/** Atividades que servem para a pessoa: com quem ela escolheu e os assuntos dela (mais as gerais). */
export function eligible(prefs, activities = ACTIVITIES) {
  const withWho = activities.filter((a) => a.contexts.some((c) => prefs.contexts.includes(c)));
  const onTopic = withWho.filter((a) => a.theme === 'geral' || prefs.themes.length === 0 || prefs.themes.includes(a.theme));
  return onTopic.length ? onTopic : withWho;
}

/** Sorteio estável: o mesmo dia e a mesma pessoa dão sempre a mesma atividade. */
export function choose(pool, seen, seed) {
  let fresh = pool.filter((a) => !seen.has(a.id));
  // Passou por todas: recomeça a lista.
  if (!fresh.length) fresh = pool;
  const hash = createHash('sha256').update(seed).digest().readUInt32BE(0);
  return fresh[hash % fresh.length];
}

/** Dias seguidos com atividade feita, contando até hoje (ou até ontem, se hoje ainda não foi feito). */
export function streak(doneDays, today) {
  const done = new Set(doneDays);
  const step = (day, n) => dayOf(new Date(new Date(`${day}T12:00:00Z`).getTime() + n * 86_400_000), 'UTC');
  let day = done.has(today) ? today : step(today, -1);
  let count = 0;
  while (done.has(day)) {
    count++;
    day = step(day, -1);
  }
  return count;
}

/** Pontos e sequência de quem já fez atividades. */
export async function statsOf(db, uid, today) {
  const rows = (await db.query(`SELECT to_char(day, 'YYYY-MM-DD') AS day, activity_id FROM daily_picks WHERE uid = $1 AND done_at IS NOT NULL`, [uid])).rows;
  const byId = new Map(ACTIVITIES.map((a) => [a.id, a]));
  return {
    points: rows.reduce((sum, row) => sum + (byId.get(row.activity_id)?.points ?? 0), 0),
    streak: streak(rows.map((row) => row.day), today),
    done: rows.length,
  };
}

export async function todayRoutes(app, { db }) {
  const byId = new Map(ACTIVITIES.map((a) => [a.id, a]));

  const prefsOf = async (uid) => (await db.query('SELECT contexts, themes FROM user_prefs WHERE uid = $1', [uid])).rows[0];

  app.get('/prefs', async ({ identity }) => prefsOf(identity.uid) ?? { contexts: [], themes: [] });

  app.put('/prefs', {
    schema: {
      body: {
        type: 'object',
        required: ['contexts', 'themes'],
        properties: { contexts: { ...list(CONTEXTS), minItems: 1 }, themes: list(THEMES) },
      },
    },
  }, async ({ identity, body }) => {
    const saved = { contexts: unique(body.contexts), themes: unique(body.themes) };
    await db.query(
      `INSERT INTO user_prefs (uid, contexts, themes) VALUES ($1, $2, $3)
       ON CONFLICT (uid) DO UPDATE SET contexts = EXCLUDED.contexts, themes = EXCLUDED.themes`,
      [identity.uid, saved.contexts, saved.themes],
    );
    return saved;
  });

  const planFor = async (uid) => planOf((await db.query('SELECT created_at, premium_until FROM users WHERE uid = $1', [uid])).rows[0]);

  async function state(uid, day) {
    const plan = await planFor(uid);
    const pick = (await db.query('SELECT * FROM daily_picks WHERE uid = $1 AND day = $2', [uid, day])).rows[0];
    const doneRows = (await db.query(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day, activity_id FROM daily_picks WHERE uid = $1 AND done_at IS NOT NULL`, [uid])).rows;
    const activity = byId.get(pick.activity_id);
    return {
      activity,
      done: pick.done_at !== null,
      // No teste e no Premium a troca é ilimitada.
      swapsLeft: unlimited(plan) ? UNLIMITED_SWAPS : Math.max(0, FREE_SWAPS - pick.swaps),
      plan,
      points: doneRows.reduce((sum, row) => sum + (byId.get(row.activity_id)?.points ?? 0), 0),
      streak: streak(doneRows.map((row) => row.day), day),
    };
  }

  async function pickFor(uid, day, prefs, extraSeen = []) {
    const seen = new Set((await db.query('SELECT activity_id FROM daily_picks WHERE uid = $1', [uid])).rows.map((r) => r.activity_id));
    extraSeen.forEach((id) => seen.add(id));
    return choose(eligible(prefs), seen, `${uid}:${day}:${extraSeen.length}`);
  }

  // Cada pessoa precisa escolher com quem e de que gosta antes de receber a primeira atividade.
  app.get('/today', async ({ identity }, reply) => {
    const prefs = await prefsOf(identity.uid);
    if (!prefs) return reply.code(409).send({ error: 'Escolha suas preferências primeiro.' });
    const day = dayOf();
    const activity = await pickFor(identity.uid, day, prefs);
    await db.query('INSERT INTO daily_picks (uid, day, activity_id) VALUES ($1, $2, $3) ON CONFLICT (uid, day) DO NOTHING', [identity.uid, day, activity.id]);
    return state(identity.uid, day);
  });

  app.post('/today/done', async ({ identity }, reply) => {
    const day = dayOf();
    const { rowCount } = await db.query('UPDATE daily_picks SET done_at = COALESCE(done_at, now()) WHERE uid = $1 AND day = $2', [identity.uid, day]);
    if (!rowCount) return reply.code(404).send({ error: 'Abra a atividade de hoje primeiro.' });
    return state(identity.uid, day);
  });

  app.post('/today/swap', async ({ identity }, reply) => {
    const day = dayOf();
    const prefs = await prefsOf(identity.uid);
    const pick = (await db.query('SELECT * FROM daily_picks WHERE uid = $1 AND day = $2', [identity.uid, day])).rows[0];
    if (!prefs || !pick) return reply.code(404).send({ error: 'Abra a atividade de hoje primeiro.' });
    if (pick.done_at) return reply.code(409).send({ error: 'Você já fez a atividade de hoje.' });
    if (!unlimited(await planFor(identity.uid)) && pick.swaps >= FREE_SWAPS) return reply.code(402).send({ error: 'As trocas de hoje acabaram. No Premium você troca à vontade.' });
    const next = await pickFor(identity.uid, day, prefs, [pick.activity_id]);
    await db.query('UPDATE daily_picks SET activity_id = $3, swaps = swaps + 1 WHERE uid = $1 AND day = $2', [identity.uid, day, next.id]);
    return state(identity.uid, day);
  });
}
