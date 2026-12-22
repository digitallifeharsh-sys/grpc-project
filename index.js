import 'dotenv/config';
import { closeDatabaseConnections, testDatabaseConnections } from './config/database.js';
import { startGrpcServer } from './grpc/studentGrpcServer.js';

let grpcServer;
let isShuttingDown = false;

const shutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`${signal} received. Shutting down gRPC server...`);

  if (!grpcServer) {
    await closeDatabaseConnections();
    process.exit(0);
  }

  const forceTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out; forcing shutdown.');
    grpcServer.forceShutdown();
  }, 10_000);
  forceTimer.unref();

  grpcServer.tryShutdown(async () => {
    clearTimeout(forceTimer);
    await closeDatabaseConnections();
    process.exit(0);
  });
};

try {
  await testDatabaseConnections();
  grpcServer = await startGrpcServer();

  process.once('SIGINT', () => shutdown('SIGINT'));
  process.once('SIGTERM', () => shutdown('SIGTERM'));
} catch (error) {
  console.error('Student gRPC server startup failed:', error);
  await closeDatabaseConnections();
  process.exitCode = 1;
}
