import { planOf } from './plan.js';

const ME = 'SELECT name, email, created_at, premium_until FROM users WHERE uid = $1';
const shape = (row) => ({ name: row.name, email: row.email, plan: planOf(row) });

export async function userRoutes(app, { db }) {
  // A primeira chamada de quem acabou de se cadastrar cria o registro.
  app.get('/me', async ({ identity }) => {
    const { rows } = await db.query(
      `INSERT INTO users (uid, name, email) VALUES ($1, $2, $3)
       ON CONFLICT (uid) DO UPDATE SET email = EXCLUDED.email,
         name = CASE WHEN EXCLUDED.name = '' THEN users.name ELSE EXCLUDED.name END
       RETURNING name, email, created_at, premium_until`,
      [identity.uid, identity.name, identity.email],
    );
    return shape(rows[0]);
  });

  // Apaga os dados do app. A conta no Firebase é apagada em seguida pelo próprio app.
  app.delete('/me', async (request, reply) => {
    await db.query('DELETE FROM users WHERE uid = $1', [request.identity.uid]);
    return reply.code(204).send();
  });
}
