import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRateLimit } from '../services/rateLimitService.js';
import { createRateLimitLog } from '../models/rateLimitModel.js';
import { rateLimitInterceptor } from '../interceptors/rateLimitInterceptor.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROTO_PATH = path.join(__dirname, '../proto/rate_limit.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: false,
  longs: Number,
  enums: String,
  defaults: true,
  oneofs: true
});

const proto = grpc.loadPackageDefinition(packageDefinition).ratelimiter;

const checkRateLimitRpc = async (call, callback) => {
  const {
    clientKey,
    route,
    algorithm,
    limit,
    windowMs,
    refillPerSecond
  } = call.request;

  if (!clientKey || !route || !Number.isInteger(limit) || limit < 1) {
    return callback({
      code: grpc.status.INVALID_ARGUMENT,
      message: 'client_key, route and a positive integer limit are required.'
    });
  }

  const policy = { algorithm, limit, windowMs, refillPerSecond };

  try {
    const result = checkRateLimit({ key: clientKey, policy });
    const retryAfterSeconds = result.allowed
      ? 0
      : Math.max(1, Math.ceil((result.resetAt - Date.now()) / 1000));

    await createRateLimitLog({
      clientKey,
      route,
      algorithm,
      allowed: result.allowed,
      requestCount: result.count,
      limitCount: limit
    });

    callback(null, {
      allowed: result.allowed,
      requestCount: result.count,
      remaining: result.remaining,
      resetAt: Math.ceil(result.resetAt),
      retryAfterSeconds,
      message: result.allowed ? 'Request allowed' : 'Rate limit exceeded'
    });
  } catch (error) {
    callback({
      code: grpc.status.INVALID_ARGUMENT,
      message: error.message
    });
  }
};

export const startGrpcServer = (port = Number(process.env.GRPC_PORT || 50051)) => {
  const server = new grpc.Server({ interceptors: [rateLimitInterceptor] });
  server.addService(proto.RateLimitService.service, {
    checkRateLimit: checkRateLimitRpc
  });

  return new Promise((resolve, reject) => {
    server.bindAsync(
      `${process.env.GRPC_HOST || '127.0.0.1'}:${port}`,
      grpc.ServerCredentials.createInsecure(),
      (error, boundPort) => {
        if (error) return reject(error);
        server.start();
        console.log(`gRPC Rate Limiter running on port ${boundPort}`);
        resolve(server);
      }
    );
  });
};