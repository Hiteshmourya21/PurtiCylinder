import { useCallback } from "react";
import { useAppSelector } from "@/redux/hooks";
import type { ManagerPermissionKey } from "@/types";

/** True for the owner, and for a manager who was given this permission. The backend checks it again. */
export function useManagerCan() {
  const user = useAppSelector((state) => state.adminUser.user);
  return useCallback(
    (permission: ManagerPermissionKey) =>
      user?.role !== "manager" || !!user.managerPermissions?.[permission]?.enabled,
    [user],
  );
}
