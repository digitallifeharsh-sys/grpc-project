import { executePrimary, executeRead } from '../config/database.js';

const studentFields = `
  id,
  name,
  email,
  course,
  created_at,
  updated_at
`;

const normalizeDate = (value) => {
  if (!value) return '';

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
};

const normalizeStudent = (student) => ({
  id: Number(student.id),
  name: student.name,
  email: student.email,
  course: student.course,
  createdAt: normalizeDate(student.created_at),
  updatedAt: normalizeDate(student.updated_at)
});

const getStudentByIdFromPrimary = async (id) => {
  const [rows] = await executePrimary(
    `SELECT ${studentFields} FROM students WHERE id = ? LIMIT 1`,
    [id]
  );

  return rows[0] ? normalizeStudent(rows[0]) : null;
};

export const createStudent = async ({ name, email, course }) => {
  const [result] = await executePrimary(
    'INSERT INTO students (name, email, course) VALUES (?, ?, ?)',
    [name, email, course]
  );

  // Read-after-write goes to Primary so replication lag cannot hide the new row.
  return getStudentByIdFromPrimary(result.insertId);
};

export const getStudentById = async (id) => {
  const [rows] = await executeRead(
    `SELECT ${studentFields} FROM students WHERE id = ? LIMIT 1`,
    [id]
  );

  return rows[0] ? normalizeStudent(rows[0]) : null;
};

export const getAllStudents = async () => {
  const [rows] = await executeRead(
    `SELECT ${studentFields} FROM students ORDER BY id DESC`
  );

  return rows.map(normalizeStudent);
};

export const updateStudent = async ({ id, name, email, course }) => {
  await executePrimary(
    'UPDATE students SET name = ?, email = ?, course = ? WHERE id = ?',
    [name, email, course, id]
  );

  // Do not use affectedRows here: MySQL can return 0 when values are unchanged.
  return getStudentByIdFromPrimary(id);
};

export const deleteStudent = async (id) => {
  const [result] = await executePrimary(
    'DELETE FROM students WHERE id = ?',
    [id]
  );

  return result.affectedRows > 0;
};
