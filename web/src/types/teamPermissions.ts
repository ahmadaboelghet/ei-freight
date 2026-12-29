/**
 * @file src/types/teamPermissions.ts
 * @description Canonical frontend types, bilingual labels, 18×5 matrix metadata
 *              (including exact `applicableActions` dashes from Figma `4539:33034`),
 *              defaults, demo showcase accounts, and pure calculation helpers.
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

export const PERMISSION_ACTION_LABELS: Record<
  PermissionAction,
  { en: string; ar: string }
> = {
  view: { en: "View", ar: "عرض" },
  create: { en: "Create", ar: "إنشاء" },
  edit: { en: "Edit", ar: "تعديل" },
  approve: { en: "Approve / send", ar: "اعتماد / إرسال" },
  deactivate: { en: "Deactivate", ar: "تعطيل" },
};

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

export type ClientVisibilityScope = "all" | "assigned";
export type PermissionRow = Record<PermissionAction, boolean>;
export type PermissionMatrix = Record<PermissionArea, PermissionRow>;
export type CustomPermissionOverrides = Partial<
  Record<PermissionArea, Partial<Record<PermissionAction, boolean>>>
>;

export interface StaffRoleRecord {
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

export interface StaffAccountRecord {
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

export interface PermissionAreaMeta {
  key: PermissionArea;
  labelEn: string;
  labelAr: string;
  hintEn?: string;
  hintAr?: string;
  applicableActions: readonly PermissionAction[];
  adminOnly?: boolean;
}

export interface PermissionGroupMeta {
  id: string;
  labelEn: string;
  labelAr: string;
  areas: PermissionAreaMeta[];
}

export const PERMISSION_GROUPS: readonly PermissionGroupMeta[] = [
  {
    id: "requests_pricing",
    labelEn: "Requests and pricing",
    labelAr: "الطلبات والتسعير",
    areas: [
      {
        key: "requests_rfqs",
        labelEn: "Requests and RFQs",
        labelAr: "الطلبات وRFQs",
        hintEn: "Approve = client change requests",
        hintAr: "الاعتماد = طلبات تعديل العميل",
        applicableActions: ["view", "create", "edit", "approve"],
      },
      {
        key: "provider_offers",
        labelEn: "Provider offers",
        labelAr: "عروض مزودي الخدمة",
        hintEn: "Approve = accept an offer for the client",
        hintAr: "الاعتماد = قبول عرض للعميل",
        applicableActions: ["view", "edit", "approve"],
      },
      {
        key: "client_quotations",
        labelEn: "Client quotations",
        labelAr: "عروض أسعار العملاء",
        hintEn: "Send = share the selected offers",
        hintAr: "الإرسال = مشاركة العروض المختارة",
        applicableActions: ["view", "create", "edit", "approve"],
      },
      {
        key: "markup_selling_price",
        labelEn: "Markup and selling price",
        labelAr: "هامش الربح وسعر البيع",
        applicableActions: ["view", "edit"],
      },
      {
        key: "provider_cost_price",
        labelEn: "Provider cost price",
        labelAr: "سعر تكلفة المزود",
        applicableActions: ["view"],
      },
      {
        key: "final_call_bar",
        labelEn: "Final Call and Best available rate",
        labelAr: "النداء الأخير وأفضل سعر متاح",
        applicableActions: ["view", "create", "edit"],
      },
    ],
  },
  {
    id: "execution",
    labelEn: "Execution",
    labelAr: "التنفيذ",
    areas: [
      {
        key: "shipments_in_progress",
        labelEn: "Shipments in progress",
        labelAr: "الشحنات قيد التنفيذ",
        hintEn: "Approve = close to History",
        hintAr: "الاعتماد = إغلاق إلى السجل",
        applicableActions: ["view", "approve"],
      },
      {
        key: "shipment_dates",
        labelEn: "Shipment dates (ETD, ETA, ATD, ATA)",
        labelAr: "تواريخ الشحنة (ETD, ETA, ATD, ATA)",
        applicableActions: ["view", "edit"],
      },
      {
        key: "bl_release_status",
        labelEn: "B/L release status",
        labelAr: "حالة إصدار بوليصة الشحن (B/L)",
        hintEn: "Sea shipments only",
        hintAr: "للشحنات البحرية فقط",
        applicableActions: ["view", "edit"],
      },
    ],
  },
  {
    id: "clients_providers",
    labelEn: "Clients and providers",
    labelAr: "العملاء ومزودو الخدمة",
    areas: [
      {
        key: "registration_requests",
        labelEn: "Registration requests",
        labelAr: "طلبات التسجيل",
        applicableActions: ["view", "approve"],
      },
      {
        key: "clients_monthly_limit",
        labelEn: "Clients and monthly limit",
        labelAr: "العملاء والحد الشهري",
        applicableActions: ["view", "create", "edit", "deactivate"],
      },
      {
        key: "service_providers",
        labelEn: "Service Providers",
        labelAr: "مزودو الخدمة",
        applicableActions: ["view", "create", "edit", "deactivate"],
      },
      {
        key: "client_identity",
        labelEn: "Client name and contact details",
        labelAr: "اسم العميل وبيانات التواصل",
        applicableActions: ["view"],
      },
      {
        key: "provider_identity",
        labelEn: "Provider name and contact details",
        labelAr: "اسم المزود وبيانات التواصل",
        applicableActions: ["view"],
      },
    ],
  },
  {
    id: "reports_settings",
    labelEn: "Reports and settings",
    labelAr: "التقارير والإعدادات",
    areas: [
      {
        key: "analytics",
        labelEn: "Analytics",
        labelAr: "التحليلات",
        applicableActions: ["view"],
      },
      {
        key: "financial_analytics",
        labelEn: "Financial analytics",
        labelAr: "التحليلات المالية",
        applicableActions: ["view"],
      },
      {
        key: "locations_countries",
        labelEn: "Locations and countries",
        labelAr: "المواقع والدول",
        applicableActions: ["view", "create", "edit", "deactivate"],
      },
      {
        key: "team_permissions",
        labelEn: "Team and permissions",
        labelAr: "الفريق والصلاحيات",
        hintEn: "Admin only",
        hintAr: "للمدير فقط",
        applicableActions: ["view", "create", "edit", "deactivate"],
        adminOnly: true,
      },
    ],
  },
] as const;

export const ALL_PERMISSION_AREAS: readonly PermissionArea[] =
  PERMISSION_GROUPS.flatMap((g) => g.areas.map((a) => a.key));

export const AREA_APPLICABLE_ACTIONS: Record<
  PermissionArea,
  readonly PermissionAction[]
> = Object.fromEntries(
  PERMISSION_GROUPS.flatMap((g) =>
    g.areas.map((a) => [a.key, a.applicableActions])
  )
) as Record<PermissionArea, readonly PermissionAction[]>;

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
    for (const action of actions) {
      matrix[area][action] = true;
    }
  }
  return matrix;
}

export function clonePermissionMatrix(m: PermissionMatrix): PermissionMatrix {
  const out = createEmptyPermissionMatrix();
  for (const area of ALL_PERMISSION_AREAS) {
    for (const action of ALL_PERMISSION_ACTIONS) {
      out[area][action] = Boolean(m[area]?.[action]);
    }
  }
  return out;
}

export const DEFAULT_STAFF_ROLES: StaffRoleRecord[] = [
  {
    id: "admin",
    name: "Admin",
    nameAr: "مدير",
    isSystem: true,
    clientScope: "all",
    permissions: createFullPermissionMatrix(),
  },
  {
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
      shipment_dates: ["view", "edit"],
      bl_release_status: ["view", "edit"],
      clients_monthly_limit: ["view"],
      service_providers: ["view"],
      client_identity: ["view"],
      provider_identity: ["view"],
    }),
  },
  {
    id: "sales",
    name: "Sales",
    nameAr: "المبيعات",
    isSystem: false,
    clientScope: "all",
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
];

/** Demo-only showcase accounts matching Figma `4539:33034`. Never merged into real Firebase sessions. */
export const DEMO_STAFF_ACCOUNTS: StaffAccountRecord[] = [
  {
    uid: "demo-admin-ia",
    email: "ibrahim.ali@spider.example",
    firstName: "Ibrahim",
    lastName: "Ali",
    displayName: "Ibrahim Ali",
    role: "admin",
    internalRole: "super_admin",
    staffRoleId: "admin",
    status: "approved",
    clientScope: "all",
    assignedClientIds: [],
    customPermissions: {},
  },
  {
    uid: "demo-ops-an",
    email: "ahmed.nabil@spider.example",
    firstName: "Ahmed",
    lastName: "Nabil",
    displayName: "Ahmed Nabil",
    role: "staff",
    internalRole: "operations",
    staffRoleId: "operations",
    status: "approved",
    clientScope: "all",
    assignedClientIds: [],
    customPermissions: {},
  },
  {
    uid: "demo-ops-mr",
    email: "mona.reda@spider.example",
    firstName: "Mona",
    lastName: "Reda",
    displayName: "Mona Reda",
    role: "staff",
    internalRole: "operations",
    staffRoleId: "operations",
    status: "approved",
    clientScope: "all",
    assignedClientIds: [],
    customPermissions: {},
  },
  {
    uid: "demo-sales-na",
    email: "nour.adel@example.com",
    firstName: "Nour",
    lastName: "Adel",
    displayName: "Nour Adel",
    role: "staff",
    internalRole: "sales",
    staffRoleId: "sales",
    status: "approved",
    clientScope: "assigned",
    assignedClientIds: ["Atlas Homeware", "Nile Fresh Foods", "Delta MedTech"],
    customPermissions: {
      client_quotations: { approve: true },
      clients_monthly_limit: { create: false },
      service_providers: { view: true },
    },
  },
  {
    uid: "demo-sales-kf",
    email: "karim.fathy@spider.example",
    firstName: "Karim",
    lastName: "Fathy",
    displayName: "Karim Fathy",
    role: "staff",
    internalRole: "sales",
    staffRoleId: "sales",
    status: "approved",
    clientScope: "all",
    assignedClientIds: [],
    customPermissions: {},
  },
  {
    uid: "demo-sales-sh",
    email: "salma.hany@spider.example",
    firstName: "Salma",
    lastName: "Hany",
    displayName: "Salma Hany",
    role: "staff",
    internalRole: "sales",
    staffRoleId: "sales",
    status: "approved",
    clientScope: "all",
    assignedClientIds: [],
    customPermissions: {},
  },
];

export function getEffectivePermissions(
  role: StaffRoleRecord | undefined,
  overrides: CustomPermissionOverrides | undefined
): PermissionMatrix {
  const base = role
    ? clonePermissionMatrix(role.permissions)
    : createEmptyPermissionMatrix();

  if (!overrides || role?.id === "admin") return base;

  for (const area of ALL_PERMISSION_AREAS) {
    if (area === "team_permissions") {
      base[area] = {
        view: false,
        create: false,
        edit: false,
        approve: false,
        deactivate: false,
      };
      continue;
    }
    const rowOverride = overrides[area];
    if (!rowOverride) continue;
    for (const action of AREA_APPLICABLE_ACTIONS[area]) {
      if (typeof rowOverride[action] === "boolean") {
        base[area][action] = rowOverride[action] as boolean;
      }
    }
  }
  return base;
}

export function countCustomOverrides(
  role: StaffRoleRecord | undefined,
  overrides: CustomPermissionOverrides | undefined
): number {
  if (!role || !overrides || role.id === "admin") return 0;
  let count = 0;
  for (const area of ALL_PERMISSION_AREAS) {
    if (area === "team_permissions") continue;
    const rowOverride = overrides[area];
    if (!rowOverride) continue;
    for (const action of AREA_APPLICABLE_ACTIONS[area]) {
      if (
        typeof rowOverride[action] === "boolean" &&
        rowOverride[action] !== Boolean(role.permissions[area]?.[action])
      ) {
        count += 1;
      }
    }
  }
  return count;
}

export function summarizeRoleAreaAccess(
  role: StaffRoleRecord,
  area: PermissionArea,
  lang: "en" | "ar"
): { label: string; tone: "full" | "partial" | "view" | "none" } {
  if (role.id === "admin") {
    return {
      label: lang === "ar" ? "صلاحية كاملة" : "Full access",
      tone: "full",
    };
  }

  const row = role.permissions[area];
  const applicable = AREA_APPLICABLE_ACTIONS[area] || ALL_PERMISSION_ACTIONS;

  if (!row) {
    return {
      label: lang === "ar" ? "بدون صلاحية" : "No access",
      tone: "none",
    };
  }

  const enabled = applicable.filter((a) => Boolean(row[a]));
  if (enabled.length === 0) {
    return {
      label: lang === "ar" ? "بدون صلاحية" : "No access",
      tone: "none",
    };
  }

  if (applicable.length > 1 && enabled.length === applicable.length) {
    return {
      label: lang === "ar" ? "صلاحية كاملة" : "Full access",
      tone: "full",
    };
  }

  if (enabled.length === 1 && enabled[0] === "view") {
    return {
      label: lang === "ar" ? "عرض فقط" : "View only",
      tone: "view",
    };
  }

  const sep = lang === "ar" ? "، " : ", ";
  const label = enabled
    .map((a) =>
      lang === "ar"
        ? PERMISSION_ACTION_LABELS[a].ar
        : PERMISSION_ACTION_LABELS[a].en.toLowerCase()
    )
    .join(sep);

  return {
    label: lang === "ar" ? label : label.charAt(0).toUpperCase() + label.slice(1),
    tone: "partial",
  };
}
