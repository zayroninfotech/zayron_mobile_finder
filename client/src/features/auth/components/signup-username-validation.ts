const ALLOWED_USERNAME_CHARS = /^[a-z0-9._$]+$/;
const START_WORD_OR_UNDERSCORE = /^[a-z_]/;
const TRAILING_SPECIAL_SYMBOL = /[.$]$/;
const UPPERCASE_CHAR = /[A-Z]/;

/**
 * Pure format & anti-spoof validation for signup usernames (no DB/network query):
 * - 5 to 30 characters
 * - Lowercase only
 * - Only lowercase letters, digits, '.', '$', or '_'
 * - Must start with lowercase letter or underscore ('_') — no leading special symbol
 * - Cannot end with '.' or '$'
 * - At least 3 alphabetic characters ('a'-'z') required
 */
export function signupUsernameMessage(rawValue: string): string {
  const username = rawValue.trim();
  if (username.length < 5) {
    return 'Username must contain at least 5 characters.';
  }
  if (username.length > 30) {
    return 'Username cannot exceed 30 characters.';
  }
  if (UPPERCASE_CHAR.test(username)) {
    return 'Only lowercase letters are allowed.';
  }
  if (!ALLOWED_USERNAME_CHARS.test(username)) {
    return 'Use only lowercase letters, numbers, ".", "$" or "_".';
  }
  if (!START_WORD_OR_UNDERSCORE.test(username)) {
    return 'Username can only start with lowercase letters or underscore (_).';
  }
  if (TRAILING_SPECIAL_SYMBOL.test(username)) {
    return 'Username cannot end with "." or "$".';
  }
  const alphaCount = (username.match(/[a-z]/g) ?? []).length;
  if (alphaCount < 3) {
    return 'Minimum 3 alphabets are required.';
  }
  return '';
}
