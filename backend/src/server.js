import { buildApp } from './app.js';
import { openDb } from './db.js';
import { firebaseVerifier } from './firebase.js';
import { pushFromEnv } from './push.js';

const env = process.env;
const production = env.NODE_ENV === 'production';
const emulator = env.FIREBASE_AUTH_EMULATOR === 'true';
if (production && !env.DATABASE_URL) throw new Error('Defina DATABASE_URL em produção.');
if (production && emulator) throw new Error('FIREBASE_AUTH_EMULATOR não pode ser usado em produção.');

const db = await openDb({ url: env.DATABASE_URL, dataDir: env.DATA_DIR || './.data' });
const app = await buildApp({
  db,
  verifyToken: firebaseVerifier({ projectId: env.FIREBASE_PROJECT_ID, emulator }),
  webhookSecret: env.REVENUECAT_WEBHOOK_SECRET, adminToken: env.ADMIN_TOKEN,
  push: pushFromEnv({ db }),
  logger: true,
});
app.addHook('onClose', () => db.close());
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => app.close().then(() => process.exit(0)));
await app.listen({ port: Number(env.PORT || 3000), host: env.HOST || '127.0.0.1' });
