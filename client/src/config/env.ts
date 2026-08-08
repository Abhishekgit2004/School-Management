import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false'])
  .default('true')
  .transform((value) => value === 'true');

const clientEnvSchema = z.object({
  VITE_APP_NAME: z.string().min(1).default('School Management ERP'),
  VITE_API_BASE_URL: z.url(),
  VITE_SOCKET_URL: z.url(),
  VITE_SOCKET_PATH: z.string().startsWith('/').default('/socket.io'),
  VITE_DEFAULT_LANGUAGE: z.enum(['en', 'hi', 'mr']).default('en'),
  VITE_SUPPORTED_LANGUAGES: z
    .string()
    .default('en,hi,mr')
    .transform((value) =>
      value
        .split(',')
        .map((language) => language.trim())
        .filter(Boolean),
    ),
  VITE_ENABLE_PWA: booleanString,
  VITE_VAPID_PUBLIC_KEY: z.string().default(''),
});

const parsed = clientEnvSchema.safeParse(import.meta.env);

if (!parsed.success) {
  throw new Error(`Invalid client environment variables: ${z.prettifyError(parsed.error)}`);
}

export const clientEnv = parsed.data;
