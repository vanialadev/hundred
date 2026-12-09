import { BY_ID } from './activities.js';
import { levelOf } from './levels.js';

/** Dias seguidos com atividade feita, contando até hoje (ou até ontem, se hoje ainda não foi feito). */
export function streak(doneDays, today, dayOf) {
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

const pointsOfActivity = (id) => BY_ID.get(id)?.points ?? 0;

/** Pontos de várias pessoas: atividades do dia + metade das refeitas + bônus. */
export async function pointsFor(db, uids) {
  const total = new Map(uids.map((uid) => [uid, 0]));
  const add = (uid, n) => total.set(uid, (total.get(uid) ?? 0) + n);
  (await db.query('SELECT uid, activity_id FROM daily_picks WHERE uid = ANY($1) AND done_at IS NOT NULL', [uids])).rows
    .forEach((r) => add(r.uid, pointsOfActivity(r.activity_id)));
  (await db.query('SELECT uid, activity_id FROM replays WHERE uid = ANY($1)', [uids])).rows
    .forEach((r) => add(r.uid, Math.floor(pointsOfActivity(r.activity_id) / 2)));
  (await db.query('SELECT uid, points FROM bonuses WHERE uid = ANY($1)', [uids])).rows.forEach((r) => add(r.uid, r.points));
  return total;
}

/** Pontos, nível, sequência e total de atividades de uma pessoa. */
export async function statsOf(db, uid, today, dayOf) {
  const days = (await db.query(`SELECT to_char(day, 'YYYY-MM-DD') AS day FROM daily_picks WHERE uid = $1 AND done_at IS NOT NULL`, [uid])).rows.map((r) => r.day);
  const points = (await pointsFor(db, [uid])).get(uid);
  return { points, level: levelOf(points), streak: streak(days, today, dayOf), done: days.length };
}

/** Dá pontos extras uma única vez por motivo. Devolve true se acabou de dar. */
export async function grantBonus(db, uid, kind, ref, points) {
  const { rowCount } = await db.query('INSERT INTO bonuses (uid, kind, ref, points) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [uid, kind, ref, points]);
  return rowCount > 0;
}
