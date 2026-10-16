import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_ISSUER: z.string().min(1),
  JWT_AUDIENCE: z.string().min(1),
  JWT_SECRET: z.string().min(1),
  JWT_ACCESS_TTL_SECONDS: z
    .string()
    .regex(/^\d+$/, 'JWT_ACCESS_TTL_SECONDS must be a positive integer')
    .transform(Number),
  CORS_ALLOWED_ORIGINS: z.string().optional().default('http://localhost:6417'),
  PORT: z
    .string()
    .regex(/^\d+$/)
    .optional()
    .default('7263')
    .transform(Number),
  NODE_ENV: z.string().optional().default('development'),
  MOCK_INFRA: z.string().optional().default('0'),
});

export type Config = z.infer<typeof envSchema>;

let _config: Config | null = null;

export function getConfig(): Config {
  if (!_config) {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
      const errors = result.error.issues
        .map((i) => `  ${i.path.join('.')}: ${i.message}`)
        .join('\n');
      process.stderr.write(`Config validation failed:\n${errors}\n`);
      process.exit(1);
    }
    _config = result.data;
  }
  return _config;
}

export function resetConfig(): void {
  _config = null;
}
