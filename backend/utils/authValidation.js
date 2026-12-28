function validEmail(email) {
  return typeof email === 'string' && email.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validPassword(password) {
  // bcrypt uses at most 72 bytes; reject oversized UTF-8 passwords before hashing.
  return typeof password === 'string' && [...password].length >= 8
    && password.trim().length > 0 && Buffer.byteLength(password, 'utf8') <= 72;
}

function validateAccountInput(input, allowedRoles = ['parent', 'tutor']) {
  if (typeof input.name !== 'string' || input.name.trim().length < 2 || input.name.trim().length > 80) {
    return 'Enter a full name between 2 and 80 characters.';
  }
  if (!validEmail(input.email)) return 'Enter a valid email address.';
  if (!validPassword(input.password)) return 'Use a password with at least 8 characters and at most 72 UTF-8 bytes.';
  if (!allowedRoles.includes(input.role)) return 'Choose a parent or tutor account.';
  return null;
}

module.exports = { validEmail, validPassword, validateAccountInput };
