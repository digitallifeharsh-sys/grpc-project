import grpc from '@grpc/grpc-js';
import {
  createStudent as insertStudent,
  getStudentById,
  getAllStudents as fetchAllStudents,
  updateStudent as saveStudent,
  deleteStudent as removeStudent
} from '../models/studentModel.js';
import { validateStudent } from '../validators/studentValidator.js';

const invalidId = () => ({
  code: grpc.status.INVALID_ARGUMENT,
  details: 'A valid student id is required.'
});

const isDuplicateEmail = (error) => error?.code === 'ER_DUP_ENTRY';

const logServiceError = (operation, error) => {
  console.error(`Student ${operation} failed:`, error);
};

const createStudent = async (call, callback) => {
  const input = call.request;
  const validationError = validateStudent(input);

  if (validationError) {
    callback({ code: grpc.status.INVALID_ARGUMENT, details: validationError });
    return;
  }

  try {
    const student = await insertStudent({
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      course: input.course.trim()
    });

    callback(null, student);
  } catch (error) {
    logServiceError('creation', error);
    callback({
      code: isDuplicateEmail(error) ? grpc.status.ALREADY_EXISTS : grpc.status.INTERNAL,
      details: isDuplicateEmail(error)
        ? 'A student with this email already exists.'
        : 'Could not create student.'
    });
  }
};

const getStudent = async (call, callback) => {
  const id = Number(call.request.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    callback(invalidId());
    return;
  }

  try {
    const student = await getStudentById(id);

    if (!student) {
      callback({ code: grpc.status.NOT_FOUND, details: 'Student not found.' });
      return;
    }

    callback(null, student);
  } catch (error) {
    logServiceError('fetch by id', error);
    callback({ code: grpc.status.INTERNAL, details: 'Could not fetch student.' });
  }
};

const getAllStudents = async (_call, callback) => {
  try {
    const students = await fetchAllStudents();
    callback(null, { students });
  } catch (error) {
    logServiceError('list', error);
    callback({ code: grpc.status.INTERNAL, details: 'Could not fetch students.' });
  }
};

const updateStudent = async (call, callback) => {
  const input = call.request;
  const id = Number(input.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    callback(invalidId());
    return;
  }

  const validationError = validateStudent(input);
  if (validationError) {
    callback({ code: grpc.status.INVALID_ARGUMENT, details: validationError });
    return;
  }

  try {
    const student = await saveStudent({
      id,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      course: input.course.trim()
    });

    if (!student) {
      callback({ code: grpc.status.NOT_FOUND, details: 'Student not found.' });
      return;
    }

    callback(null, student);
  } catch (error) {
    logServiceError('update', error);
    callback({
      code: isDuplicateEmail(error) ? grpc.status.ALREADY_EXISTS : grpc.status.INTERNAL,
      details: isDuplicateEmail(error)
        ? 'Another student already uses this email.'
        : 'Could not update student.'
    });
  }
};

const deleteStudent = async (call, callback) => {
  const id = Number(call.request.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    callback(invalidId());
    return;
  }

  try {
    const deleted = await removeStudent(id);

    if (!deleted) {
      callback({ code: grpc.status.NOT_FOUND, details: 'Student not found.' });
      return;
    }

    callback(null, { success: true, message: 'Student deleted successfully.' });
  } catch (error) {
    logServiceError('delete', error);
    callback({ code: grpc.status.INTERNAL, details: 'Could not delete student.' });
  }
};

export const studentServiceHandlers = {
  createStudent,
  getStudent,
  getAllStudents,
  updateStudent,
  deleteStudent
};
