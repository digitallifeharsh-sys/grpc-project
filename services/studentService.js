import grpc from '@grpc/grpc-js';
import {
  createStudent as insertStudent,
  getStudentById,
  getAllStudents as fetchAllStudents,
  updateStudent as saveStudent,
  deleteStudent as removeStudent
} from '../models/studentModel.js';

const validateStudent = ({ name, email, course }) => {
  if (!name?.trim() || !email?.trim() || !course?.trim()) {
    return 'Name, email and course are required.';
  }

  const emailPattern = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
  if (!emailPattern.test(email.trim())) return 'A valid email address is required.';

  return null;
};

const isDuplicateEmail = (error) => error.code === 'ER_DUP_ENTRY';

const createStudent = async (call, callback) => {
  const input = call.request;
  const validationError = validateStudent(input);

  if (validationError) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, details: validationError });
  }

  try {
    const student = await insertStudent({
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      course: input.course.trim()
    });

    callback(null, student);
  } catch (error) {
    callback({
      code: isDuplicateEmail(error) ? grpc.status.ALREADY_EXISTS : grpc.status.INTERNAL,
      details: isDuplicateEmail(error) ? 'A student with this email already exists.' : 'Could not create student.'
    });
  }
};

const getStudent = async (call, callback) => {
  const id = Number(call.request.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, details: 'A valid student id is required.' });
  }

  try {
    const student = await getStudentById(id);

    if (!student) {
      return callback({ code: grpc.status.NOT_FOUND, details: 'Student not found.' });
    }

    callback(null, student);
  } catch {
    callback({ code: grpc.status.INTERNAL, details: 'Could not fetch student.' });
  }
};

const getAllStudents = async (call, callback) => {
  try {
    const students = await fetchAllStudents();
    callback(null, { students });
  } catch {
    callback({ code: grpc.status.INTERNAL, details: 'Could not fetch students.' });
  }
};

const updateStudent = async (call, callback) => {
  const input = call.request;
  const id = Number(input.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, details: 'A valid student id is required.' });
  }

  const validationError = validateStudent(input);
  if (validationError) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, details: validationError });
  }

  try {
    const student = await saveStudent({
      id,
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      course: input.course.trim()
    });

    if (!student) {
      return callback({ code: grpc.status.NOT_FOUND, details: 'Student not found.' });
    }

    callback(null, student);
  } catch (error) {
    callback({
      code: isDuplicateEmail(error) ? grpc.status.ALREADY_EXISTS : grpc.status.INTERNAL,
      details: isDuplicateEmail(error) ? 'Another student already uses this email.' : 'Could not update student.'
    });
  }
};

const deleteStudent = async (call, callback) => {
  const id = Number(call.request.id);

  if (!Number.isSafeInteger(id) || id < 1) {
    return callback({ code: grpc.status.INVALID_ARGUMENT, details: 'A valid student id is required.' });
  }

  try {
    const deleted = await removeStudent(id);

    if (!deleted) {
      return callback({ code: grpc.status.NOT_FOUND, details: 'Student not found.' });
    }

    callback(null, { success: true, message: 'Student deleted successfully.' });
  } catch {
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
