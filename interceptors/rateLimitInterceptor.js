import grpc from '@grpc/grpc-js';
import { getRateLimitPolicy } from '../config/rateLimitConfig.js';
import { checkRateLimit } from '../services/rateLimiter/index.js';
import { createRateLimitLog } from '../models/rateLimitModel.js';

export const createRateLimitInterceptor = (dependencies = {}) => (descriptor, call) => {
  const resolvePolicy = dependencies.resolvePolicy || getRateLimitPolicy;
  const checkLimit = dependencies.checkLimit || checkRateLimit;
  const logDecision = dependencies.logDecision || createRateLimitLog;
  const methodPath = descriptor.path;

  return new grpc.ServerInterceptingCall(call, {
    start(next) {
      next({
        onReceiveMetadata(metadata, passMetadata) {
          if (!methodPath.startsWith('/student.StudentService/')) return passMetadata(metadata);
          const value = metadata.get('x-client-id')[0];
          const clientId = typeof value === 'string' ? value.trim() : '';
          if (!clientId) return call.sendStatus({ code: grpc.status.UNAUTHENTICATED, details: 'Missing x-client-id metadata.' });
          if (clientId.length > 128) return call.sendStatus({ code: grpc.status.INVALID_ARGUMENT, details: 'x-client-id is too long.' });

          const policy = resolvePolicy(clientId, methodPath);
          if (!policy) return passMetadata(metadata);
          try {
            const result = checkLimit({ key: `${clientId}:${methodPath}`, policy });
            Promise.resolve(logDecision({ clientKey: clientId, route: methodPath, algorithm: policy.algorithm,
              allowed: result.allowed, requestCount: result.count, limitCount: policy.limit
            })).catch((error) => console.error('Rate-limit log failed:', error.message));
            if (!result.allowed) {
              const seconds = Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));
              return call.sendStatus({ code: grpc.status.RESOURCE_EXHAUSTED, details: `Rate limit exceeded. Retry after ${seconds} second(s).` });
            }
            passMetadata(metadata);
          } catch (error) {
            console.error('Rate-limit check failed:', error);
            call.sendStatus({ code: grpc.status.INTERNAL, details: 'Rate-limit check failed.' });
          }
        }
      });
    }
  });
};

export const rateLimitInterceptor = createRateLimitInterceptor();
