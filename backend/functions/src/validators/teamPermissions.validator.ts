/**
 * @file teamPermissions.validator.ts
 * @description Strict input validation & sanitization for Admin Team & Permissions callables.
 */

import {
  ALL_PERMISSION_ACTIONS,
  ALL_PERMISSION_AREAS,
  ClientVisibilityScope,
  CustomPermissionOverrides,
  PermissionAction,
  PermissionArea,
  PermissionMatrix,
  createEmptyPermissionMatrix,
  createFullPermissionMatrix,
} from "../models/teamPermissions.types";

export interface ValidationFailure {
  ok: false;
  message: string;
}

export interface ValidationSuccess<T> {
  ok: true;
  data: T;
}

export type ValidationOutcome<T> = ValidationSuccess<T> | ValidationFailure;

export interface SaveStaffRoleInput {
  id?: string;
  name: string;
  nameAr?: string;
  copyFromRoleId?: string;
  clientScope: ClientVisibilityScope;
  permissions?: PermissionMatrix;
}

export interface DeleteStaffRoleInput {
  roleId: string;
}

export interface CreateStaffAccountInput {
  firstName: string;
  lastName: string;
  email: string;
  roleId: string;
  clientScope: ClientVisibilityScope;
  assignedClientIds: string[];
  lang: "en" | "ar";
}

export interface UpdateStaffAccountInput {
  uid: string;
  staffRoleId?: string;
  clientScope?: ClientVisibilityScope;
  assignedClientIds?: string[];
  customPermissions?: CustomPermissionOverrides;
  resetToRole?: boolean;
  status?: "approved" | "suspended";
}

const AREA_SET = new Set<string>(ALL_PERMISSION_AREAS);
const ACTION_SET = new Set<string>(ALL_PERMISSION_ACTIONS);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function slugifyRoleId(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return base || `role_${Date.now()}`;
}

export function sanitizePermissionMatrix(
  raw: unknown,
  roleId?: string
): PermissionMatrix {
  if (roleId === "admin") {
    return createFullPermissionMatrix();
  }

  const matrix = createEmptyPermissionMatrix();
  if (!raw || typeof raw !== "object") {
    return matrix;
  }

  const source = raw as Record<string, unknown>;
  for (const area of ALL_PERMISSION_AREAS) {
    // Team & permissions is strictly Admin-only for all non-admin roles.
    if (area === "team_permissions") {
      continue;
    }
    const row = source[area];
    if (!row || typeof row !== "object") continue;
    const rowRec = row as Record<string, unknown>;
    for (const action of ALL_PERMISSION_ACTIONS) {
      matrix[area][action] = Boolean(rowRec[action]);
    }
  }

  return matrix;
}

export function sanitizeCustomOverrides(
  raw: unknown,
  isAdminRole: boolean
): CustomPermissionOverrides {
  if (isAdminRole || !raw || typeof raw !== "object") {
    return {};
  }

  const result: CustomPermissionOverrides = {};
  const source = raw as Record<string, unknown>;

  for (const [areaKey, rowVal] of Object.entries(source)) {
    if (!AREA_SET.has(areaKey)) continue;
    const area = areaKey as PermissionArea;
    // Never allow custom override to grant Team & permissions to non-admin accounts.
    if (area === "team_permissions") continue;
    if (!rowVal || typeof rowVal !== "object") continue;

    const cleanRow: Partial<Record<PermissionAction, boolean>> = {};
    for (const [actionKey, flag] of Object.entries(
      rowVal as Record<string, unknown>
    )) {
      if (!ACTION_SET.has(actionKey)) continue;
      if (typeof flag === "boolean") {
        cleanRow[actionKey as PermissionAction] = flag;
      }
    }

    if (Object.keys(cleanRow).length > 0) {
      result[area] = cleanRow;
    }
  }

  return result;
}

function sanitizeClientIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

export function validateSaveStaffRoleInput(
  raw: unknown
): ValidationOutcome<SaveStaffRoleInput> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Invalid role payload." };
  }
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === "string" ? obj.name.trim() : "";
  if (name.length < 2 || name.length > 60) {
    return {
      ok: false,
      message: "Role name must be between 2 and 60 characters.",
    };
  }

  const id =
    typeof obj.id === "string" && obj.id.trim()
      ? obj.id.trim().toLowerCase()
      : undefined;
  const nameAr =
    typeof obj.nameAr === "string" && obj.nameAr.trim()
      ? obj.nameAr.trim().slice(0, 60)
      : undefined;
  const copyFromRoleId =
    typeof obj.copyFromRoleId === "string" && obj.copyFromRoleId.trim()
      ? obj.copyFromRoleId.trim().toLowerCase()
      : undefined;
  const clientScope: ClientVisibilityScope =
    obj.clientScope === "assigned" ? "assigned" : "all";

  const permissions = obj.permissions
    ? sanitizePermissionMatrix(obj.permissions, id)
    : undefined;

  return {
    ok: true,
    data: {
      ...(id ? { id } : {}),
      name,
      ...(nameAr ? { nameAr } : {}),
      ...(copyFromRoleId ? { copyFromRoleId } : {}),
      clientScope,
      ...(permissions ? { permissions } : {}),
    },
  };
}

export function validateDeleteStaffRoleInput(
  raw: unknown
): ValidationOutcome<DeleteStaffRoleInput> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Invalid delete role payload." };
  }
  const obj = raw as Record<string, unknown>;
  const roleId =
    typeof obj.roleId === "string" ? obj.roleId.trim().toLowerCase() : "";
  if (!roleId) {
    return { ok: false, message: "Role ID is required." };
  }
  if (roleId === "admin" || roleId === "operations") {
    return {
      ok: false,
      message: "System roles (Admin and Operations) cannot be deleted.",
    };
  }
  return { ok: true, data: { roleId } };
}

export function validateCreateStaffAccountInput(
  raw: unknown
): ValidationOutcome<CreateStaffAccountInput> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Invalid account payload." };
  }
  const obj = raw as Record<string, unknown>;
  const firstName =
    typeof obj.firstName === "string" ? obj.firstName.trim() : "";
  const lastName = typeof obj.lastName === "string" ? obj.lastName.trim() : "";
  const email =
    typeof obj.email === "string" ? obj.email.trim().toLowerCase() : "";
  const roleId =
    typeof obj.roleId === "string" ? obj.roleId.trim().toLowerCase() : "";

  if (!firstName) {
    return { ok: false, message: "First name is required." };
  }
  if (!lastName) {
    return { ok: false, message: "Last name is required." };
  }
  if (!email || !EMAIL_REGEX.test(email)) {
    return { ok: false, message: "A valid work email address is required." };
  }
  if (!roleId) {
    return { ok: false, message: "A role must be selected." };
  }

  const clientScope: ClientVisibilityScope =
    obj.clientScope === "assigned" ? "assigned" : "all";
  const assignedClientIds =
    clientScope === "assigned" ? sanitizeClientIds(obj.assignedClientIds) : [];
  const lang: "en" | "ar" = obj.lang === "ar" ? "ar" : "en";

  return {
    ok: true,
    data: {
      firstName,
      lastName,
      email,
      roleId,
      clientScope,
      assignedClientIds,
      lang,
    },
  };
}

export function validateUpdateStaffAccountInput(
  raw: unknown
): ValidationOutcome<UpdateStaffAccountInput> {
  if (!raw || typeof raw !== "object") {
    return { ok: false, message: "Invalid account update payload." };
  }
  const obj = raw as Record<string, unknown>;
  const uid = typeof obj.uid === "string" ? obj.uid.trim() : "";
  if (!uid) {
    return { ok: false, message: "Target account UID is required." };
  }

  const staffRoleId =
    typeof obj.staffRoleId === "string" && obj.staffRoleId.trim()
      ? obj.staffRoleId.trim().toLowerCase()
      : undefined;

  const clientScope =
    obj.clientScope === "all" || obj.clientScope === "assigned"
      ? obj.clientScope
      : undefined;

  const assignedClientIds =
    obj.assignedClientIds !== undefined
      ? sanitizeClientIds(obj.assignedClientIds)
      : undefined;

  const resetToRole = obj.resetToRole === true;

  let status: "approved" | "suspended" | undefined;
  if (obj.status !== undefined) {
    if (obj.status !== "approved" && obj.status !== "suspended") {
      return {
        ok: false,
        message: "Account status must be 'approved' or 'suspended'.",
      };
    }
    status = obj.status;
  }

  const isAdminRole = staffRoleId === "admin";
  const customPermissions =
    !resetToRole && obj.customPermissions !== undefined
      ? sanitizeCustomOverrides(obj.customPermissions, isAdminRole)
      : undefined;

  return {
    ok: true,
    data: {
      uid,
      ...(staffRoleId ? { staffRoleId } : {}),
      ...(clientScope ? { clientScope } : {}),
      ...(assignedClientIds !== undefined ? { assignedClientIds } : {}),
      ...(customPermissions !== undefined ? { customPermissions } : {}),
      ...(resetToRole ? { resetToRole: true } : {}),
      ...(status ? { status } : {}),
    },
  };
}
