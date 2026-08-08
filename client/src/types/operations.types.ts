import type { ServiceState } from './health.types';

export interface ReleaseInformation {
  application: string;
  version: string;
  environment: string;
  channel: 'development' | 'staging' | 'production';
  commitSha: string;
  buildTime: string;
  nodeVersion: string;
}

export interface OperationalReadiness {
  status: 'ready' | 'not_ready';
  timestamp: string;
  lifecycle: {
    state: 'starting' | 'ready' | 'draining';
    changedAt: string;
  };
  dependencies: {
    mongodb: ServiceState;
    redis: Exclude<ServiceState, 'disconnecting'>;
  };
  release: ReleaseInformation;
}
