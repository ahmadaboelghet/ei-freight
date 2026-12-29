/**
 * @file src/services/teamPermissionsService.ts
 * @description Lazy Firebase Cloud Functions v2 client adapter for Admin Team & Permissions.
 *              Strictly used inside AdminDashboard (never imported by landing page).
 */

import { httpsCallable } from "firebase/functions";
import { functions } from "../config/firebase";
import {
  ClientVisibilityScope,
  CustomPermissionOverrides,
  PermissionMatrix,
  StaffAccountRecord,
  StaffRoleRecord,
} from "../types/teamPermissions";

export async function fetchTeamAndPermissions(): Promise<{
  roles: StaffRoleRecord[];
  accounts: StaffAccountRecord[];
}> {
  const fn = httpsCallable<
    undefined,
    { roles: StaffRoleRecord[]; accounts: StaffAccountRecord[] }
  >(functions, "listTeamAndPermissions");
  const res = await fn();
  return res.data;
}

export async function saveStaffRoleApi(payload: {
  id?: string;
  name: string;
  nameAr?: string;
  copyFromRoleId?: string;
  clientScope: ClientVisibilityScope;
  permissions?: PermissionMatrix;
}): Promise<StaffRoleRecord> {
  const fn = httpsCallable<typeof payload, StaffRoleRecord>(
    functions,
    "saveStaffRole"
  );
  const res = await fn(payload);
  return res.data;
}

export async function deleteStaffRoleApi(
  roleId: string
): Promise<{ deletedRoleId: string }> {
  const fn = httpsCallable<{ roleId: string }, { deletedRoleId: string }>(
    functions,
    "deleteStaffRole"
  );
  const res = await fn({ roleId });
  return res.data;
}

export async function createStaffAccountApi(payload: {
  firstName: string;
  lastName: string;
  email: string;
  roleId: string;
  clientScope: ClientVisibilityScope;
  assignedClientIds: string[];
  lang: "en" | "ar";
}): Promise<{
  account: StaffAccountRecord;
  passwordSetupLink: string | null;
}> {
  const fn = httpsCallable<
    typeof payload,
    { account: StaffAccountRecord; passwordSetupLink: string | null }
  >(functions, "createStaffAccount");
  const res = await fn(payload);
  return res.data;
}

export async function updateStaffAccountPermissionsApi(payload: {
  uid: string;
  staffRoleId?: string;
  clientScope?: ClientVisibilityScope;
  assignedClientIds?: string[];
  customPermissions?: CustomPermissionOverrides;
  resetToRole?: boolean;
  status?: "approved" | "suspended";
}): Promise<StaffAccountRecord> {
  const fn = httpsCallable<typeof payload, StaffAccountRecord>(
    functions,
    "updateStaffAccountPermissions"
  );
  const res = await fn(payload);
  return res.data;
}
