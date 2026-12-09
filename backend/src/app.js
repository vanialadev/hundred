import { readFile } from 'node:fs/promises';
import Fastify from 'fastify';
import { billingRoutes } from './billing.js';
import { calendarRoutes } from './calendar.js';
import { deviceRoutes, internalRoutes } from './devices.js';
import { noPush } from './push.js';
import { challengeRoutes } from './challenges.js';
import { trailRoutes } from './trailRoutes.js';
import { socialRoutes } from './social.js';
import { adminRoutes, loadCustomActivities, suggestionRoutes } from './suggestions.js';
import { todayRoutes } from './today.js';
import { userRoutes } from './users.js';

export async function buildApp({ db, verifyToken, webhookSecret = '', adminToken = '', push = noPush(), logger = false }) {
  const app = Fastify({ logger, bodyLimit: 64 * 1024 });

  app.setErrorHandler((error, request, reply) => {
    if (error.statusCode < 500) return reply.code(error.statusCode).send({ error: 'Requisição inválida.' });
    request.log.error(error);
    return reply.code(500).send({ error: 'Algo deu errado. Tente de novo.' });
  });

  const privacy = await readFile(new URL('./privacy.html', import.meta.url), 'utf8');
  app.get('/privacidade', async (request, reply) => reply.type('text/html; charset=utf-8').send(privacy));
  app.get('/health', async () => ({ ok: true }));
  await loadCustomActivities(db);
  await app.register(billingRoutes, { db, webhookSecret });
  await app.register(adminRoutes, { db, adminToken });
  await app.register(internalRoutes, { db, push, adminToken });
  // Tudo daqui para baixo exige o token do Firebase.
  await app.register(async (secured) => {
    secured.addHook('onRequest', async (request, reply) => {
      const [scheme, token] = (request.headers.authorization ?? '').split(' ');
      const identity = scheme === 'Bearer' && token ? await verifyToken(token).catch(() => null) : null;
      if (!identity) return reply.code(401).send({ error: 'Entre de novo.' });
      request.identity = identity;
      // Garante o registro da pessoa, sem mexer no que ela já preencheu.
      await db.query('INSERT INTO users (uid, name, email) VALUES ($1, $2, $3) ON CONFLICT (uid) DO NOTHING', [identity.uid, identity.name, identity.email]);
    });
    await secured.register(userRoutes, { db });
    await secured.register(todayRoutes, { db, push });
    await secured.register(socialRoutes, { db });
    await secured.register(calendarRoutes, { db });
    await secured.register(suggestionRoutes, { db });
    await secured.register(trailRoutes, { db });
    await secured.register(challengeRoutes, { db, push });
    await secured.register(deviceRoutes, { db, push });
  });
  return app;
}
