const minute = 60_000;

const methodPolicies = {
  '/student.StudentService/CreateStudent': {
    default: { algorithm: 'fixed-window', limit: 10, windowMs: minute },
    clients: {
      'client-A': { algorithm: 'fixed-window', limit: 10, windowMs: minute },
      'client-B': { algorithm: 'sliding-window', limit: 5, windowMs: minute }
    }
  },
  '/student.StudentService/GetStudent': {
    default: { algorithm: 'sliding-window', limit: 30, windowMs: minute },
    clients: {
      'client-A': { algorithm: 'sliding-window', limit: 30, windowMs: minute },
      'client-B': { algorithm: 'fixed-window', limit: 20, windowMs: minute }
    }
  },
  '/student.StudentService/GetAllStudents': {
    default: { algorithm: 'token-bucket', limit: 20, refillPerSecond: 1 },
    clients: {
      'client-A': { algorithm: 'token-bucket', limit: 20, refillPerSecond: 1 },
      'client-B': { algorithm: 'token-bucket', limit: 10, refillPerSecond: 0.5 }
    }
  },
  '/student.StudentService/UpdateStudent': {
    default: { algorithm: 'fixed-window', limit: 10, windowMs: minute },
    clients: {
      'client-A': { algorithm: 'fixed-window', limit: 10, windowMs: minute },
      'client-B': { algorithm: 'sliding-window', limit: 5, windowMs: minute }
    }
  },
  '/student.StudentService/DeleteStudent': {
    default: { algorithm: 'fixed-window', limit: 3, windowMs: minute },
    clients: {
      'client-A': { algorithm: 'fixed-window', limit: 3, windowMs: minute },
      'client-B': { algorithm: 'fixed-window', limit: 2, windowMs: minute }
    }
  }
};

export const getRateLimitPolicy = (clientId, methodPath) => {
  const methodPolicy = methodPolicies[methodPath];
  if (!methodPolicy) return null;

  return methodPolicy.clients[clientId] || methodPolicy.default;
};
