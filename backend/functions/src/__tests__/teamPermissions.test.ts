/**
 * @file teamPermissions.test.ts
 * @description Unit tests for Admin Team & Permissions RBAC defaults and validators.
 */

import {
  DEFAULT_STAFF_ROLES,
  createEmptyPermissionMatrix,
} from "../models/teamPermissions.types";
import {
  sanitizeCustomOverrides,
  sanitizePermissionMatrix,
  slugifyRoleId,
  validateCreateStaffAccountInput,
  validateDeleteStaffRoleInput,
  validateSaveStaffRoleInput,
  validateUpdateStaffAccountInput,
} from "../validators/teamPermissions.validator";

describe("Team & Permissions RBAC defaults & validators", () => {
  it("keeps team_permissions enabled only for Admin in default roles", () => {
    expect(DEFAULT_STAFF_ROLES.admin.permissions.team_permissions.view).toBe(true);
    expect(DEFAULT_STAFF_ROLES.admin.permissions.team_permissions.edit).toBe(true);
    expect(DEFAULT_STAFF_ROLES.operations.permissions.team_permissions.view).toBe(false);
    expect(DEFAULT_STAFF_ROLES.sales.permissions.team_permissions.view).toBe(false);
  });

  it("strips any attempt to grant team_permissions to non-admin roles", () => {
    const matrix = createEmptyPermissionMatrix();
    matrix.team_permissions.view = true;
    matrix.team_permissions.approve = true;
    matrix.requests_rfqs.view = true;

    const sanitized = sanitizePermissionMatrix(matrix, "sales");
    expect(sanitized.requests_rfqs.view).toBe(true);
    expect(sanitized.team_permissions.view).toBe(false);
    expect(sanitized.team_permissions.approve).toBe(false);
  });

  it("strips team_permissions from custom account overrides for non-admin accounts", () => {
    const clean = sanitizeCustomOverrides(
      {
        team_permissions: { view: true, edit: true },
        markup_selling_price: { view: true },
        invalid_area: { view: true },
      },
      false
    );

    expect(clean.team_permissions).toBeUndefined();
    expect((clean as Record<string, unknown>).invalid_area).toBeUndefined();
    expect(clean.markup_selling_price).toEqual({ view: true });
  });

  it("blocks deletion of system roles (admin, operations)", () => {
    expect(validateDeleteStaffRoleInput({ roleId: "admin" }).ok).toBe(false);
    expect(validateDeleteStaffRoleInput({ roleId: "operations" }).ok).toBe(false);
    expect(validateDeleteStaffRoleInput({ roleId: "sales" })).toEqual({
      ok: true,
      data: { roleId: "sales" },
    });
  });

  it("validates saveStaffRole input and generates deterministic slugs", () => {
    expect(slugifyRoleId("Senior Account Manager")).toBe(
      "senior_account_manager"
    );

    const bad = validateSaveStaffRoleInput({ name: "A" });
    expect(bad.ok).toBe(false);

    const ok = validateSaveStaffRoleInput({
      name: "Finance Team",
      copyFromRoleId: "sales",
      clientScope: "assigned",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.name).toBe("Finance Team");
      expect(ok.data.clientScope).toBe("assigned");
      expect(ok.data.copyFromRoleId).toBe("sales");
    }
  });

  it("validates createStaffAccount input strictly", () => {
    expect(
      validateCreateStaffAccountInput({
        firstName: "Nour",
        lastName: "Adel",
        email: "not-an-email",
        roleId: "sales",
      }).ok
    ).toBe(false);

    const good = validateCreateStaffAccountInput({
      firstName: "Nour",
      lastName: "Adel",
      email: "Nour.Adel@Spider.com",
      roleId: "sales",
      clientScope: "assigned",
      assignedClientIds: ["c1", "c1", "c2"],
      lang: "ar",
    });
    expect(good.ok).toBe(true);
    if (good.ok) {
      expect(good.data.email).toBe("nour.adel@spider.com");
      expect(good.data.assignedClientIds).toEqual(["c1", "c2"]);
      expect(good.data.lang).toBe("ar");
    }
  });

  it("validates updateStaffAccountPermissions status values", () => {
    expect(
      validateUpdateStaffAccountInput({ uid: "u1", status: "blocked" }).ok
    ).toBe(false);
    expect(
      validateUpdateStaffAccountInput({ uid: "u1", status: "suspended" }).ok
    ).toBe(true);
    const reset = validateUpdateStaffAccountInput({
      uid: "u1",
      resetToRole: true,
      customPermissions: { analytics: { view: true } },
    });
    expect(reset.ok).toBe(true);
    if (reset.ok) {
      expect(reset.data.resetToRole).toBe(true);
      expect(reset.data.customPermissions).toBeUndefined();
    }
  });
});
