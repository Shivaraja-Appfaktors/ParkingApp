import pino from 'pino';
import pinoHttp from 'pino-http';
import { v4 as uuidv4 } from 'uuid';
import { Request } from 'express';

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    level: (label) => ({ level: label }),
  },
  // Tokens and credentials are never logged
  redact: {
    paths: [
      'req.headers.authorization',
      '*.password',
      '*.secret',
      '*.token',
      '*.accessToken',
      '*.refreshToken',
    ],
    censor: '[REDACTED]',
  },
});

export const httpLogger = pinoHttp({
  logger,
  genReqId: (req: Request) =>
    (req.headers['x-request-id'] as string) || uuidv4(),
  // Suppress health check noise in production
  autoLogging: {
    ignore: (req: Request) =>
      req.url === '/health' && process.env.NODE_ENV === 'production',
  },
});
