import pool from '../config/database.js';

export const createStudentTable = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS students (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(190) NOT NULL UNIQUE,
      course VARCHAR(120) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  console.log('Students table ready');
};

const normalizeStudent = (student) => ({
  id: Number(student.id),
  name: student.name,
  email: student.email,
  course: student.course,
  createdAt: student.created_at?.toISOString?.() || String(student.created_at || ''),
  updatedAt: student.updated_at?.toISOString?.() || String(student.updated_at || '')
});

export const createStudent = async ({ name, email, course }) => {
  const [result] = await pool.execute(
    'INSERT INTO students (name, email, course) VALUES (?, ?, ?)',
    [name, email, course]
  );

  return getStudentById(result.insertId);
};

export const getStudentById = async (id) => {
  const [rows] = await pool.execute(
    'SELECT id, name, email, course, created_at, updated_at FROM students WHERE id = ? LIMIT 1',
    [id]
  );

  return rows[0] ? normalizeStudent(rows[0]) : null;
};

export const getAllStudents = async () => {
  const [rows] = await pool.execute(
    'SELECT id, name, email, course, created_at, updated_at FROM students ORDER BY id DESC'
  );

  return rows.map(normalizeStudent);
};

export const updateStudent = async ({ id, name, email, course }) => {
  const [result] = await pool.execute(
    'UPDATE students SET name = ?, email = ?, course = ? WHERE id = ?',
    [name, email, course, id]
  );

  if (!result.affectedRows) return null;
  return getStudentById(id);
};

export const deleteStudent = async (id) => {
  const [result] = await pool.execute(
    'DELETE FROM students WHERE id = ?',
    [id]
  );

  return result.affectedRows > 0;
};
