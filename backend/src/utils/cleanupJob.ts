import { query } from '../config/database';
import { logger } from './logger';

export function startCleanupJob(): void {
  const runCleanup = async () => {
    try {
      const rows = await query(`DELETE FROM oidc_states WHERE created_at < NOW() - INTERVAL '15 minutes' RETURNING id`);
      if (rows.length > 0) logger.debug('Cleanup: expired OIDC states', { count: rows.length });
    } catch (err) { logger.warn('Cleanup error', { error: (err as Error).message }); }
  };

  runCleanup();
  setInterval(runCleanup, 5*60*1000).unref();
  logger.info('Background jobs started');
}
