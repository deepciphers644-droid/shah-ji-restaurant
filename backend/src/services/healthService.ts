import { STORAGE_MODE } from '../db/store.ts';
import type { HealthCheckResponse } from '../types/api.ts';

export function getHealthStatus(): HealthCheckResponse {
  return {
    success: true,
    message: 'Sha G backend is running',
    status: 'healthy',
    storageMode: STORAGE_MODE,
    realtimeReady: true,
    timestamp: new Date().toISOString(),
  };
}
