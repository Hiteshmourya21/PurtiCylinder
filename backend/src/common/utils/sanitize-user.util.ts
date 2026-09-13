// Strips fields that should never leave the server on a User document/plain
// object — used by every auth-adjacent controller response.
export function sanitizeUser(user: any) {
  const { passwordHash: _passwordHash, __v: _v, ...rest } = user.toObject ? user.toObject() : user;
  return rest;
}
