import { Types } from 'mongoose';
import { Role } from '../enums/role.enum';

// Shape attached to req.user by JwtStrategy after token verification.
export interface AuthenticatedUser {
  userId: Types.ObjectId | string;
  role: Role;
  agencyId: Types.ObjectId | string | null; // null for PLATFORM_ADMIN
  email: string;
}
