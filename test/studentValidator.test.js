import test from 'node:test';
import assert from 'node:assert/strict';
import { validateStudent } from '../validators/studentValidator.js';

test('student validator accepts normalized student fields', () => {
  assert.equal(validateStudent({
    name: 'Aman Kumar',
    email: 'aman@example.com',
    course: 'BCA'
  }), null);
});

test('student validator rejects missing, malformed and oversized values', () => {
  assert.equal(validateStudent({ name: '', email: 'aman@example.com', course: 'BCA' }), 'Name, email and course are required.');
  assert.equal(validateStudent({ name: 'Aman', email: 'not-an-email', course: 'BCA' }), 'A valid email address is required.');
  assert.equal(validateStudent({ name: 'A'.repeat(121), email: 'aman@example.com', course: 'BCA' }), 'Name, email or course exceeds the allowed length.');
  assert.equal(validateStudent(null), 'Name, email and course are required.');
});
