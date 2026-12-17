import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { studentServiceHandlers } from '../services/studentService.js';
import { rateLimitInterceptor } from '../interceptors/rateLimitInterceptor.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const protoPath = path.join(__dirname, '../proto/student.proto');

const packageDefinition = protoLoader.loadSync(protoPath, {
  keepCase: false,
  longs: Number,
  enums: String,
  defaults: true,
  oneofs: true
});

const studentProto = grpc.loadPackageDefinition(packageDefinition).student;

export const startGrpcServer = (port = Number(process.env.GRPC_PORT || 50051)) => {
  const server = new grpc.Server({
    interceptors: [rateLimitInterceptor]
  });

  server.addService(studentProto.StudentService.service, studentServiceHandlers);

  return new Promise((resolve, reject) => {
    server.bindAsync(
      `${process.env.GRPC_HOST || '127.0.0.1'}:${port}`,
      grpc.ServerCredentials.createInsecure(),
      (error, boundPort) => {
        if (error) return reject(error);

        server.start();
        console.log(`Student Management gRPC Server running on port ${boundPort}`);
        resolve(server);
      }
    );
  });
};
