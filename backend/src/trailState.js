import { grantBonus } from './scoring.js';
import { TRAIL_BONUS, TRAIL_BY_ID, TRAIL_DAYS } from './trails.js';

const info = (trail) => ({ id: trail.id, name: trail.name, emoji: trail.emoji });

/** Trilha em andamento e quantos dias já foram feitos nela. */
export async function trailOf(db, uid) {
  const run = (await db.query(`SELECT id, trail_id FROM trail_runs WHERE uid = $1 AND status = 'active'`, [uid])).rows[0];
  const trail = run && TRAIL_BY_ID.get(run.trail_id);
  if (!trail) return null;
  const progress = (await db.query('SELECT count(*)::int AS n FROM daily_picks WHERE uid = $1 AND trail_run = $2 AND done_at IS NOT NULL', [uid, run.id])).rows[0].n;
  return { ...info(trail), runId: run.id, progress, total: TRAIL_DAYS };
}

/** Se a trilha ativa chegou aos 7 dias: fecha, dá o bônus e devolve a medalha. */
export async function finishTrail(db, uid) {
  const trail = await trailOf(db, uid);
  if (!trail || trail.progress < TRAIL_DAYS) return null;
  await db.query(`UPDATE trail_runs SET status = 'done' WHERE id = $1`, [trail.runId]);
  await grantBonus(db, uid, 'trail', trail.id, TRAIL_BONUS);
  return { id: trail.id, name: trail.name, emoji: trail.emoji, bonus: TRAIL_BONUS };
}

/** Medalhas de quem já terminou trilhas (uma por trilha). */
export async function medalsOf(db, uid) {
  const { rows } = await db.query(`SELECT DISTINCT trail_id FROM trail_runs WHERE uid = $1 AND status = 'done'`, [uid]);
  return rows.map((r) => TRAIL_BY_ID.get(r.trail_id)).filter(Boolean).map(info);
}
