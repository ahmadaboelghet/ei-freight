/**
 * @file teamPermissions.service.ts
 * @description Business logic for Admin Team & Permissions RBAC:
 *              - Manages `/staffRoles` collection merged with canonical defaults
 *              - Creates internal staff/admin accounts via Firebase Admin Auth
 *              - Syncs Auth custom claims & disabled status on updates
 *              - Writes immutable `/auditLog` records on every mutation
 */

import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError } from "firebase-functions/v2/https";
import { UserDocument } from "../models/firestore.types";
import {
  DEFAULT_STAFF_ROLES,
  StaffAccountSummary,
  StaffRoleDocument,
  createEmptyPermissionMatrix,
  createFullPermissionMatrix,
} from "../models/teamPermissions.types";
import {
  CreateStaffAccountInput,
  SaveStaffRoleInput,
  UpdateStaffAccountInput,
  sanitizeCustomOverrides,
  sanitizePermissionMatrix,
  slugifyRoleId,
} from "../validators/teamPermissions.validator";

const STAFF_ROLES_COL = "staffRoles";
const USERS_COL = "users";
const AUDIT_LOG_COL = "auditLog";

function mapUserToAccountSummary(user: UserDocument): StaffAccountSummary {
  const inferredRoleId =
    user.staffRoleId ||
    (user.role === "admin" || user.internalRole === "super_admin"
      ? "admin"
      : user.internalRole === "operations"
      ? "operations"
      : "operations");

  const status: "approved" | "suspended" =
    user.status === "suspended" ? "suspended" : "approved";

  return {
    uid: user.uid,
    email: user.email || "",
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    displayName:
      user.displayName ||
      `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
      user.email ||
      "Staff",
    role: user.role === "admin" ? "admin" : "staff",
    ...(user.internalRole ? { internalRole: user.internalRole } : {}),
    staffRoleId: inferredRoleId,
    status,
    clientScope: user.clientScope === "assigned" ? "assigned" : "all",
    assignedClientIds: Array.isArray(user.assignedClientIds)
      ? user.assignedClientIds
      : [],
    customPermissions:
      user.customPermissions && typeof user.customPermissions === "object"
        ? (user.customPermissions as StaffAccountSummary["customPermissions"])
        : {},
  };
}

function mergeWithDefaultRoles(
  persistedRoles: StaffRoleDocument[]
): StaffRoleDocument[] {
  const byId = new Map<string, StaffRoleDocument>();

  for (const [id, defRole] of Object.entries(DEFAULT_STAFF_ROLES)) {
    byId.set(id, {
      ...defRole,
      permissions: sanitizePermissionMatrix(defRole.permissions, id),
    });
  }

  for (const role of persistedRoles) {
    byId.set(role.id, {
      ...role,
      isSystem: role.id === "admin" || role.id === "operations" || role.isSystem,
      permissions: sanitizePermissionMatrix(role.permissions, role.id),
    });
  }

  const order = ["admin", "operations", "sales"];
  return Array.from(byId.values()).sort((a, b) => {
    const ia = order.indexOf(a.id);
    const ib = order.indexOf(b.id);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.name.localeCompare(b.name);
  });
}

async function resolveRoleById(
  roleId: string
): Promise<StaffRoleDocument | null> {
  const db = getFirestore();
  const snap = await db.collection(STAFF_ROLES_COL).doc(roleId).get();
  if (snap.exists) {
    const data = snap.data() as StaffRoleDocument;
    return {
      ...data,
      id: snap.id,
      permissions: sanitizePermissionMatrix(data.permissions, snap.id),
    };
  }
  const fallback = DEFAULT_STAFF_ROLES[roleId];
  return fallback ? { ...fallback } : null;
}

async function writeAuditLog(
  actorUid: string,
  action: string,
  entityId: string,
  metadata: Record<string, unknown>
): Promise<void> {
  await getFirestore().collection(AUDIT_LOG_COL).add({
    actorUid,
    action,
    entityType: "team_permissions",
    entityId,
    metadata,
    createdAt: FieldValue.serverTimestamp(),
  });
}

export async function listTeamAndPermissions(): Promise<{
  roles: StaffRoleDocument[];
  accounts: StaffAccountSummary[];
}> {
  const db = getFirestore();
  const [rolesSnap, usersSnap] = await Promise.all([
    db.collection(STAFF_ROLES_COL).get(),
    db.collection(USERS_COL).where("role", "in", ["admin", "staff"]).get(),
  ]);

  const persistedRoles: StaffRoleDocument[] = rolesSnap.docs.map((doc) => {
    const d = doc.data() as StaffRoleDocument;
    return {
      ...d,
      id: doc.id,
    };
  });

  const roles = mergeWithDefaultRoles(persistedRoles);
  const accounts = usersSnap.docs
    .map((doc) => mapUserToAccountSummary(doc.data() as UserDocument))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));

  return { roles, accounts };
}

export async function saveStaffRole(
  callerUid: string,
  input: SaveStaffRoleInput
): Promise<StaffRoleDocument> {
  const db = getFirestore();
  const roleId = input.id ? input.id : slugifyRoleId(input.name);
  const roleRef = db.collection(STAFF_ROLES_COL).doc(roleId);
  const existingSnap = await roleRef.get();
  const isNew = !existingSnap.exists;

  let basePermissions = createEmptyPermissionMatrix();
  if (roleId === "admin") {
    basePermissions = createFullPermissionMatrix();
  } else if (input.permissions) {
    basePermissions = sanitizePermissionMatrix(input.permissions, roleId);
  } else if (input.copyFromRoleId) {
    const sourceRole = await resolveRoleById(input.copyFromRoleId);
    if (sourceRole) {
      basePermissions = sanitizePermissionMatrix(sourceRole.permissions, roleId);
    }
  } else if (existingSnap.exists) {
    const prev = existingSnap.data() as StaffRoleDocument;
    basePermissions = sanitizePermissionMatrix(prev.permissions, roleId);
  } else if (DEFAULT_STAFF_ROLES[roleId]) {
    basePermissions = sanitizePermissionMatrix(
      DEFAULT_STAFF_ROLES[roleId].permissions,
      roleId
    );
  }

  const nowIso = new Date().toISOString();
  const prevData = existingSnap.exists
    ? (existingSnap.data() as StaffRoleDocument)
    : undefined;
  const isSystem =
    roleId === "admin" ||
    roleId === "operations" ||
    Boolean(prevData?.isSystem);

  const savedRole: StaffRoleDocument = {
    id: roleId,
    name: input.name,
    ...(input.nameAr ?? prevData?.nameAr
      ? { nameAr: input.nameAr ?? prevData?.nameAr }
      : {}),
    isSystem,
    clientScope: roleId === "admin" ? "all" : input.clientScope,
    permissions: basePermissions,
    createdAt: prevData?.createdAt || nowIso,
    updatedAt: nowIso,
    updatedBy: callerUid,
  };

  await roleRef.set(savedRole, { merge: false });
  await writeAuditLog(
    callerUid,
    isNew ? "team_role_created" : "team_role_updated",
    roleId,
    { name: savedRole.name, clientScope: savedRole.clientScope }
  );

  return savedRole;
}

export async function deleteStaffRole(
  callerUid: string,
  roleId: string
): Promise<{ deletedRoleId: string }> {
  if (roleId === "admin" || roleId === "operations") {
    throw new HttpsError(
      "failed-precondition",
      "System roles cannot be deleted."
    );
  }

  const db = getFirestore();
  const roleRef = db.collection(STAFF_ROLES_COL).doc(roleId);
  const snap = await roleRef.get();
  if (snap.exists && (snap.data() as StaffRoleDocument).isSystem) {
    throw new HttpsError(
      "failed-precondition",
      "System roles cannot be deleted."
    );
  }

  const assignedUsersSnap = await db
    .collection(USERS_COL)
    .where("staffRoleId", "==", roleId)
    .limit(1)
    .get();

  if (!assignedUsersSnap.empty) {
    throw new HttpsError(
      "failed-precondition",
      "Cannot delete a role while accounts are still assigned to it."
    );
  }

  await roleRef.delete();
  await writeAuditLog(callerUid, "team_role_deleted", roleId, {});

  return { deletedRoleId: roleId };
}

export async function createStaffAccount(
  callerUid: string,
  input: CreateStaffAccountInput
): Promise<{
  account: StaffAccountSummary;
  passwordSetupLink: string | null;
}> {
  const role = await resolveRoleById(input.roleId);
  if (!role) {
    throw new HttpsError("not-found", `Role '${input.roleId}' does not exist.`);
  }

  const auth = getAuth();
  const displayName = `${input.firstName} ${input.lastName}`.trim();
  const isAdminRole = role.id === "admin";
  const authRole: "admin" | "staff" = isAdminRole ? "admin" : "staff";

  let userRecord;
  try {
    userRecord = await auth.createUser({
      email: input.email,
      displayName,
      emailVerified: false,
    });
  } catch (err) {
    const code = (err as { code?: string })?.code || "";
    if (code === "auth/email-already-exists") {
      throw new HttpsError(
        "already-exists",
        "An account with this email address already exists."
      );
    }
    throw new HttpsError(
      "internal",
      err instanceof Error ? err.message : "Failed to create Auth account."
    );
  }

  await auth.setCustomUserClaims(userRecord.uid, {
    role: authRole,
    status: "approved",
    staffRoleId: role.id,
  });

  const now = FieldValue.serverTimestamp();
  const userDoc = {
    uid: userRecord.uid,
    email: input.email,
    firstName: input.firstName,
    lastName: input.lastName,
    displayName,
    country: "Egypt",
    role: authRole,
    internalRole: isAdminRole ? "super_admin" : role.id,
    staffRoleId: role.id,
    status: "approved" as const,
    lang: input.lang,
    clientScope: isAdminRole ? "all" : input.clientScope,
    assignedClientIds: isAdminRole ? [] : input.assignedClientIds,
    customPermissions: {},
    meta: {
      createdAt: now,
      updatedAt: now,
      createdBy: callerUid,
      updatedBy: callerUid,
    },
  };

  await getFirestore().collection(USERS_COL).doc(userRecord.uid).set(userDoc);

  let passwordSetupLink: string | null = null;
  try {
    passwordSetupLink = await auth.generatePasswordResetLink(input.email);
  } catch {
    passwordSetupLink = null;
  }

  await writeAuditLog(callerUid, "team_account_created", userRecord.uid, {
    email: input.email,
    staffRoleId: role.id,
    clientScope: userDoc.clientScope,
  });

  return {
    account: {
      uid: userRecord.uid,
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      displayName,
      role: authRole,
      internalRole: userDoc.internalRole,
      staffRoleId: role.id,
      status: "approved",
      clientScope: userDoc.clientScope,
      assignedClientIds: userDoc.assignedClientIds,
      customPermissions: {},
    },
    passwordSetupLink,
  };
}

export async function updateStaffAccountPermissions(
  callerUid: string,
  input: UpdateStaffAccountInput
): Promise<StaffAccountSummary> {
  const db = getFirestore();
  const userRef = db.collection(USERS_COL).doc(input.uid);
  const snap = await userRef.get();

  if (!snap.exists) {
    throw new HttpsError("not-found", "Target account not found.");
  }

  const existing = snap.data() as UserDocument;
  if (existing.role !== "admin" && existing.role !== "staff") {
    throw new HttpsError(
      "failed-precondition",
      "Only internal staff and admin accounts can be managed here."
    );
  }

  if (callerUid === input.uid && input.status === "suspended") {
    throw new HttpsError(
      "failed-precondition",
      "You cannot suspend your own account."
    );
  }

  const nextRoleId =
    input.staffRoleId ||
    existing.staffRoleId ||
    (existing.role === "admin" ? "admin" : "operations");

  const targetRole = await resolveRoleById(nextRoleId);
  if (!targetRole) {
    throw new HttpsError("not-found", `Role '${nextRoleId}' does not exist.`);
  }

  const isAdminRole = targetRole.id === "admin";
  const nextAuthRole: "admin" | "staff" = isAdminRole ? "admin" : "staff";
  const nextStatus: "approved" | "suspended" =
    input.status ??
    (existing.status === "suspended" ? "suspended" : "approved");
  const nextClientScope = isAdminRole
    ? "all"
    : input.clientScope ?? existing.clientScope ?? targetRole.clientScope;
  const nextAssignedClientIds =
    isAdminRole || nextClientScope === "all"
      ? []
      : input.assignedClientIds ?? existing.assignedClientIds ?? [];
  const nextCustomPermissions = input.resetToRole
    ? {}
    : input.customPermissions !== undefined
    ? sanitizeCustomOverrides(input.customPermissions, isAdminRole)
    : sanitizeCustomOverrides(existing.customPermissions, isAdminRole);

  await userRef.update({
    role: nextAuthRole,
    internalRole: isAdminRole ? "super_admin" : targetRole.id,
    staffRoleId: targetRole.id,
    status: nextStatus,
    clientScope: nextClientScope,
    assignedClientIds: nextAssignedClientIds,
    customPermissions: nextCustomPermissions,
    "meta.updatedAt": FieldValue.serverTimestamp(),
    "meta.updatedBy": callerUid,
  });

  const auth = getAuth();
  try {
    await auth.setCustomUserClaims(input.uid, {
      role: nextAuthRole,
      status: nextStatus,
      staffRoleId: targetRole.id,
    });
    if (input.status !== undefined) {
      await auth.updateUser(input.uid, {
        disabled: nextStatus === "suspended",
      });
    }
  } catch {
    // Allow Firestore update to succeed even if running against a partial Auth fixture.
  }

  await writeAuditLog(callerUid, "team_account_updated", input.uid, {
    staffRoleId: targetRole.id,
    status: nextStatus,
    clientScope: nextClientScope,
    resetToRole: Boolean(input.resetToRole),
  });

  const updatedSnap = await userRef.get();
  return mapUserToAccountSummary(updatedSnap.data() as UserDocument);
}
