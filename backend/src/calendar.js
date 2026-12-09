import { BY_ID } from './activities.js';
import { levelOf } from './levels.js';
import { pointsFor } from './scoring.js';
import { dayOf } from './today.js';

const day = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' };

/** Calendário dos dias feitos e refazer uma atividade antiga por metade dos pontos (sem contar na sequência). */
export async function calendarRoutes(app, { db }) {
  app.get('/calendar', {
    schema: { querystring: { type: 'object', required: ['month'], properties: { month: { type: 'string', pattern: '^\\d{4}-\\d{2}$' } } } },
  }, async ({ identity, query }) => {
    const { rows } = await db.query(
      `SELECT to_char(p.day, 'YYYY-MM-DD') AS day, p.activity_id, p.done_at IS NOT NULL AS done, r.uid IS NOT NULL AS replayed
         FROM daily_picks p LEFT JOIN replays r ON r.uid = p.uid AND r.day = p.day
        WHERE p.uid = $1 AND to_char(p.day, 'YYYY-MM') = $2 ORDER BY p.day`,
      [identity.uid, query.month],
    );
    const today = dayOf();
    return rows.map((row) => {
      const activity = BY_ID.get(row.activity_id);
      return {
        day: row.day, title: activity?.title ?? '', done: row.done, replayed: row.replayed,
        // Só dá para refazer dias que já passaram.
        canReplay: row.day < today && !row.replayed, replayPoints: Math.floor((activity?.points ?? 0) / 2),
      };
    });
  });

  app.post('/replay', { schema: { body: { type: 'object', required: ['day'], properties: { day } } } }, async ({ identity, body }, reply) => {
    if (body.day >= dayOf()) return reply.code(400).send({ error: 'Só dá para refazer dias que já passaram.' });
    const pick = (await db.query('SELECT activity_id FROM daily_picks WHERE uid = $1 AND day = $2', [identity.uid, body.day])).rows[0];
    if (!pick) return reply.code(404).send({ error: 'Nesse dia você não recebeu atividade.' });
    const { rowCount } = await db.query('INSERT INTO replays (uid, day, activity_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [identity.uid, body.day, pick.activity_id]);
    if (!rowCount) return reply.code(409).send({ error: 'Você já refez esse dia.' });
    const points = (await pointsFor(db, [identity.uid])).get(identity.uid);
    return { gained: Math.floor((BY_ID.get(pick.activity_id)?.points ?? 0) / 2), points, level: levelOf(points) };
  });
}
