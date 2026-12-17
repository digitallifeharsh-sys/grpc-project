import grpc from "@grpc/grpc-js";
import { getRateLimitPolicy } from "../config/rateLimitConfig.js";
import { checkRateLimit } from "../services/rateLimitService.js";
import { createRateLimitLog } from "../models/rateLimitModel.js";

export const rateLimitInterceptor = (methodDescriptor, call) => {
  const methodPath = methodDescriptor.path;

  return new grpc.ServerInterceptingCall(call, {
    start: (next) => {
      next({
        onReceiveMetadata: (metadata, nextMetadata) => {
          const clientIdValue = metadata.get("x-client-id")[0];
          const clientId = typeof clientIdValue === "string"
            ? clientIdValue.trim()
            : "";

          // Leave RPCs without a configured policy untouched.
          if (!methodPath.startsWith("/student.StudentService/")) {
            nextMetadata(metadata);
            return;
          }

          if (!clientId) {
            call.sendStatus({
              code: grpc.status.UNAUTHENTICATED,
              details: "Missing x-client-id metadata."
            });
            return;
          }

          const policy = getRateLimitPolicy(clientId, methodPath);

          if (!policy) {
            nextMetadata(metadata);
            return;
          }

          try {
            const key = `${clientId}:${methodPath}`;
            const result = checkRateLimit({ key, policy });

            createRateLimitLog({
              clientKey: clientId,
              route: methodPath,
              algorithm: policy.algorithm,
              allowed: result.allowed,
              requestCount: result.count,
              limitCount: policy.limit
            }).catch((error) => {
              console.error("Rate-limit log could not be saved:", error.message);
            });

            if (!result.allowed) {
              const retryAfterSeconds = Math.max(
                1,
                Math.ceil((result.resetAt - Date.now()) / 1000)
              );

              call.sendStatus({
                code: grpc.status.RESOURCE_EXHAUSTED,
                details: `Rate limit exceeded for ${methodPath}. Retry after ${retryAfterSeconds} second(s).`
              });
              return;
            }

            nextMetadata(metadata);
          } catch (error) {
            console.error("Rate-limit interceptor failed:", error);
            call.sendStatus({
              code: grpc.status.INTERNAL,
              details: "Rate-limit check failed."
            });
          }
        }
      });
    }
  });
};
