import App from '@/app';
import { refreshMenuCache } from '@services/menuMatch.service';
import { getTranscriber } from '@services/voice.service';
import { logger } from '@utils/logger';
import validateEnv from '@utils/validateEnv';
import VoiceRoute from '@/routes/voice.route';

validateEnv();

const app = new App([new VoiceRoute()]);

const shutdown = async (signal: string) => {
  logger.info(`${signal} received - shutting down gracefully`);
  try {
    await app.close();
    process.exit(0);
  } catch (error) {
    logger.error(`Error during shutdown: ${error}`);
    process.exit(1);
  }
};

const bootstrap = async () => {
  await app.connectToDatabase();
  await refreshMenuCache();
  logger.info('✅ Menu cache loaded for voice matching');
  app.listen();

  // Warm up Whisper model in background so first voice request is fast
  void getTranscriber().catch(err => {
    logger.warn(`Whisper warm-up failed: ${err instanceof Error ? err.message : String(err)}`);
  });

  (['SIGINT', 'SIGTERM'] as const).forEach(signal => {
    process.on(signal, () => void shutdown(signal));
  });
};

bootstrap().catch(error => {
  logger.error(`❌ Failed to start the server: ${error}`);
  process.exit(1);
});
