import { dayOf } from './today.js';
import { pickFor } from './picker.js';
import { levelOf } from './levels.js';
import { pointsFor } from './scoring.js';
import { medalsOf, trailOf } from './trailState.js';
import { TRAIL_BONUS, TRAIL_BY_ID, TRAIL_DAYS, TRAILS } from './trails.js';

export async function trailRoutes(app, { db }) {
  app.get('/trails', async ({ identity }) => {
    const active = await trailOf(db, identity.uid);
    const medals = new Set((await medalsOf(db, identity.uid)).map((m) => m.id));
    return TRAILS.map((t) => ({
      id: t.id, emoji: t.emoji, name: t.name, about: t.about, days: TRAIL_DAYS, bonus: TRAIL_BONUS,
      active: active?.id === t.id, progress: active?.id === t.id ? active.progress : 0, completed: medals.has(t.id),
    }));
  });

  app.post('/trails/:id/start', { schema: { params: { type: 'object', properties: { id: { type: 'string', maxLength: 30 } } } } }, async ({ identity, params }, reply) => {
    if (!TRAIL_BY_ID.has(params.id)) return reply.code(404).send({ error: 'Trilha não encontrada.' });
    const prefs = (await db.query('SELECT contexts, themes FROM user_prefs WHERE uid = $1', [identity.uid])).rows[0];
    if (!prefs) return reply.code(409).send({ error: 'Escolha suas preferências primeiro.' });
    if (await trailOf(db, identity.uid)) return reply.code(409).send({ error: 'Você já está em uma trilha. Termine ou saia dela primeiro.' });
    const day = dayOf();
    const { rows } = await db.query(`INSERT INTO trail_runs (uid, trail_id, started_day) VALUES ($1, $2, $3) RETURNING id`, [identity.uid, params.id, day]);
    // Se a atividade de hoje ainda não foi feita, ela já vira a primeira da trilha.
    const pick = (await db.query('SELECT activity_id, done_at FROM daily_picks WHERE uid = $1 AND day = $2', [identity.uid, day])).rows[0];
    if (pick && !pick.done_at) {
      const { activity } = await pickFor(db, identity.uid, day, prefs, [pick.activity_id]);
      await db.query('UPDATE daily_picks SET activity_id = $3, trail_run = $4 WHERE uid = $1 AND day = $2', [identity.uid, day, activity.id, rows[0].id]);
    }
    return reply.code(204).send();
  });

  // Sair da trilha. O progresso não vale medalha.
  app.delete('/trails/active', async ({ identity }, reply) => {
    await db.query(`UPDATE trail_runs SET status = 'abandoned' WHERE uid = $1 AND status = 'active'`, [identity.uid]);
    return reply.code(204).send();
  });

  app.get('/medals', async ({ identity }) => {
    const points = (await pointsFor(db, [identity.uid])).get(identity.uid);
    return { medals: await medalsOf(db, identity.uid), level: levelOf(points) };
  });
}
