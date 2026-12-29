/**
 * @file teamPermissions.controller.ts
 * @description Thin Admin-only `onCall` handlers for Team & Permissions RBAC.
 */

import { HttpsError, onCall } from "firebase-functions/v2/https";
import {
  DEFAULT_CALLABLE_OPTIONS,
  requireActiveCaller,
  requireRole,
} from "../utils/callable";
import {
  validateCreateStaffAccountInput,
  validateDeleteStaffRoleInput,
  validateSaveStaffRoleInput,
  validateUpdateStaffAccountInput,
} from "../validators/teamPermissions.validator";
import {
  createStaffAccount,
  deleteStaffRole,
  listTeamAndPermissions,
  saveStaffRole,
  updateStaffAccountPermissions,
} from "../services/teamPermissions.service";

export const listTeamAndPermissionsCallable = onCall(
  DEFAULT_CALLABLE_OPTIONS,
  async (request) => {
    const caller = await requireActiveCaller(request);
    requireRole(caller, "admin");
    return listTeamAndPermissions();
  }
);

export const saveStaffRoleCallable = onCall(
  DEFAULT_CALLABLE_OPTIONS,
  async (request) => {
    const caller = await requireActiveCaller(request);
    requireRole(caller, "admin");

    const parsed = validateSaveStaffRoleInput(request.data);
    if (!parsed.ok) {
      throw new HttpsError("invalid-argument", parsed.message);
    }
    return saveStaffRole(caller.uid, parsed.data);
  }
);

export const deleteStaffRoleCallable = onCall(
  DEFAULT_CALLABLE_OPTIONS,
  async (request) => {
    const caller = await requireActiveCaller(request);
    requireRole(caller, "admin");

    const parsed = validateDeleteStaffRoleInput(request.data);
    if (!parsed.ok) {
      throw new HttpsError("invalid-argument", parsed.message);
    }
    return deleteStaffRole(caller.uid, parsed.data.roleId);
  }
);

export const createStaffAccountCallable = onCall(
  DEFAULT_CALLABLE_OPTIONS,
  async (request) => {
    const caller = await requireActiveCaller(request);
    requireRole(caller, "admin");

    const parsed = validateCreateStaffAccountInput(request.data);
    if (!parsed.ok) {
      throw new HttpsError("invalid-argument", parsed.message);
    }
    return createStaffAccount(caller.uid, parsed.data);
  }
);

export const updateStaffAccountPermissionsCallable = onCall(
  DEFAULT_CALLABLE_OPTIONS,
  async (request) => {
    const caller = await requireActiveCaller(request);
    requireRole(caller, "admin");

    const parsed = validateUpdateStaffAccountInput(request.data);
    if (!parsed.ok) {
      throw new HttpsError("invalid-argument", parsed.message);
    }
    return updateStaffAccountPermissions(caller.uid, parsed.data);
  }
);
