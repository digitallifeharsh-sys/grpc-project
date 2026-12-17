import 'dotenv/config';
import { testConnection } from './config/database.js';
import { createStudentTable } from './models/studentModel.js';
import { createRateLimitTable } from './models/rateLimitModel.js';
import { startGrpcServer } from './grpc/studentGrpcServer.js';

try {
  await testConnection();
  await createStudentTable();
  await createRateLimitTable();
  await startGrpcServer();
} catch (error) {
  console.error('Student gRPC server startup failed:', error);
  process.exit(1);
}
