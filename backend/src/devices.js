import { timingSafeEqual } from 'node:crypto';
import { dayOf } from './today.js';
import { streak } from './scoring.js';

/** Aparelhos que recebem notificação. Quem desliga ou sai do app remove o token. */
export async function deviceRoutes(app, { db, push }) {
  app.put('/devices', {
    schema: { body: { type: 'object', required: ['token', 'platform'], properties: { token: { type: 'string', minLength: 20, maxLength: 4096 }, platform: { type: 'string', enum: ['android', 'ios'] }, sandbox: { type: 'boolean' } } } },
  }, async ({ identity, body }, reply) => {
    // No iPhone o app entrega o token da Apple; guardamos o token FCM equivalente (e o da Apple, para poder remover).
    const apns = body.platform === 'ios' ? body.token : null;
    const token = apns ? await push.importApns(apns, body.sandbox === true) : body.token;
    if (!token) return reply.code(502).send({ error: 'Não deu para ligar os avisos agora. Tente de novo mais tarde.' });
    await db.query(
      `INSERT INTO devices (token, uid, platform, apns) VALUES ($1, $2, $3, $4)
       ON CONFLICT (token) DO UPDATE SET uid = EXCLUDED.uid, platform = EXCLUDED.platform, apns = EXCLUDED.apns, updated_at = now()`,
      [token, identity.uid, body.platform, apns],
    );
    return reply.code(204).send();
  });

  app.delete('/devices', {
    schema: { body: { type: 'object', required: ['token'], properties: { token: { type: 'string', maxLength: 4096 } } } },
  }, async ({ identity, body }, reply) => {
    await db.query('DELETE FROM devices WHERE (token = $1 OR apns = $1) AND uid = $2', [body.token, identity.uid]);
    return reply.code(204).send();
  });
}

/** Avisa quem está com uma sequência para perder: sequência de 2+ dias e atividade de hoje ainda não feita. Chamada por um agendador. */
export async function remindStreaks({ db, push }, today = dayOf()) {
  const users = (await db.query(`SELECT DISTINCT uid FROM devices`)).rows.map((r) => r.uid);
  let sent = 0;
  for (const uid of users) {
    const days = (await db.query(`SELECT to_char(day, 'YYYY-MM-DD') AS day FROM daily_picks WHERE uid = $1 AND done_at IS NOT NULL`, [uid])).rows.map((r) => r.day);
    if (days.includes(today)) continue;
    const count = streak(days, today, dayOf);
    if (count < 2) continue;
    await push.send(uid, { title: 'Sua sequência está em risco 🔥', body: `Faça a atividade de hoje para manter seus ${count} dias seguidos.`, data: { kind: 'streak' } });
    sent++;
  }
  return sent;
}

/** Rota para o agendador (GitHub Actions) chamar de noite. Protegida pelo ADMIN_TOKEN. */
export async function internalRoutes(app, { db, push, adminToken }) {
  app.post('/internal/streak-reminders', async (request, reply) => {
    const [scheme, token = ''] = (request.headers.authorization ?? '').split(' ');
    const a = Buffer.from(token);
    const b = Buffer.from(adminToken);
    if (!adminToken || scheme !== 'Bearer' || a.length !== b.length || !timingSafeEqual(a, b)) return reply.code(401).send({ error: 'Token inválido.' });
    return { sent: await remindStreaks({ db, push }) };
  });
}
