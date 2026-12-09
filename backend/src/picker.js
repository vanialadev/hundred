import { createHash } from 'node:crypto';
import { ACTIVITIES } from './activities.js';
import { TRAIL_BY_ID, trailPool } from './trails.js';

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

/** Trilha em andamento da pessoa, se tiver. */
export async function activeRun(db, uid) {
  return (await db.query(`SELECT id, trail_id FROM trail_runs WHERE uid = $1 AND status = 'active'`, [uid])).rows[0];
}

/** Escolhe a atividade do dia: da trilha, se houver uma ativa; senão pelo sorteio normal. */
export async function pickFor(db, uid, day, prefs, extraSeen = []) {
  const seen = new Set((await db.query('SELECT activity_id FROM daily_picks WHERE uid = $1', [uid])).rows.map((r) => r.activity_id));
  extraSeen.forEach((id) => seen.add(id));
  const run = await activeRun(db, uid);
  const trail = run && TRAIL_BY_ID.get(run.trail_id);
  const pool = trail ? trailPool(trail, prefs) : eligible(prefs);
  return { activity: choose(pool, seen, `${uid}:${day}:${extraSeen.length}`), run: trail ? run.id : null };
}
