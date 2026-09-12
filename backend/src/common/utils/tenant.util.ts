import { Types } from 'mongoose';
import { ForbiddenAppException } from '../exceptions/app.exception';

// Convention enforced across every service: any document fetched by id that
// carries an `agency` field MUST be checked against the caller's agency
// before it is returned or mutated. This closes the cross-tenant IDOR class
// of bugs found in the old backend (customers/:id, order assignment, etc.)
export function assertSameAgency(
  documentAgencyId: Types.ObjectId | string | null | undefined,
  callerAgencyId: Types.ObjectId | string | null | undefined,
  code = 'CROSS_TENANT_ACCESS_DENIED',
): void {
  if (!documentAgencyId || !callerAgencyId || documentAgencyId.toString() !== callerAgencyId.toString()) {
    throw new ForbiddenAppException(code, 'You do not have access to this resource.');
  }
}
