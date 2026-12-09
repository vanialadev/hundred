import { BY_ID as byId } from './activities.js';
import { levelOf } from './levels.js';
import { pointsFor, statsOf } from './scoring.js';
import { dayOf } from './today.js';
import { medalsOf } from './trailState.js';

const REACTIONS = ['clap', 'fire', 'heart'];
const HANDLE = /^[a-z0-9_]{3,20}$/;
const handleParam = { params: { type: 'object', properties: { handle: { type: 'string', maxLength: 30 } } } };

/** Perfil público, seguir, mural, reações, bloquear e denunciar. Perfis nascem privados. */
export async function socialRoutes(app, { db }) {
  const find = async (handle) => (await db.query('SELECT uid, name, handle, is_public FROM users WHERE handle = $1', [handle.toLowerCase()])).rows[0];

  /** Existe bloqueio em qualquer direção? */
  const blocked = async (a, b) =>
    (await db.query('SELECT 1 FROM blocks WHERE (uid = $1 AND blocked = $2) OR (uid = $2 AND blocked = $1)', [a, b])).rowCount > 0;

  /** Quem a pessoa pode ver: perfil público (ou o próprio), sem bloqueio. */
  async function visible(me, handle, reply) {
    const user = await find(handle);
    const ok = user && (user.uid === me || (user.is_public && !(await blocked(me, user.uid))));
    if (!ok) {
      reply.code(404).send({ error: 'Pessoa não encontrada.' });
      return null;
    }
    return user;
  }

  app.get('/profile', async ({ identity }) => {
    const { rows } = await db.query('SELECT handle, is_public FROM users WHERE uid = $1', [identity.uid]);
    return { handle: rows[0].handle ?? '', public: rows[0].is_public };
  });

  app.put('/profile', {
    schema: { body: { type: 'object', required: ['handle', 'public'], properties: { handle: { type: 'string', maxLength: 20 }, public: { type: 'boolean' } } } },
  }, async ({ identity, body }, reply) => {
    const handle = body.handle.trim().toLowerCase().replace(/^@/, '');
    if (!HANDLE.test(handle)) return reply.code(400).send({ error: 'Use de 3 a 20 letras minúsculas, números ou _.' });
    try {
      await db.query('UPDATE users SET handle = $2, is_public = $3 WHERE uid = $1', [identity.uid, handle, body.public]);
    } catch (error) {
      if (error.code === '23505' || /unique|duplicate/i.test(error.message)) return reply.code(409).send({ error: 'Esse nome de usuário já existe.' });
      throw error;
    }
    return { handle, public: body.public };
  });

  app.get('/people/:handle', { schema: handleParam }, async ({ identity, params }, reply) => {
    const user = await visible(identity.uid, params.handle, reply);
    if (!user) return;
    const stats = await statsOf(db, user.uid, dayOf(), dayOf);
    const recent = (await db.query(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day, activity_id FROM daily_picks WHERE uid = $1 AND done_at IS NOT NULL ORDER BY day DESC LIMIT 7`, [user.uid])).rows;
    const following = (await db.query('SELECT 1 FROM follows WHERE follower = $1 AND followee = $2', [identity.uid, user.uid])).rowCount > 0;
    const followers = (await db.query('SELECT count(*)::int AS n FROM follows WHERE followee = $1', [user.uid])).rows[0].n;
    const collaborator = (await db.query(`SELECT 1 FROM suggestions WHERE uid = $1 AND status = 'approved' LIMIT 1`, [user.uid])).rowCount > 0;
    return {
      handle: user.handle, name: user.name, collaborator, medals: await medalsOf(db, user.uid), ...stats, followers, following, mine: user.uid === identity.uid,
      recent: recent.map((row) => ({ day: row.day, title: byId.get(row.activity_id)?.title ?? '' })),
    };
  });

  app.post('/follow/:handle', { schema: handleParam }, async ({ identity, params }, reply) => {
    const user = await visible(identity.uid, params.handle, reply);
    if (!user) return;
    if (user.uid === identity.uid) return reply.code(400).send({ error: 'Você não pode seguir a si mesmo.' });
    await db.query('INSERT INTO follows (follower, followee) VALUES ($1, $2) ON CONFLICT DO NOTHING', [identity.uid, user.uid]);
    return reply.code(204).send();
  });

  app.delete('/follow/:handle', { schema: handleParam }, async ({ identity, params }, reply) => {
    const user = await find(params.handle);
    if (user) await db.query('DELETE FROM follows WHERE follower = $1 AND followee = $2', [identity.uid, user.uid]);
    return reply.code(204).send();
  });

  app.get('/following', async ({ identity }) =>
    (await db.query(
      `SELECT u.handle, u.name FROM follows f JOIN users u ON u.uid = f.followee
       WHERE f.follower = $1 AND u.is_public AND u.handle IS NOT NULL ORDER BY u.handle`, [identity.uid])).rows);

  // Mural: o que pessoas com perfil público fizeram. scope=following mostra só quem a pessoa segue.
  app.get('/feed', { schema: { querystring: { type: 'object', properties: { scope: { type: 'string', enum: ['following', 'everyone'] } } } } }, async ({ identity, query }) => {
    const onlyFollowing = query.scope !== 'everyone';
    const { rows } = await db.query(
      `SELECT u.uid, u.handle, u.name, to_char(p.day, 'YYYY-MM-DD') AS day, p.activity_id
         FROM daily_picks p JOIN users u ON u.uid = p.uid
        WHERE p.done_at IS NOT NULL AND u.is_public AND u.handle IS NOT NULL AND u.uid <> $1
          AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.uid = $1 AND b.blocked = u.uid) OR (b.uid = u.uid AND b.blocked = $1))
          AND ($2 = false OR EXISTS (SELECT 1 FROM follows f WHERE f.follower = $1 AND f.followee = u.uid))
        ORDER BY p.done_at DESC LIMIT 30`,
      [identity.uid, onlyFollowing],
    );
    const reactions = (await db.query('SELECT owner, to_char(day, \'YYYY-MM-DD\') AS day, uid, kind FROM reactions WHERE owner = ANY($1)', [rows.map((r) => r.uid)])).rows;
    const points = await pointsFor(db, [...new Set(rows.map((r) => r.uid))]);
    return rows.map((row) => {
      const mine = reactions.filter((r) => r.owner === row.uid && r.day === row.day);
      const activity = byId.get(row.activity_id);
      return {
        handle: row.handle, name: row.name, level: levelOf(points.get(row.uid) ?? 0).name, day: row.day, title: activity?.title ?? '', theme: activity?.theme ?? '',
        reactions: Object.fromEntries(REACTIONS.map((kind) => [kind, mine.filter((r) => r.kind === kind).length])),
        mine: mine.find((r) => r.uid === identity.uid)?.kind ?? '',
      };
    });
  });

  app.put('/reactions', {
    schema: { body: { type: 'object', required: ['handle', 'day', 'kind'], properties: { handle: { type: 'string', maxLength: 30 }, day: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }, kind: { type: 'string', enum: ['', ...REACTIONS] } } } },
  }, async ({ identity, body }, reply) => {
    const user = await visible(identity.uid, body.handle, reply);
    if (!user) return;
    if (body.kind === '') await db.query('DELETE FROM reactions WHERE uid = $1 AND owner = $2 AND day = $3', [identity.uid, user.uid, body.day]);
    else await db.query(
      `INSERT INTO reactions (uid, owner, day, kind) VALUES ($1, $2, $3, $4)
       ON CONFLICT (uid, owner, day) DO UPDATE SET kind = EXCLUDED.kind`, [identity.uid, user.uid, body.day, body.kind]);
    return reply.code(204).send();
  });

  app.post('/block/:handle', { schema: handleParam }, async ({ identity, params }, reply) => {
    const user = await find(params.handle);
    if (!user || user.uid === identity.uid) return reply.code(404).send({ error: 'Pessoa não encontrada.' });
    await db.tx(async (tx) => {
      await tx.query('INSERT INTO blocks (uid, blocked) VALUES ($1, $2) ON CONFLICT DO NOTHING', [identity.uid, user.uid]);
      await tx.query('DELETE FROM follows WHERE (follower = $1 AND followee = $2) OR (follower = $2 AND followee = $1)', [identity.uid, user.uid]);
    });
    return reply.code(204).send();
  });

  app.delete('/block/:handle', { schema: handleParam }, async ({ identity, params }, reply) => {
    const user = await find(params.handle);
    if (user) await db.query('DELETE FROM blocks WHERE uid = $1 AND blocked = $2', [identity.uid, user.uid]);
    return reply.code(204).send();
  });

  app.post('/report', {
    schema: { body: { type: 'object', required: ['handle', 'reason'], properties: { handle: { type: 'string', maxLength: 30 }, reason: { type: 'string', minLength: 1, maxLength: 300 } } } },
  }, async ({ identity, body }, reply) => {
    const user = await find(body.handle);
    if (!user || user.uid === identity.uid) return reply.code(404).send({ error: 'Pessoa não encontrada.' });
    await db.query('INSERT INTO reports (reporter, target, reason) VALUES ($1, $2, $3)', [identity.uid, user.uid, body.reason.trim()]);
    return reply.code(204).send();
  });
}
