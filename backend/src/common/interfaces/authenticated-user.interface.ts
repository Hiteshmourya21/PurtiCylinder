import { Role } from '../enums/role.enum';

// Shape attached to req.user by JwtStrategy after token verification.
export interface AuthenticatedUser {
  userId: string;
  role: Role;
  agencyId: string | null; // null for PLATFORM_ADMIN
  email: string;
}
