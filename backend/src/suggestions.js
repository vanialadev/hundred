import { timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { ACTIVITIES, BY_ID, CONTEXTS, pointsOfMinutes, THEMES } from './activities.js';

const THEME_IDS = ['geral', ...THEMES];
const STATUSES = ['pending', 'approved', 'rejected'];
const MAX_PENDING = 5;

/** Põe uma atividade aprovada no banco que o app sorteia (sem reiniciar o servidor). */
function register(row) {
  if (BY_ID.has(row.id)) return;
  const activity = { id: row.id, theme: row.theme, minutes: row.minutes, contexts: row.contexts, title: row.title, points: pointsOfMinutes(row.minutes) };
  ACTIVITIES.push(activity);
  BY_ID.set(activity.id, activity);
}

export async function loadCustomActivities(db) {
  (await db.query('SELECT id, theme, minutes, contexts, title FROM custom_activities ORDER BY id')).rows.forEach(register);
}

/** Pessoas sugerem atividades; a curadoria aprova ou recusa. Quem teve uma aprovada ganha o selo de colaborador. */
export async function suggestionRoutes(app, { db }) {
  app.post('/suggestions', {
    schema: {
      body: {
        type: 'object',
        required: ['title', 'theme', 'contexts', 'minutes'],
        properties: {
          title: { type: 'string', minLength: 5, maxLength: 140 },
          theme: { type: 'string', enum: THEME_IDS },
          contexts: { type: 'array', minItems: 1, maxItems: CONTEXTS.length, items: { type: 'string', enum: CONTEXTS } },
          minutes: { type: 'integer', minimum: 5, maximum: 240 },
        },
      },
    },
  }, async ({ identity, body }, reply) => {
    const pending = (await db.query(`SELECT count(*)::int AS n FROM suggestions WHERE uid = $1 AND status = 'pending'`, [identity.uid])).rows[0].n;
    if (pending >= MAX_PENDING) return reply.code(429).send({ error: 'Você já tem várias sugestões em análise. Espere a curadoria responder.' });
    await db.query(
      'INSERT INTO suggestions (uid, title, theme, contexts, minutes) VALUES ($1, $2, $3, $4, $5)',
      [identity.uid, body.title.trim(), body.theme, [...new Set(body.contexts)], body.minutes],
    );
    return reply.code(204).send();
  });

  app.get('/suggestions', async ({ identity }) =>
    (await db.query('SELECT title, status FROM suggestions WHERE uid = $1 ORDER BY id DESC LIMIT 30', [identity.uid])).rows);
}

/** Página e API da curadoria. Protegidas por ADMIN_TOKEN; sem o token configurado ficam desligadas. */
export async function adminRoutes(app, { db, adminToken }) {
  const page = await readFile(new URL('./admin.html', import.meta.url), 'utf8');
  const allowed = (header = '') => {
    const [scheme, token = ''] = header.split(' ');
    const a = Buffer.from(token);
    const b = Buffer.from(adminToken);
    return Boolean(adminToken) && scheme === 'Bearer' && a.length === b.length && timingSafeEqual(a, b);
  };

  // A página em si não tem dado nenhum; o que vale é o token nas chamadas da API.
  app.get('/admin', async (request, reply) => reply.type('text/html; charset=utf-8').send(page));

  app.register(async (api) => {
    api.addHook('onRequest', async (request, reply) => {
      if (!allowed(request.headers.authorization)) return reply.code(401).send({ error: 'Token inválido.' });
    });

    api.get('/suggestions', { schema: { querystring: { type: 'object', properties: { status: { type: 'string', enum: STATUSES } } } } }, async ({ query }) =>
      (await db.query(
        `SELECT s.id, s.title, s.theme, s.contexts, s.minutes, s.status, u.handle, u.name
           FROM suggestions s LEFT JOIN users u ON u.uid = s.uid WHERE s.status = $1 ORDER BY s.id LIMIT 100`, [query.status ?? 'pending'])).rows);

    api.post('/suggestions/:id/approve', {
      schema: { params: { type: 'object', properties: { id: { type: 'integer' } } }, body: { type: ['object', 'null'], properties: { title: { type: 'string', minLength: 5, maxLength: 140 } } } },
    }, async ({ params, body }, reply) => {
      const row = (await db.query(`SELECT * FROM suggestions WHERE id = $1 AND status = 'pending'`, [params.id])).rows[0];
      if (!row) return reply.code(404).send({ error: 'Sugestão não encontrada.' });
      const title = body?.title?.trim() || row.title;
      const activity = await db.tx(async (tx) => {
        const created = (await tx.query(
          'INSERT INTO custom_activities (theme, minutes, contexts, title, author) VALUES ($1, $2, $3, $4, $5) RETURNING id, theme, minutes, contexts, title',
          [row.theme, row.minutes, row.contexts, title, row.uid])).rows[0];
        await tx.query(`UPDATE suggestions SET status = 'approved', activity_id = $2 WHERE id = $1`, [row.id, created.id]);
        return created;
      });
      register(activity);
      return { id: activity.id };
    });

    api.post('/suggestions/:id/reject', { schema: { params: { type: 'object', properties: { id: { type: 'integer' } } } } }, async ({ params }, reply) => {
      const { rowCount } = await db.query(`UPDATE suggestions SET status = 'rejected' WHERE id = $1 AND status = 'pending'`, [params.id]);
      return rowCount ? reply.code(204).send() : reply.code(404).send({ error: 'Sugestão não encontrada.' });
    });
  }, { prefix: '/admin/api' });
}
