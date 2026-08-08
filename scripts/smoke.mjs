const apiBase = process.env.SMOKE_API_BASE_URL ?? 'http://127.0.0.1:8000/api/v1';
const clientBase = process.env.SMOKE_CLIENT_BASE_URL ?? 'http://127.0.0.1:5173';
const timeoutMs = Number(process.env.SMOKE_TIMEOUT_MS ?? 10000);

const check = async (name, url, validate) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  try {
    const response = await fetch(url, { signal: controller.signal, redirect: 'manual' });
    const body = await response.text();
    if (!validate(response, body)) throw new Error(`Unexpected response: ${response.status} ${body.slice(0, 200)}`);
    console.log(`PASS ${name} ${response.status} ${Date.now() - started}ms`);
  } finally {
    clearTimeout(timer);
  }
};

const checks = [
  ['client', clientBase, (response) => response.status === 200],
  ['liveness', `${apiBase}/health/live`, (response) => response.status === 200],
  ['readiness', `${apiBase}/operations/readiness`, (response, body) => response.status === 200 && body.includes('"status":"ready"')],
  ['release metadata', `${apiBase}/operations/release`, (response, body) => response.status === 200 && body.includes('"version"')],
];

let failed = false;
for (const [name, url, validate] of checks) {
  try { await check(name, url, validate); }
  catch (error) { failed = true; console.error(`FAIL ${name}:`, error instanceof Error ? error.message : error); }
}
if (failed) process.exit(1);
