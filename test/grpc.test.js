import test from 'node:test';
import assert from 'node:assert/strict';
import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';
import { fileURLToPath } from 'node:url';
import { createRateLimitInterceptor } from '../interceptors/rateLimitInterceptor.js';

const protoPath = fileURLToPath(new URL('../proto/student.proto', import.meta.url));
const definition = protoLoader.loadSync(protoPath, {
  keepCase: false,
  longs: Number,
  enums: String,
  defaults: true,
  oneofs: true
});
const studentProto = grpc.loadPackageDefinition(definition).student;

const makeMetadata = (clientId) => {
  const metadata = new grpc.Metadata();
  if (clientId) metadata.set('x-client-id', clientId);
  return metadata;
};

const invokeCreateStudent = (client, metadata) => new Promise((resolve, reject) => {
  client.createStudent({
    name: 'Test Student',
    email: `test-${Date.now()}-${Math.random()}@example.com`,
    course: 'BCA'
  }, metadata || new grpc.Metadata(), (error, response) => {
    if (error) reject(error);
    else resolve(response);
  });
});

test('gRPC server interceptor enforces metadata and per-client request limits', async () => {
  let handlerCalls = 0;
  const server = new grpc.Server({
    interceptors: [createRateLimitInterceptor({ logDecision: async () => {} })]
  });

  server.addService(studentProto.StudentService.service, {
    createStudent: (call, callback) => {
      handlerCalls += 1;
      callback(null, {
        id: handlerCalls,
        name: call.request.name,
        email: call.request.email,
        course: call.request.course,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
    },
    getStudent: (_call, callback) => callback(null, {}),
    getAllStudents: (_call, callback) => callback(null, { students: [] }),
    updateStudent: (_call, callback) => callback(null, {}),
    deleteStudent: (_call, callback) => callback(null, { success: true })
  });

  const address = await new Promise((resolve, reject) => {
    server.bindAsync('127.0.0.1:0', grpc.ServerCredentials.createInsecure(), (error, port) => {
      if (error) reject(error);
      else resolve(`127.0.0.1:${port}`);
    });
  });

  const client = new studentProto.StudentService(address, grpc.credentials.createInsecure());
  const clientId = `grpc-test-${process.pid}`;

  try {
    await assert.rejects(
      invokeCreateStudent(client),
      (error) => error.code === grpc.status.UNAUTHENTICATED
    );

    for (let request = 1; request <= 10; request += 1) {
      await invokeCreateStudent(client, makeMetadata(clientId));
    }

    await assert.rejects(
      invokeCreateStudent(client, makeMetadata(clientId)),
      (error) => error.code === grpc.status.RESOURCE_EXHAUSTED
    );

    assert.equal(handlerCalls, 10);
  } finally {
    client.close();
    server.forceShutdown();
  }
});
