import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';
import { fileURLToPath } from 'node:url';
import { studentServiceHandlers } from '../services/studentService.js';
import { rateLimitInterceptor } from '../interceptors/rateLimitInterceptor.js';

const protoPath = fileURLToPath(new URL('../proto/student.proto', import.meta.url));

const packageDefinition = protoLoader.loadSync(protoPath, {
  keepCase: false,
  longs: Number,
  enums: String,
  defaults: true,
  oneofs: true
});

const studentProto = grpc.loadPackageDefinition(packageDefinition).student;

export const startGrpcServer = () => {
  const host = process.env.GRPC_HOST || '127.0.0.1';
  const port = Number(process.env.GRPC_PORT || 50051);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new TypeError('GRPC_PORT must be an integer between 1 and 65535.');
  }

  const server = new grpc.Server({
    interceptors: [rateLimitInterceptor]
  });

  server.addService(studentProto.StudentService.service, studentServiceHandlers);

  return new Promise((resolve, reject) => {
    server.bindAsync(
      `${host}:${port}`,
      grpc.ServerCredentials.createInsecure(),
      (error, boundPort) => {
        if (error) {
          server.forceShutdown();
          reject(error);
          return;
        }

        // bindAsync starts the grpc-js server; server.start() is not required.
        console.log(`Student Management gRPC server listening on ${host}:${boundPort}`);
        resolve(server);
      }
    );
  });
};
