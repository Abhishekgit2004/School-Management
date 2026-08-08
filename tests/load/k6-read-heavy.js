import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  scenarios: {
    ramp_read_traffic: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 20 },
        { duration: '3m', target: 20 },
        { duration: '1m', target: 50 },
        { duration: '3m', target: 50 },
        { duration: '1m', target: 0 },
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<750', 'p(99)<1500'],
  },
};

const apiBase = __ENV.K6_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';

export default function () {
  const responses = http.batch([
    ['GET', `${apiBase}/health/live`],
    ['GET', `${apiBase}/operations/readiness`],
    ['GET', `${apiBase}/operations/release`],
  ]);
  for (const response of responses) check(response, { 'endpoint returned 200': (value) => value.status === 200 });
  sleep(Math.random() * 2 + 0.5);
}
