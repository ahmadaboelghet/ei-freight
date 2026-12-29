/**
 * @file src/__tests__/teamPermissions.test.ts
 * @description Unit tests for frontend Team & Permissions RBAC helpers.
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STAFF_ROLES,
  countCustomOverrides,
  getEffectivePermissions,
  summarizeRoleAreaAccess,
} from "../types/teamPermissions.ts";

test("DEFAULT_STAFF_ROLES keeps team_permissions Admin-only", () => {
  const admin = DEFAULT_STAFF_ROLES.find((r) => r.id === "admin")!;
  const ops = DEFAULT_STAFF_ROLES.find((r) => r.id === "operations")!;
  const sales = DEFAULT_STAFF_ROLES.find((r) => r.id === "sales")!;

  assert.equal(admin.permissions.team_permissions.view, true);
  assert.equal(ops.permissions.team_permissions.view, false);
  assert.equal(sales.permissions.team_permissions.view, false);
});

test("getEffectivePermissions applies overrides and blocks team_permissions escalation", () => {
  const sales = DEFAULT_STAFF_ROLES.find((r) => r.id === "sales")!;
  const effective = getEffectivePermissions(sales, {
    markup_selling_price: { view: true },
    requests_rfqs: { create: false },
    team_permissions: { view: true, edit: true },
  });

  assert.equal(effective.markup_selling_price.view, true);
  assert.equal(effective.requests_rfqs.create, false);
  assert.equal(effective.team_permissions.view, false);
  assert.equal(effective.team_permissions.edit, false);
});

test("countCustomOverrides counts only differences from role defaults", () => {
  const sales = DEFAULT_STAFF_ROLES.find((r) => r.id === "sales")!;
  const cnt = countCustomOverrides(sales, {
    markup_selling_price: { view: true }, // differs (false -> true)
    requests_rfqs: { view: true }, // matches default (true -> true)
    team_permissions: { view: true }, // ignored (admin-only)
  });
  assert.equal(cnt, 1);
});

test("summarizeRoleAreaAccess formats Figma labels in EN and AR", () => {
  const admin = DEFAULT_STAFF_ROLES.find((r) => r.id === "admin")!;
  const ops = DEFAULT_STAFF_ROLES.find((r) => r.id === "operations")!;

  assert.equal(
    summarizeRoleAreaAccess(admin, "requests_rfqs", "en").label,
    "Full access"
  );
  assert.equal(
    summarizeRoleAreaAccess(ops, "markup_selling_price", "en").label,
    "No access"
  );
  assert.equal(
    summarizeRoleAreaAccess(ops, "provider_offers", "en").label,
    "View only"
  );
  assert.equal(
    summarizeRoleAreaAccess(ops, "shipment_dates", "en").tone,
    "full"
  );
  assert.equal(
    summarizeRoleAreaAccess(ops, "markup_selling_price", "ar").label,
    "بدون صلاحية"
  );
});
