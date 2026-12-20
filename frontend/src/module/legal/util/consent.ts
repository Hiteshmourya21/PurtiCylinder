import { LEGAL_VERSION } from "@/constant/legal";
import type { User } from "@/types";

export function hasAgreedToLegal(user: User | null): boolean {
  return user?.legalConsent?.version === LEGAL_VERSION;
}
