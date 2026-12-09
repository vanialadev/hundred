import { readFile } from 'node:fs/promises';
import Fastify from 'fastify';
import { userRoutes } from './users.js';

export async function buildApp({ db, verifyToken, logger = false }) {
  const app = Fastify({ logger, bodyLimit: 64 * 1024 });

  app.setErrorHandler((error, request, reply) => {
    if (error.statusCode < 500) return reply.code(error.statusCode).send({ error: 'Requisição inválida.' });
    request.log.error(error);
    return reply.code(500).send({ error: 'Algo deu errado. Tente de novo.' });
  });

  const privacy = await readFile(new URL('./privacy.html', import.meta.url), 'utf8');
  app.get('/privacidade', async (request, reply) => reply.type('text/html; charset=utf-8').send(privacy));
  app.get('/health', async () => ({ ok: true }));
  await app.register(userRoutes, { db, verifyToken });
  return app;
}
