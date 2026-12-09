import { timingSafeEqual } from 'node:crypto';

const BUYING = new Set(['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'NON_RENEWING_PURCHASE']);

const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Recebe os avisos da loja (via RevenueCat) e liga ou desliga o Premium.
 * O app_user_id configurado no RevenueCat é o uid do Firebase.
 */
export async function billingRoutes(app, { db, webhookSecret }) {
  app.post('/webhooks/revenuecat', async (request, reply) => {
    const sent = request.headers.authorization ?? '';
    if (!webhookSecret || !same(sent, `Bearer ${webhookSecret}`)) return reply.code(401).send({ error: 'Não autorizado.' });
    const event = request.body?.event;
    if (!event?.app_user_id) return reply.code(400).send({ error: 'Evento inválido.' });
    if (BUYING.has(event.type) && event.expiration_at_ms) {
      await db.query('UPDATE users SET premium_until = to_timestamp($2 / 1000.0) WHERE uid = $1', [event.app_user_id, event.expiration_at_ms]);
    } else if (event.type === 'EXPIRATION') {
      await db.query('UPDATE users SET premium_until = now() WHERE uid = $1', [event.app_user_id]);
    }
    return reply.code(204).send();
  });
}
