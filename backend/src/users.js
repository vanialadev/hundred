export async function userRoutes(app, { db, verifyToken }) {
  app.addHook('onRequest', async (request, reply) => {
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    const identity = scheme === 'Bearer' && token ? await verifyToken(token).catch(() => null) : null;
    if (!identity) return reply.code(401).send({ error: 'Entre de novo.' });
    request.identity = identity;
  });

  // A primeira chamada de quem acabou de se cadastrar cria o registro.
  app.get('/me', async ({ identity }) => {
    const { rows } = await db.query(
      `INSERT INTO users (uid, name, email) VALUES ($1, $2, $3)
       ON CONFLICT (uid) DO UPDATE SET email = EXCLUDED.email,
         name = CASE WHEN EXCLUDED.name = '' THEN users.name ELSE EXCLUDED.name END
       RETURNING name, email`,
      [identity.uid, identity.name, identity.email],
    );
    return rows[0];
  });

  // Apaga os dados do app. A conta no Firebase é apagada em seguida pelo próprio app.
  app.delete('/me', async (request, reply) => {
    await db.query('DELETE FROM users WHERE uid = $1', [request.identity.uid]);
    return reply.code(204).send();
  });
}
