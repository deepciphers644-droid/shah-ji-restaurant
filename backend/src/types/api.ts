export interface ApiErrorResponse {
  success: false;
  message: string;
  code?: string;
}

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  message: string;
  data?: T;
}

export interface HealthCheckResponse {
  success: true;
  message: string;
  status: 'healthy';
  storageMode: string;
  realtimeReady: boolean;
  timestamp: string;
}
