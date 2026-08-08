export type ServiceState = 'connected' | 'connecting' | 'disconnected' | 'disconnecting';

export interface HealthData {
  status: 'ok' | 'degraded';
  timestamp: string;
  uptimeSeconds: number;
  environment: string;
  version: string;
  services: {
    api: 'connected';
    mongodb: ServiceState;
    redis: Exclude<ServiceState, 'disconnecting'>;
  };
}
