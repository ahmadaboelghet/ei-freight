/**
 * @file teamPermissions.types.ts
 * @description Canonical Admin Team & Permissions RBAC model matching Figma 4539:33034.
 *              Defines the 18 permission areas × 5 actions matrix, client visibility scopes,
 *              staff role documents, and built-in role defaults (`admin`, `operations`, `sales`).
 */

export type PermissionAction =
  | "view"
  | "create"
  | "edit"
  | "approve"
  | "deactivate";

export const ALL_PERMISSION_ACTIONS: readonly PermissionAction[] = [
  "view",
  "create",
  "edit",
  "approve",
  "deactivate",
] as const;

export type PermissionArea =
  | "requests_rfqs"
  | "provider_offers"
  | "client_quotations"
  | "markup_selling_price"
  | "provider_cost_price"
  | "final_call_bar"
  | "shipments_in_progress"
  | "shipment_dates"
  | "bl_release_status"
  | "registration_requests"
  | "clients_monthly_limit"
  | "service_providers"
  | "client_identity"
  | "provider_identity"
  | "analytics"
  | "financial_analytics"
  | "locations_countries"
  | "team_permissions";

export const ALL_PERMISSION_AREAS: readonly PermissionArea[] = [
  "requests_rfqs",
  "provider_offers",
  "client_quotations",
  "markup_selling_price",
  "provider_cost_price",
  "final_call_bar",
  "shipments_in_progress",
  "shipment_dates",
  "bl_release_status",
  "registration_requests",
  "clients_monthly_limit",
  "service_providers",
  "client_identity",
  "provider_identity",
  "analytics",
  "financial_analytics",
  "locations_countries",
  "team_permissions",
] as const;

export type ClientVisibilityScope = "all" | "assigned";

export type PermissionRow = Record<PermissionAction, boolean>;
export type PermissionMatrix = Record<PermissionArea, PermissionRow>;
export type CustomPermissionOverrides = Partial<
  Record<PermissionArea, Partial<Record<PermissionAction, boolean>>>
>;

export interface StaffRoleDocument {
  id: string;
  name: string;
  nameAr?: string;
  isSystem: boolean;
  clientScope: ClientVisibilityScope;
  permissions: PermissionMatrix;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface StaffAccountSummary {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  displayName: string;
  role: "admin" | "staff";
  internalRole?: string;
  staffRoleId: string;
  status: "approved" | "suspended";
  clientScope: ClientVisibilityScope;
  assignedClientIds: string[];
  customPermissions: CustomPermissionOverrides;
}

export function createEmptyPermissionMatrix(): PermissionMatrix {
  const matrix = {} as PermissionMatrix;
  for (const area of ALL_PERMISSION_AREAS) {
    matrix[area] = {
      view: false,
      create: false,
      edit: false,
      approve: false,
      deactivate: false,
    };
  }
  return matrix;
}

export function createFullPermissionMatrix(): PermissionMatrix {
  const matrix = {} as PermissionMatrix;
  for (const area of ALL_PERMISSION_AREAS) {
    matrix[area] = {
      view: true,
      create: true,
      edit: true,
      approve: true,
      deactivate: true,
    };
  }
  return matrix;
}

function buildMatrix(
  spec: Partial<Record<PermissionArea, readonly PermissionAction[]>>
): PermissionMatrix {
  const matrix = createEmptyPermissionMatrix();
  for (const [area, actions] of Object.entries(spec) as Array<
    [PermissionArea, readonly PermissionAction[]]
  >) {
    if (!matrix[area]) continue;
    for (const action of actions) {
      matrix[area][action] = true;
    }
  }
  return matrix;
}

export const DEFAULT_STAFF_ROLES: Record<string, StaffRoleDocument> = {
  admin: {
    id: "admin",
    name: "Admin",
    nameAr: "مدير",
    isSystem: true,
    clientScope: "all",
    permissions: createFullPermissionMatrix(),
  },
  operations: {
    id: "operations",
    name: "Operations",
    nameAr: "العمليات",
    isSystem: true,
    clientScope: "all",
    permissions: buildMatrix({
      requests_rfqs: ["view", "create", "approve"],
      provider_offers: ["view"],
      client_quotations: ["view"],
      final_call_bar: ["view"],
      shipments_in_progress: ["view"],
      shipment_dates: ["view", "create", "edit", "approve"],
      bl_release_status: ["view", "create", "edit", "approve"],
      clients_monthly_limit: ["view"],
      service_providers: ["view"],
      client_identity: ["view"],
      provider_identity: ["view"],
    }),
  },
  sales: {
    id: "sales",
    name: "Sales",
    nameAr: "المبيعات",
    isSystem: false,
    clientScope: "assigned",
    permissions: buildMatrix({
      requests_rfqs: ["view", "create"],
      provider_offers: ["view"],
      client_quotations: ["view"],
      final_call_bar: ["view"],
      shipments_in_progress: ["view"],
      shipment_dates: ["view"],
      bl_release_status: ["view"],
      registration_requests: ["view"],
      clients_monthly_limit: ["view", "create", "edit"],
      client_identity: ["view"],
      analytics: ["view"],
      locations_countries: ["view"],
    }),
  },
};
