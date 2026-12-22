const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateStudent = (input = {}) => {
  if (!input || typeof input !== 'object') {
    return 'Name, email and course are required.';
  }

  const { name, email, course } = input;
  if ([name, email, course].some((value) => typeof value !== 'string' || !value.trim())) {
    return 'Name, email and course are required.';
  }

  if (!emailPattern.test(email.trim())) {
    return 'A valid email address is required.';
  }

  if (name.trim().length > 120 || email.trim().length > 190 || course.trim().length > 120) {
    return 'Name, email or course exceeds the allowed length.';
  }

  return null;
};
