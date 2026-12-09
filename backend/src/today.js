import { ACTIVITIES, BY_ID, CONTEXTS, THEMES } from './activities.js';
import { levelOf } from './levels.js';
import { pickFor } from './picker.js';
import { hasLiveChallenge, notifyProgress, settleChallenges } from './challenges.js';
import { noPush } from './push.js';
import { finishTrail, trailOf } from './trailState.js';
import { planOf, unlimited } from './plan.js';
import { pointsFor, streak as streakOf } from './scoring.js';

/** Trocas por dia no plano grátis. O teste e o Premium não têm limite. */
export const FREE_SWAPS = 1;
export const UNLIMITED_SWAPS = 99;
/** Trocas extras por dia que o plano grátis ganha assistindo a anúncio. */
export const MAX_AD_SWAPS = 3;
const TIMEZONE = 'America/Sao_Paulo';

export const dayOf = (date = new Date(), timeZone = TIMEZONE) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);

const unique = (list) => [...new Set(list)];
const list = (allowed) => ({ type: 'array', maxItems: allowed.length, items: { type: 'string', enum: allowed } });

export { choose, eligible } from './picker.js';
export { statsOf } from './scoring.js';
export const streak = (doneDays, today) => streakOf(doneDays, today, dayOf);

export async function todayRoutes(app, { db, push = noPush() }) {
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
    const points = (await pointsFor(db, [uid])).get(uid);
    const activity = BY_ID.get(pick.activity_id);
    return {
      uid,
      activity,
      done: pick.done_at !== null,
      // No teste e no Premium a troca é ilimitada.
      swapsLeft: unlimited(plan) ? UNLIMITED_SWAPS : Math.max(0, FREE_SWAPS + pick.bonus_swaps - pick.swaps),
      canWatchAd: !unlimited(plan) && !pick.done_at && pick.bonus_swaps < MAX_AD_SWAPS,
      plan,
      trail: await trailOf(db, uid),
      points,
      level: levelOf(points),
      streak: streak(doneRows.map((row) => row.day), day),
    };
  }

  // Cada pessoa precisa escolher com quem e de que gosta antes de receber a primeira atividade.
  app.get('/today', async ({ identity }, reply) => {
    const prefs = await prefsOf(identity.uid);
    if (!prefs) return reply.code(409).send({ error: 'Escolha suas preferências primeiro.' });
    const day = dayOf();
    const { activity, run } = await pickFor(db, identity.uid, day, prefs);
    await db.query('INSERT INTO daily_picks (uid, day, activity_id, trail_run) VALUES ($1, $2, $3, $4) ON CONFLICT (uid, day) DO NOTHING', [identity.uid, day, activity.id, run]);
    return state(identity.uid, day);
  });

  app.post('/today/done', async ({ identity }, reply) => {
    const day = dayOf();
    const { rowCount } = await db.query('UPDATE daily_picks SET done_at = COALESCE(done_at, now()) WHERE uid = $1 AND day = $2', [identity.uid, day]);
    if (!rowCount) return reply.code(404).send({ error: 'Abra a atividade de hoje primeiro.' });
    const medal = await finishTrail(db, identity.uid);
    const challengeBonus = await settleChallenges(db, identity.uid, day);
    await notifyProgress(db, push, identity.uid, day);
    return { ...(await state(identity.uid, day)), medal, challengeBonus };
  });

  // Anúncio recompensado assistido: +1 troca hoje (só no plano grátis, até MAX_AD_SWAPS por dia).
  app.post('/today/swap-bonus', async ({ identity }, reply) => {
    const day = dayOf();
    if (unlimited(await planFor(identity.uid))) return reply.code(409).send({ error: 'Seu plano já tem trocas ilimitadas.' });
    const { rowCount } = await db.query(
      'UPDATE daily_picks SET bonus_swaps = bonus_swaps + 1 WHERE uid = $1 AND day = $2 AND done_at IS NULL AND bonus_swaps < $3', [identity.uid, day, MAX_AD_SWAPS]);
    if (!rowCount) return reply.code(409).send({ error: 'Não dá para ganhar mais trocas hoje.' });
    return state(identity.uid, day);
  });

  app.post('/today/swap', async ({ identity }, reply) => {
    const day = dayOf();
    const prefs = await prefsOf(identity.uid);
    const pick = (await db.query('SELECT * FROM daily_picks WHERE uid = $1 AND day = $2', [identity.uid, day])).rows[0];
    if (!prefs || !pick) return reply.code(404).send({ error: 'Abra a atividade de hoje primeiro.' });
    if (pick.done_at) return reply.code(409).send({ error: 'Você já fez a atividade de hoje.' });
    if (await hasLiveChallenge(db, identity.uid, day)) return reply.code(409).send({ error: 'Você aceitou um desafio hoje, então não dá para trocar a atividade.' });
    if (!unlimited(await planFor(identity.uid)) && pick.swaps >= FREE_SWAPS + pick.bonus_swaps) return reply.code(402).send({ error: 'As trocas de hoje acabaram. No Premium você troca à vontade.' });
    const { activity: next } = await pickFor(db, identity.uid, day, prefs, [pick.activity_id]);
    await db.query('UPDATE daily_picks SET activity_id = $3, swaps = swaps + 1 WHERE uid = $1 AND day = $2', [identity.uid, day, next.id]);
    return state(identity.uid, day);
  });
}
