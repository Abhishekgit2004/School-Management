import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 5,
  duration: '30s',
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500', 'p(99)<1200'],
    checks: ['rate>0.99'],
  },
};

const apiBase = __ENV.K6_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';

export default function () {
  const response = http.get(`${apiBase}/operations/readiness`);
  check(response, {
    'readiness returns 200': (value) => value.status === 200,
    'readiness response is successful': (value) => value.json('success') === true,
  });
  sleep(1);
}
