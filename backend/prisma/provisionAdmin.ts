import 'dotenv/config';
import { disconnectPrisma } from '../src/config/prisma.ts';
import { ensureInitialSuperAdmin } from '../src/services/adminProvisioning.ts';

async function main() {
  try {
    const result = await ensureInitialSuperAdmin({
      failOnMissingEnv: true,
      failOnDbUnavailable: true,
    });
    console.log(
      `[provision-admin] ${result.status} for ${result.email}${
        'userId' in result ? ` (id: ${result.userId})` : ''
      }`,
    );
  } finally {
    await disconnectPrisma();
  }
}

main().catch((err) => {
  console.error('[provision-admin] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
