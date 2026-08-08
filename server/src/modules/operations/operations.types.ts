export interface ReleaseInformation {
  application: string;
  version: string;
  environment: string;
  channel: string;
  commitSha: string;
  buildTime: string;
  nodeVersion: string;
}
