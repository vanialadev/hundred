import { BY_ID } from './activities.js';
import { grantBonus } from './scoring.js';
import { dayOf } from './today.js';

export const CHALLENGE_BONUS = 15;
const idParam = { params: { type: 'object', properties: { id: { type: 'integer' } } } };

/** Os dois fizeram a mesma atividade hoje? Então cada um ganha o bônus (uma vez só por desafio). */
export async function settleChallenges(db, uid, day) {
  const { rows } = await db.query(
    `SELECT c.id, c.from_uid, c.to_uid FROM challenges c
      WHERE c.day = $2 AND c.status = 'accepted' AND (c.from_uid = $1 OR c.to_uid = $1)
        AND (SELECT count(*) FROM daily_picks p WHERE p.day = c.day AND p.activity_id = c.activity_id
               AND p.uid IN (c.from_uid, c.to_uid) AND p.done_at IS NOT NULL) = 2`,
    [uid, day],
  );
  let earned = 0;
  for (const row of rows) {
    const mine = await grantBonus(db, uid, 'challenge', String(row.id), CHALLENGE_BONUS);
    await grantBonus(db, row.from_uid === uid ? row.to_uid : row.from_uid, 'challenge', String(row.id), CHALLENGE_BONUS);
    if (mine) earned += CHALLENGE_BONUS;
  }
  return earned;
}

/** Quem tem desafio aceito hoje não pode trocar a atividade (o amigo está fazendo a mesma). */
export async function hasLiveChallenge(db, uid, day) {
  return (await db.query(`SELECT 1 FROM challenges WHERE day = $2 AND status = 'accepted' AND (from_uid = $1 OR to_uid = $1)`, [uid, day])).rowCount > 0;
}

/** Avisa o amigo: quando alguém faz a atividade do desafio, ou quando os dois fizeram e o bônus saiu. */
export async function notifyProgress(db, push, uid, day) {
  const { rows } = await db.query(
    `SELECT c.id, c.activity_id, CASE WHEN c.from_uid = $1 THEN c.to_uid ELSE c.from_uid END AS partner,
            (SELECT coalesce(handle, name) FROM users WHERE uid = $1) AS me,
            EXISTS (SELECT 1 FROM daily_picks p WHERE p.uid = (CASE WHEN c.from_uid = $1 THEN c.to_uid ELSE c.from_uid END)
                      AND p.day = c.day AND p.activity_id = c.activity_id AND p.done_at IS NOT NULL) AS partner_done
       FROM challenges c WHERE c.day = $2 AND c.status = 'accepted' AND (c.from_uid = $1 OR c.to_uid = $1)`,
    [uid, day],
  );
  for (const r of rows) {
    await push.send(r.partner, r.partner_done
      ? { title: 'Desafio cumprido! 🎉', body: `Você e ${r.me} fizeram. +${CHALLENGE_BONUS} pontos para cada.`, data: { kind: 'challenge' } }
      : { title: 'Seu amigo já fez! 🤝', body: `${r.me} fez a atividade do desafio. Falta você!`, data: { kind: 'challenge' } });
  }
}

export async function challengeRoutes(app, { db, push }) {
  const blocked = async (a, b) =>
    (await db.query('SELECT 1 FROM blocks WHERE (uid = $1 AND blocked = $2) OR (uid = $2 AND blocked = $1)', [a, b])).rowCount > 0;

  // Desafios de hoje, enviados e recebidos.
  app.get('/challenges', async ({ identity }) => {
    const day = dayOf();
    const { rows } = await db.query(
      `SELECT c.id, c.from_uid, c.to_uid, c.status, c.activity_id,
              u.handle, u.name,
              EXISTS (SELECT 1 FROM daily_picks p WHERE p.uid = $1 AND p.day = c.day AND p.activity_id = c.activity_id AND p.done_at IS NOT NULL) AS my_done,
              EXISTS (SELECT 1 FROM daily_picks p WHERE p.uid = u.uid AND p.day = c.day AND p.activity_id = c.activity_id AND p.done_at IS NOT NULL) AS their_done,
              EXISTS (SELECT 1 FROM bonuses b WHERE b.uid = $1 AND b.kind = 'challenge' AND b.ref = c.id::text) AS rewarded
         FROM challenges c JOIN users u ON u.uid = CASE WHEN c.from_uid = $1 THEN c.to_uid ELSE c.from_uid END
        WHERE c.day = $2 AND (c.from_uid = $1 OR c.to_uid = $1) AND c.status <> 'declined' ORDER BY c.id`,
      [identity.uid, day],
    );
    return rows.map((r) => ({
      id: r.id, incoming: r.to_uid === identity.uid, handle: r.handle ?? '', name: r.name, title: BY_ID.get(r.activity_id)?.title ?? '',
      status: r.status, myDone: r.my_done, theirDone: r.their_done, bonus: CHALLENGE_BONUS, rewarded: r.rewarded,
    }));
  });

  // Convida alguém que você segue para fazer a atividade de hoje.
  app.post('/challenges', {
    schema: { body: { type: 'object', required: ['handle'], properties: { handle: { type: 'string', maxLength: 30 } } } },
  }, async ({ identity, body }, reply) => {
    const day = dayOf();
    const friend = (await db.query(
      `SELECT u.uid FROM users u JOIN follows f ON f.followee = u.uid AND f.follower = $1
        WHERE u.handle = $2 AND u.is_public`, [identity.uid, body.handle.toLowerCase().replace(/^@/, '')])).rows[0];
    if (!friend || await blocked(identity.uid, friend.uid)) return reply.code(404).send({ error: 'Você só pode desafiar quem você segue.' });
    const pick = (await db.query('SELECT activity_id, done_at FROM daily_picks WHERE uid = $1 AND day = $2', [identity.uid, day])).rows[0];
    if (!pick) return reply.code(409).send({ error: 'Abra a atividade de hoje primeiro.' });
    if (pick.done_at) return reply.code(409).send({ error: 'Você já fez a atividade de hoje. Desafie amanhã.' });
    const { rowCount } = await db.query(
      'INSERT INTO challenges (from_uid, to_uid, day, activity_id) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING', [identity.uid, friend.uid, day, pick.activity_id]);
    if (!rowCount) return reply.code(409).send({ error: 'Você já desafiou essa pessoa hoje.' });
    const me = (await db.query('SELECT coalesce(handle, name) AS who FROM users WHERE uid = $1', [identity.uid])).rows[0].who;
    await push.send(friend.uid, { title: 'Você foi desafiado! 🤝', body: `${me} te desafiou para a atividade de hoje.`, data: { kind: 'challenge' } });
    return reply.code(204).send();
  });

  app.post('/challenges/:id/accept', { schema: idParam }, async ({ identity, params }, reply) => {
    const day = dayOf();
    const c = (await db.query(`SELECT * FROM challenges WHERE id = $1 AND to_uid = $2 AND day = $3 AND status = 'pending'`, [params.id, identity.uid, day])).rows[0];
    if (!c) return reply.code(404).send({ error: 'Desafio não encontrado ou já expirou.' });
    const mine = (await db.query('SELECT done_at FROM daily_picks WHERE uid = $1 AND day = $2', [identity.uid, day])).rows[0];
    if (mine?.done_at) return reply.code(409).send({ error: 'Você já fez a atividade de hoje.' });
    await db.tx(async (tx) => {
      await tx.query(
        `INSERT INTO daily_picks (uid, day, activity_id) VALUES ($1, $2, $3)
         ON CONFLICT (uid, day) DO UPDATE SET activity_id = EXCLUDED.activity_id`, [identity.uid, day, c.activity_id]);
      await tx.query(`UPDATE challenges SET status = 'accepted' WHERE id = $1`, [c.id]);
    });
    const me = (await db.query('SELECT coalesce(handle, name) AS who FROM users WHERE uid = $1', [identity.uid])).rows[0].who;
    await push.send(c.from_uid, { title: 'Desafio aceito! 🤝', body: `${me} aceitou seu desafio. Mãos à obra!`, data: { kind: 'challenge' } });
    return reply.code(204).send();
  });

  app.post('/challenges/:id/decline', { schema: idParam }, async ({ identity, params }, reply) => {
    const { rowCount } = await db.query(`UPDATE challenges SET status = 'declined' WHERE id = $1 AND to_uid = $2 AND status = 'pending'`, [params.id, identity.uid]);
    return rowCount ? reply.code(204).send() : reply.code(404).send({ error: 'Desafio não encontrado.' });
  });
}
