/**
 * @file src/pages/dashboard/admin/AdminTeamPermissionsTab.tsx
 * @description Full-stack Admin Team & Permissions Matrix matching Figma `4539:33034`:
 *              - Roles & accounts split view (edit role defaults OR account custom overrides)
 *              - Compare roles overview table (`What each role can do`)
 *              - Add account dialog (creates Firebase Auth staff account + setup link)
 *              - New / Rename / Duplicate role dialog
 *              - Full EN (LTR) + AR (RTL) support and real vs. demo account isolation
 */

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { clsx } from "clsx";
import { useAuth } from "../../../contexts/AuthContext";
import { useLanguage } from "../../../contexts/LanguageContext";
import { ClientProfile } from "../../../services/rfqService";
import {
  ALL_PERMISSION_ACTIONS,
  ClientVisibilityScope,
  CustomPermissionOverrides,
  DEFAULT_STAFF_ROLES,
  DEMO_STAFF_ACCOUNTS,
  PERMISSION_ACTION_LABELS,
  PERMISSION_GROUPS,
  PermissionAction,
  PermissionArea,
  PermissionMatrix,
  StaffAccountRecord,
  StaffRoleRecord,
  clonePermissionMatrix,
  countCustomOverrides,
  createEmptyPermissionMatrix,
  getEffectivePermissions,
  summarizeRoleAreaAccess,
} from "../../../types/teamPermissions";
import {
  createStaffAccountApi,
  deleteStaffRoleApi,
  fetchTeamAndPermissions,
  saveStaffRoleApi,
  updateStaffAccountPermissionsApi,
} from "../../../services/teamPermissionsService";

interface AdminTeamPermissionsTabProps {
  clients: ClientProfile[];
  onToast: (msg: string) => void;
  onError: (msg: string) => void;
}

type Selection =
  | { kind: "role"; roleId: string }
  | { kind: "account"; uid: string };

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || "ST";
}

function roleDisplayName(role: StaffRoleRecord, lang: "en" | "ar"): string {
  return lang === "ar" && role.nameAr ? role.nameAr : role.name;
}

function slugifyLocal(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || `role_${Date.now()}`
  );
}

export function AdminTeamPermissionsTab({
  clients,
  onToast,
  onError,
}: AdminTeamPermissionsTabProps) {
  const { user, firebaseUser } = useAuth();
  const { lang, isArabic, t } = useLanguage();
  const isRealAccount = Boolean(firebaseUser);

  const [subTab, setSubTab] = useState<"roles" | "compare">("roles");
  const [roles, setRoles] = useState<StaffRoleRecord[]>(DEFAULT_STAFF_ROLES);
  const [accounts, setAccounts] = useState<StaffAccountRecord[]>(
    isRealAccount ? [] : DEMO_STAFF_ACCOUNTS
  );
  const [loading, setLoading] = useState(isRealAccount);
  const [saving, setSaving] = useState(false);

  const [selection, setSelection] = useState<Selection>({
    kind: "role",
    roleId: "sales",
  });

  // Draft state for currently selected Role
  const [roleDraftScope, setRoleDraftScope] =
    useState<ClientVisibilityScope>("assigned");
  const [roleDraftMatrix, setRoleDraftMatrix] = useState<PermissionMatrix>(() =>
    createEmptyPermissionMatrix()
  );
  const [roleDirty, setRoleDirty] = useState(false);

  // Draft state for currently selected Account
  const [accDraftRoleId, setAccDraftRoleId] = useState<string>("sales");
  const [accDraftScope, setAccDraftScope] =
    useState<ClientVisibilityScope>("assigned");
  const [accDraftClientIds, setAccDraftClientIds] = useState<string[]>([]);
  const [accDraftOverrides, setAccDraftOverrides] =
    useState<CustomPermissionOverrides>({});
  const [accDirty, setAccDirty] = useState(false);
  const [showClientPicker, setShowClientPicker] = useState(false);

  // Dialogs
  const [showNewRoleModal, setShowNewRoleModal] = useState(false);
  const [roleModalMode, setRoleModalMode] = useState<
    "create" | "duplicate" | "rename"
  >("create");
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleCopyFrom, setNewRoleCopyFrom] = useState("sales");

  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [addFirstName, setAddFirstName] = useState("");
  const [addLastName, setAddLastName] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addRoleId, setAddRoleId] = useState("sales");
  const [addClientScope, setAddClientScope] =
    useState<ClientVisibilityScope>("assigned");
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [inviteLinkBanner, setInviteLinkBanner] = useState<{
    email: string;
    link: string;
  } | null>(null);

  // Load real data from Cloud Function when authenticated via Firebase
  useEffect(() => {
    if (!isRealAccount) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchTeamAndPermissions()
      .then((data) => {
        if (cancelled) return;
        const nextRoles =
          data.roles.length > 0 ? data.roles : DEFAULT_STAFF_ROLES;
        setRoles(nextRoles);
        setAccounts(data.accounts);
        if (!nextRoles.some((r) => r.id === "sales") && nextRoles[0]) {
          setSelection({ kind: "role", roleId: nextRoles[0].id });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        onError(
          err instanceof Error
            ? err.message
            : t(
                "Could not load team and permissions.",
                "تعذر تحميل الفريق والصلاحيات."
              )
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isRealAccount, onError, t]);

  const selectedRole = useMemo(() => {
    if (selection.kind === "role") {
      return roles.find((r) => r.id === selection.roleId) || roles[0];
    }
    const acc = accounts.find((a) => a.uid === selection.uid);
    return roles.find((r) => r.id === (acc?.staffRoleId || "sales")) || roles[0];
  }, [selection, roles, accounts]);

  const selectedAccount = useMemo(() => {
    if (selection.kind !== "account") return null;
    return accounts.find((a) => a.uid === selection.uid) || null;
  }, [selection, accounts]);

  // Synchronize draft state whenever selection changes
  useEffect(() => {
    if (selection.kind === "role") {
      const r = roles.find((x) => x.id === selection.roleId);
      if (r) {
        setRoleDraftScope(r.clientScope);
        setRoleDraftMatrix(clonePermissionMatrix(r.permissions));
        setRoleDirty(false);
      }
    } else {
      const a = accounts.find((x) => x.uid === selection.uid);
      if (a) {
        setAccDraftRoleId(a.staffRoleId);
        setAccDraftScope(a.clientScope);
        setAccDraftClientIds([...a.assignedClientIds]);
        setAccDraftOverrides(JSON.parse(JSON.stringify(a.customPermissions || {})));
        setAccDirty(false);
        setShowClientPicker(false);
      }
    }
  }, [selection, roles, accounts]);

  const accountsByRole = useMemo(() => {
    const map = new Map<string, StaffAccountRecord[]>();
    for (const r of roles) map.set(r.id, []);
    for (const a of accounts) {
      const list = map.get(a.staffRoleId) || [];
      list.push(a);
      map.set(a.staffRoleId, list);
    }
    return map;
  }, [roles, accounts]);

  const clientLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of clients) {
      map.set(c.id, c.company || c.name || c.email || c.id);
    }
    return map;
  }, [clients]);

  const toggleRoleCell = (area: PermissionArea, action: PermissionAction) => {
    if (!selectedRole || selectedRole.id === "admin" || area === "team_permissions") {
      return;
    }
    setRoleDraftMatrix((prev) => ({
      ...prev,
      [area]: {
        ...prev[area],
        [action]: !prev[area][action],
      },
    }));
    setRoleDirty(true);
  };

  const toggleAccountCell = (area: PermissionArea, action: PermissionAction) => {
    if (!selectedAccount || area === "team_permissions") return;
    const baseRole = roles.find((r) => r.id === accDraftRoleId);
    if (!baseRole || baseRole.id === "admin") return;

    const inherited = Boolean(baseRole.permissions[area]?.[action]);
    const currentEffective =
      typeof accDraftOverrides[area]?.[action] === "boolean"
        ? (accDraftOverrides[area]?.[action] as boolean)
        : inherited;
    const nextVal = !currentEffective;

    setAccDraftOverrides((prev) => {
      const copy: CustomPermissionOverrides = { ...prev };
      const row = { ...(copy[area] || {}) };
      if (nextVal === inherited) {
        delete row[action];
      } else {
        row[action] = nextVal;
      }
      if (Object.keys(row).length === 0) {
        delete copy[area];
      } else {
        copy[area] = row;
      }
      return copy;
    });
    setAccDirty(true);
  };

  const handleSaveRole = async () => {
    if (!selectedRole || selectedRole.id === "admin") return;
    setSaving(true);
    try {
      const payload = {
        id: selectedRole.id,
        name: selectedRole.name,
        nameAr: selectedRole.nameAr,
        clientScope: roleDraftScope,
        permissions: roleDraftMatrix,
      };
      const saved = isRealAccount
        ? await saveStaffRoleApi(payload)
        : {
            ...selectedRole,
            clientScope: roleDraftScope,
            permissions: clonePermissionMatrix(roleDraftMatrix),
          };
      setRoles((prev) => prev.map((r) => (r.id === saved.id ? saved : r)));
      setRoleDirty(false);
      onToast(
        t(
          `Saved permissions for ${saved.name}.`,
          `تم حفظ صلاحيات دور ${roleDisplayName(saved, "ar")}.`
        )
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : t("Failed to save role permissions.", "تعذر حفظ صلاحيات الدور.")
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardRole = () => {
    if (!selectedRole) return;
    setRoleDraftScope(selectedRole.clientScope);
    setRoleDraftMatrix(clonePermissionMatrix(selectedRole.permissions));
    setRoleDirty(false);
  };

  const handleDeleteRole = async () => {
    if (!selectedRole || selectedRole.isSystem) return;
    const assignedCount = (accountsByRole.get(selectedRole.id) || []).length;
    if (assignedCount > 0) {
      onError(
        t(
          "Move all accounts off this role before deleting it.",
          "انقل جميع الحسابات من هذا الدور قبل حذفه."
        )
      );
      return;
    }
    setSaving(true);
    try {
      if (isRealAccount) {
        await deleteStaffRoleApi(selectedRole.id);
      }
      const next = roles.filter((r) => r.id !== selectedRole.id);
      setRoles(next);
      setSelection({ kind: "role", roleId: next[0]?.id || "admin" });
      onToast(
        t(`Deleted role ${selectedRole.name}.`, `تم حذف الدور ${selectedRole.name}.`)
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : t("Failed to delete role.", "تعذر حذف الدور.")
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAccount = async () => {
    if (!selectedAccount) return;
    setSaving(true);
    try {
      const updated = isRealAccount
        ? await updateStaffAccountPermissionsApi({
            uid: selectedAccount.uid,
            staffRoleId: accDraftRoleId,
            clientScope: accDraftScope,
            assignedClientIds:
              accDraftScope === "assigned" ? accDraftClientIds : [],
            customPermissions: accDraftOverrides,
          })
        : {
            ...selectedAccount,
            staffRoleId: accDraftRoleId,
            role: (accDraftRoleId === "admin" ? "admin" : "staff") as
              | "admin"
              | "staff",
            clientScope: accDraftRoleId === "admin" ? "all" : accDraftScope,
            assignedClientIds:
              accDraftRoleId === "admin" || accDraftScope === "all"
                ? []
                : accDraftClientIds,
            customPermissions:
              accDraftRoleId === "admin"
                ? {}
                : JSON.parse(JSON.stringify(accDraftOverrides)),
          };
      setAccounts((prev) =>
        prev.map((a) => (a.uid === updated.uid ? updated : a))
      );
      setAccDirty(false);
      onToast(
        t(
          `Saved permissions for ${updated.displayName}.`,
          `تم حفظ صلاحيات ${updated.displayName}.`
        )
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : t(
              "Failed to save account permissions.",
              "تعذر حفظ صلاحيات الحساب."
            )
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetAccountToRole = async () => {
    if (!selectedAccount) return;
    setSaving(true);
    try {
      const updated = isRealAccount
        ? await updateStaffAccountPermissionsApi({
            uid: selectedAccount.uid,
            resetToRole: true,
          })
        : { ...selectedAccount, customPermissions: {} };
      setAccounts((prev) =>
        prev.map((a) => (a.uid === updated.uid ? updated : a))
      );
      setAccDraftOverrides({});
      setAccDirty(false);
      onToast(
        t(
          `${updated.displayName} now follows role defaults.`,
          `${updated.displayName} يتبع الآن صلاحيات الدور الافتراضية.`
        )
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : t("Failed to reset permissions.", "تعذر إعادة تعيين الصلاحيات.")
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSuspendAccount = async () => {
    if (!selectedAccount) return;
    const nextStatus =
      selectedAccount.status === "suspended" ? "approved" : "suspended";
    setSaving(true);
    try {
      const updated = isRealAccount
        ? await updateStaffAccountPermissionsApi({
            uid: selectedAccount.uid,
            status: nextStatus,
          })
        : { ...selectedAccount, status: nextStatus as "approved" | "suspended" };
      setAccounts((prev) =>
        prev.map((a) => (a.uid === updated.uid ? updated : a))
      );
      onToast(
        nextStatus === "suspended"
          ? t(
              `${updated.displayName} suspended.`,
              `تم إيقاف حساب ${updated.displayName}.`
            )
          : t(
              `${updated.displayName} reactivated.`,
              `تم إعادة تفعيل حساب ${updated.displayName}.`
            )
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : t("Failed to update account status.", "تعذر تحديث حالة الحساب.")
      );
    } finally {
      setSaving(false);
    }
  };

  const openRoleModal = (mode: "create" | "duplicate" | "rename") => {
    setRoleModalMode(mode);
    if (mode === "rename" && selectedRole) {
      setNewRoleName(selectedRole.name);
      setNewRoleCopyFrom(selectedRole.id);
    } else if (mode === "duplicate" && selectedRole) {
      setNewRoleName(`${selectedRole.name} Copy`);
      setNewRoleCopyFrom(selectedRole.id);
    } else {
      setNewRoleName("");
      setNewRoleCopyFrom(roles.find((r) => r.id === "sales")?.id || "operations");
    }
    setShowNewRoleModal(true);
  };

  const handleSubmitRoleModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newRoleName.trim();
    if (trimmed.length < 2) {
      onError(
        t(
          "Role name must be at least 2 characters.",
          "اسم الدور يجب أن يكون حرفين على الأقل."
        )
      );
      return;
    }
    setSaving(true);
    try {
      const copySource = roles.find((r) => r.id === newRoleCopyFrom);
      if (roleModalMode === "rename" && selectedRole) {
        const saved = isRealAccount
          ? await saveStaffRoleApi({
              id: selectedRole.id,
              name: trimmed,
              clientScope: selectedRole.clientScope,
              permissions: selectedRole.permissions,
            })
          : { ...selectedRole, name: trimmed };
        setRoles((prev) => prev.map((r) => (r.id === saved.id ? saved : r)));
        onToast(t(`Renamed role to ${saved.name}.`, `تم تغيير اسم الدور إلى ${saved.name}.`));
      } else {
        const permissions = copySource
          ? clonePermissionMatrix(copySource.permissions)
          : createEmptyPermissionMatrix();
        const saved = isRealAccount
          ? await saveStaffRoleApi({
              name: trimmed,
              copyFromRoleId: newRoleCopyFrom || undefined,
              clientScope: copySource?.clientScope || "assigned",
              permissions,
            })
          : {
              id: slugifyLocal(trimmed),
              name: trimmed,
              isSystem: false,
              clientScope: (copySource?.clientScope || "assigned") as ClientVisibilityScope,
              permissions,
            };
        setRoles((prev) => [...prev, saved]);
        setSelection({ kind: "role", roleId: saved.id });
        onToast(
          t(`Created role ${saved.name}.`, `تم إنشاء الدور ${saved.name}.`)
        );
      }
      setShowNewRoleModal(false);
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : t("Failed to save role.", "تعذر حفظ الدور.")
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addFirstName.trim() || !addLastName.trim() || !addEmail.trim()) {
      onError(
        t(
          "Please fill in first name, last name, and work email.",
          "يرجى إدخال الاسم الأول واسم العائلة والبريد الإلكتروني."
        )
      );
      return;
    }
    setAddSubmitting(true);
    try {
      if (isRealAccount) {
        const res = await createStaffAccountApi({
          firstName: addFirstName.trim(),
          lastName: addLastName.trim(),
          email: addEmail.trim().toLowerCase(),
          roleId: addRoleId,
          clientScope: addClientScope,
          assignedClientIds: [],
          lang,
        });
        setAccounts((prev) => [...prev, res.account]);
        setSelection({ kind: "account", uid: res.account.uid });
        if (res.passwordSetupLink) {
          setInviteLinkBanner({
            email: res.account.email,
            link: res.passwordSetupLink,
          });
        }
      } else {
        const demoAcc: StaffAccountRecord = {
          uid: `demo-staff-${Date.now()}`,
          email: addEmail.trim().toLowerCase(),
          firstName: addFirstName.trim(),
          lastName: addLastName.trim(),
          displayName: `${addFirstName.trim()} ${addLastName.trim()}`,
          role: addRoleId === "admin" ? "admin" : "staff",
          staffRoleId: addRoleId,
          status: "approved",
          clientScope: addRoleId === "admin" ? "all" : addClientScope,
          assignedClientIds: [],
          customPermissions: {},
        };
        setAccounts((prev) => [...prev, demoAcc]);
        setSelection({ kind: "account", uid: demoAcc.uid });
      }
      setShowAddAccountModal(false);
      setAddFirstName("");
      setAddLastName("");
      setAddEmail("");
      onToast(
        t(
          "Staff account created successfully.",
          "تم إنشاء حساب الموظف بنجاح."
        )
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : t("Failed to create staff account.", "تعذر إنشاء حساب الموظف.")
      );
    } finally {
      setAddSubmitting(false);
    }
  };

  const activeAccountBaseRole = selectedAccount
    ? roles.find((r) => r.id === accDraftRoleId) || roles[0]
    : undefined;
  const activeAccountOverrideCount = selectedAccount
    ? countCustomOverrides(activeAccountBaseRole, accDraftOverrides)
    : 0;
  const effectiveAccountMatrix = selectedAccount
    ? getEffectivePermissions(activeAccountBaseRole, accDraftOverrides)
    : undefined;

  return (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      className="max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-5"
    >
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-extrabold text-[#061426] tracking-tight">
            {t("Team and permissions", "الفريق والصلاحيات")}
          </h1>
          <p className="text-[14px] text-[#4e5e75] mt-1">
            {t(
              "Choose what each role and each account can see and do across the platform.",
              "حدد ما يمكن لكل دور ولكل حساب رؤيته وتنفيذه عبر المنصة."
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => openRoleModal("create")}
            className="h-[40px] px-4 rounded-[8px] border-[1.5px] border-[#d0d9e6] bg-white/90 hover:bg-white text-[13px] font-bold text-[#182436] transition cursor-pointer"
          >
            + {t("New role", "دور جديد")}
          </button>
          <button
            type="button"
            onClick={() => {
              setAddRoleId(
                roles.find((r) => r.id === "sales")?.id || "operations"
              );
              setAddClientScope("assigned");
              setShowAddAccountModal(true);
            }}
            className="h-[40px] px-4 rounded-[8px] bg-[#0062e6] hover:bg-[#0050c4] text-[13px] font-bold text-white shadow-sm transition cursor-pointer"
          >
            + {t("Add account", "إضافة حساب")}
          </button>
        </div>
      </div>

      {/* Password setup invite link banner (when real Cloud Function returns link) */}
      {inviteLinkBanner && (
        <div className="rounded-[12px] border border-[#22a06b]/30 bg-[#ecfdf5] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-[#065f46]">
              {t(
                `Password setup link ready for ${inviteLinkBanner.email}`,
                `رابط تعيين كلمة المرور جاهز لـ ${inviteLinkBanner.email}`
              )}
            </p>
            <p className="text-[12px] text-[#047857] truncate max-w-[680px]">
              {inviteLinkBanner.link}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(inviteLinkBanner.link);
                onToast(t("Invite link copied.", "تم نسخ رابط الدعوة."));
              }}
              className="px-3 py-1.5 rounded-[7px] bg-[#059669] text-white text-[12px] font-bold cursor-pointer"
            >
              {t("Copy link", "نسخ الرابط")}
            </button>
            <button
              type="button"
              onClick={() => setInviteLinkBanner(null)}
              className="px-2.5 py-1.5 rounded-[7px] text-[#065f46] text-[12px] font-bold hover:bg-[#d1fae5] cursor-pointer"
            >
              {t("Dismiss", "إغلاق")}
            </button>
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex items-center gap-6 border-b border-[#d0d9e6]">
        <button
          type="button"
          onClick={() => setSubTab("roles")}
          className={clsx(
            "flex items-center gap-2 px-1 py-3 text-[13px] font-semibold border-b-2 transition cursor-pointer",
            subTab === "roles"
              ? "border-[#3f9beb] text-[#0f64ae]"
              : "border-transparent text-[#4e5e75] hover:text-[#182436]"
          )}
        >
          <span>{t("Roles & accounts", "الأدوار والحسابات")}</span>
          <span
            className={clsx(
              "h-[20px] px-2 rounded-full text-[11px] font-bold inline-flex items-center",
              subTab === "roles"
                ? "bg-[#eef6ff] text-[#0f64ae]"
                : "bg-[#e8edf4] text-[#182436]"
            )}
          >
            {roles.length + accounts.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("compare")}
          className={clsx(
            "flex items-center gap-2 px-1 py-3 text-[13px] font-semibold border-b-2 transition cursor-pointer",
            subTab === "compare"
              ? "border-[#3f9beb] text-[#0f64ae]"
              : "border-transparent text-[#4e5e75] hover:text-[#182436]"
          )}
        >
          <span>{t("Compare roles", "مقارنة الأدوار")}</span>
        </button>
      </div>

      {loading ? (
        <div className="rounded-[16px] bg-white/80 border border-[#d0d9e6] p-12 text-center text-[14px] text-[#4e5e75]">
          {t("Loading team and permissions...", "جاري تحميل الفريق والصلاحيات...")}
        </div>
      ) : subTab === "compare" ? (
        /* ── COMPARE ROLES VIEW ── */
        <div className="rounded-[16px] bg-white/90 border border-[#d0d9e6] shadow-[2px_8px_22px_rgba(10,31,61,0.06)] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#e8edf4]">
            <h2 className="text-[16px] font-bold text-[#061426]">
              {t("What each role can do", "ما الذي يمكن لكل دور فعله")}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse min-w-[680px]">
              <thead>
                <tr className="bg-[#f2f5fa] border-b border-[#e8edf4] text-[12px] font-bold text-[#4e5e75] uppercase tracking-wider">
                  <th className="py-3 px-5 text-start w-[320px]">
                    {t("Area", "القسم")}
                  </th>
                  {roles.map((r) => (
                    <th key={r.id} className="py-3 px-4 text-start">
                      {roleDisplayName(r, lang)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSION_GROUPS.map((group) => (
                  <React.Fragment key={group.id}>
                    <tr className="bg-[#f8fafc] border-y border-[#e8edf4]">
                      <td
                        colSpan={roles.length + 1}
                        className="py-2 px-5 text-[11px] font-extrabold uppercase tracking-wider text-[#0f64ae]"
                      >
                        {lang === "ar" ? group.labelAr : group.labelEn}
                      </td>
                    </tr>
                    {group.areas.map((area) => (
                      <tr
                        key={area.key}
                        className="border-b border-[#eef2f7] hover:bg-[#f8fafc]/70"
                      >
                        <td className="py-3 px-5 text-[13px] font-semibold text-[#182436]">
                          <div>{lang === "ar" ? area.labelAr : area.labelEn}</div>
                          {(area.hintEn || area.hintAr) && (
                            <div className="text-[11px] font-medium text-[#64748b]">
                              {lang === "ar" ? area.hintAr : area.hintEn}
                            </div>
                          )}
                        </td>
                        {roles.map((r) => {
                          const summary = summarizeRoleAreaAccess(r, area.key, lang);
                          return (
                            <td key={r.id} className="py-3 px-4 text-[12.5px]">
                              <span
                                className={clsx(
                                  "inline-flex px-2.5 py-1 rounded-full font-semibold",
                                  summary.tone === "full" &&
                                    "bg-[#dcfce7] text-[#15803d]",
                                  summary.tone === "partial" &&
                                    "bg-[#eef6ff] text-[#0f64ae]",
                                  summary.tone === "view" &&
                                    "bg-[#f1f5f9] text-[#334155]",
                                  summary.tone === "none" &&
                                    "bg-transparent text-[#94a3b8]"
                                )}
                              >
                                {summary.label}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* ── ROLES & ACCOUNTS SPLIT VIEW ── */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Panel: Roles + nested accounts */}
          <aside className="lg:col-span-4 xl:col-span-3 rounded-[16px] bg-white/90 border border-[#d0d9e6] shadow-[2px_8px_22px_rgba(10,31,61,0.06)] p-3 space-y-3">
            {roles.map((role) => {
              const members = accountsByRole.get(role.id) || [];
              const isRoleSelected =
                selection.kind === "role" && selection.roleId === role.id;
              return (
                <div key={role.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() =>
                      setSelection({ kind: "role", roleId: role.id })
                    }
                    className={clsx(
                      "w-full flex items-center justify-between px-3 py-2.5 rounded-[10px] text-start transition cursor-pointer",
                      isRoleSelected
                        ? "bg-[#eef6ff] border border-[#3f9beb]/50 text-[#0f64ae]"
                        : "hover:bg-[#f2f5fa] border border-transparent text-[#061426]"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[13.5px] font-bold truncate">
                        {roleDisplayName(role, lang)}
                      </span>
                      {role.isSystem && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#e8edf4] text-[#4e5e75]">
                          {t("System", "أساسي")}
                        </span>
                      )}
                    </div>
                    <span className="text-[12px] font-semibold text-[#64748b] shrink-0">
                      {members.length}
                    </span>
                  </button>

                  {members.map((acc) => {
                    const isAccSelected =
                      selection.kind === "account" && selection.uid === acc.uid;
                    const customCnt = countCustomOverrides(
                      role,
                      acc.customPermissions
                    );
                    const isSelf = acc.uid === user?.uid;
                    return (
                      <button
                        key={acc.uid}
                        type="button"
                        onClick={() =>
                          setSelection({ kind: "account", uid: acc.uid })
                        }
                        className={clsx(
                          "w-full flex items-center gap-2.5 ps-4 pe-3 py-2 rounded-[9px] text-start transition cursor-pointer",
                          isAccSelected
                            ? "bg-[#eef6ff] border border-[#3f9beb]/50"
                            : "hover:bg-[#f8fafc] border border-transparent"
                        )}
                      >
                        <span className="w-7 h-7 rounded-full bg-[#0a2445] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                          {getInitials(acc.displayName)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-semibold text-[#182436] truncate">
                              {acc.displayName}
                            </span>
                            {isSelf && (
                              <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#dcfce7] text-[#15803d]">
                                {t("You", "أنت")}
                              </span>
                            )}
                          </div>
                          <p
                            className={clsx(
                              "text-[11px] truncate",
                              acc.status === "suspended"
                                ? "text-[#b91c1c] font-semibold"
                                : customCnt > 0
                                ? "text-[#b45309] font-semibold"
                                : "text-[#64748b]"
                            )}
                          >
                            {acc.status === "suspended"
                              ? t("Suspended", "موقوف")
                              : customCnt > 0
                              ? t(
                                  `${customCnt} custom permissions`,
                                  `${customCnt} صلاحيات مخصصة`
                                )
                              : t("Follows role", "يتبع الدور")}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })}
            {isRealAccount && accounts.length === 0 && (
              <p className="text-[12px] text-[#64748b] px-3 py-2">
                {t(
                  "No staff accounts yet. Click + Add account to invite your team.",
                  "لا توجد حسابات موظفين بعد. اضغط + إضافة حساب لدعوة فريقك."
                )}
              </p>
            )}
          </aside>

          {/* Right Panel: Selected Role OR Account Matrix */}
          <section className="lg:col-span-8 xl:col-span-9 rounded-[16px] bg-white/90 border border-[#d0d9e6] shadow-[2px_8px_22px_rgba(10,31,61,0.06)] overflow-hidden">
            {selection.kind === "role" && selectedRole ? (
              <>
                <div className="p-6 border-b border-[#e8edf4] space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h2 className="text-[20px] font-extrabold text-[#061426]">
                          {roleDisplayName(selectedRole, lang)}
                        </h2>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#eef6ff] text-[#0f64ae] text-[11px] font-bold">
                          {t("Role", "دور")}
                        </span>
                      </div>
                      <p className="text-[13px] text-[#4e5e75] mt-1">
                        {t(
                          `Default permissions for all ${(accountsByRole.get(selectedRole.id) || []).length} ${selectedRole.name} accounts.`,
                          `الصلاحيات الافتراضية لجميع حسابات ${roleDisplayName(selectedRole, "ar")} (${(accountsByRole.get(selectedRole.id) || []).length}).`
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openRoleModal("duplicate")}
                        className="h-[36px] px-3 rounded-[8px] border border-[#d0d9e6] bg-white hover:bg-[#f8fafc] text-[12.5px] font-semibold text-[#182436] cursor-pointer"
                      >
                        {t("Duplicate role", "نسخ الدور")}
                      </button>
                      {!selectedRole.isSystem && (
                        <>
                          <button
                            type="button"
                            onClick={() => openRoleModal("rename")}
                            className="h-[36px] px-3 rounded-[8px] border border-[#d0d9e6] bg-white hover:bg-[#f8fafc] text-[12.5px] font-semibold text-[#182436] cursor-pointer"
                          >
                            {t("Rename", "إعادة تسمية")}
                          </button>
                          <button
                            type="button"
                            onClick={handleDeleteRole}
                            className="h-[36px] px-3 rounded-[8px] border border-[#fecaca] bg-[#fef2f2] hover:bg-[#fee2e2] text-[12.5px] font-semibold text-[#b91c1c] cursor-pointer"
                          >
                            {t("Delete", "حذف")}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Client visibility scope */}
                  {selectedRole.id !== "admin" && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="text-[13px] font-bold text-[#182436]">
                        {t(
                          "Which clients can this role see?",
                          "أي عملاء يمكن لهذا الدور رؤيتهم؟"
                        )}
                      </span>
                      <div className="inline-flex rounded-[9px] bg-[#f2f5fa] p-1 border border-[#d0d9e6]">
                        {(["all", "assigned"] as const).map((scope) => (
                          <button
                            key={scope}
                            type="button"
                            onClick={() => {
                              setRoleDraftScope(scope);
                              setRoleDirty(true);
                            }}
                            className={clsx(
                              "px-3 py-1.5 rounded-[7px] text-[12.5px] font-bold transition cursor-pointer",
                              roleDraftScope === scope
                                ? "bg-white text-[#0f64ae] shadow-xs"
                                : "text-[#4e5e75] hover:text-[#182436]"
                            )}
                          >
                            {scope === "all"
                              ? t("All clients", "كل العملاء")
                              : t("Assigned clients only", "العملاء المعيّنون فقط")}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Legend */}
                  <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#4e5e75]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded bg-[#0062e6] text-white inline-flex items-center justify-center text-[10px]">
                        ✓
                      </span>
                      {t("Allowed", "مسموح")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded border border-[#cbd5e1] bg-white inline-flex items-center justify-center" />
                      {t("Not allowed", "غير مسموح")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded bg-[#e8edf4] text-[#64748b] inline-flex items-center justify-center text-[10px]">
                        🔒
                      </span>
                      {t("Admin only", "للمدير فقط")}
                    </span>
                  </div>
                </div>

                <PermissionMatrixTable
                  lang={lang}
                  matrix={roleDraftMatrix}
                  locked={selectedRole.id === "admin"}
                  onToggle={toggleRoleCell}
                />

                {/* Footer action bar */}
                <div className="px-6 py-4 bg-[#f8fafc] border-t border-[#e8edf4] flex flex-wrap items-center justify-between gap-3">
                  <span
                    className={clsx(
                      "text-[13px] font-semibold",
                      roleDirty ? "text-[#b45309]" : "text-[#64748b]"
                    )}
                  >
                    {roleDirty
                      ? t("You have unsaved changes", "لديك تغييرات غير محفوظة")
                      : t("No unsaved changes", "لا توجد تغييرات غير محفوظة")}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={!roleDirty || saving}
                      onClick={handleDiscardRole}
                      className="h-[38px] px-4 rounded-[8px] border border-[#d0d9e6] bg-white text-[13px] font-bold text-[#182436] disabled:opacity-45 cursor-pointer"
                    >
                      {t("Discard", "تراجع")}
                    </button>
                    <button
                      type="button"
                      disabled={!roleDirty || saving || selectedRole.id === "admin"}
                      onClick={handleSaveRole}
                      className="h-[38px] px-4 rounded-[8px] bg-[#0062e6] hover:bg-[#0050c4] text-[13px] font-bold text-white disabled:opacity-45 cursor-pointer"
                    >
                      {saving
                        ? t("Saving...", "جاري الحفظ...")
                        : t("Save changes", "حفظ التغييرات")}
                    </button>
                  </div>
                </div>
              </>
            ) : selectedAccount && activeAccountBaseRole && effectiveAccountMatrix ? (
              <>
                <div className="p-6 border-b border-[#e8edf4] space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-[20px] font-extrabold text-[#061426]">
                          {selectedAccount.displayName}
                        </h2>
                        <span
                          className={clsx(
                            "px-2.5 py-0.5 rounded-full text-[11px] font-bold",
                            activeAccountOverrideCount > 0
                              ? "bg-[#fef3c7] text-[#b45309]"
                              : "bg-[#f1f5f9] text-[#475569]"
                          )}
                        >
                          {activeAccountOverrideCount > 0
                            ? t(
                                `${activeAccountOverrideCount} custom permissions`,
                                `${activeAccountOverrideCount} صلاحيات مخصصة`
                              )
                            : t("Follows role", "يتبع الدور")}
                        </span>
                        {selectedAccount.status === "suspended" && (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#fee2e2] text-[#b91c1c] text-[11px] font-bold">
                            {t("Suspended", "موقوف")}
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-[#4e5e75] mt-1">
                        {roleDisplayName(activeAccountBaseRole, lang)} ·{" "}
                        {selectedAccount.email}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={accDraftRoleId}
                        onChange={(e) => {
                          setAccDraftRoleId(e.target.value);
                          setAccDraftOverrides({});
                          setAccDirty(true);
                        }}
                        className="h-[36px] px-3 rounded-[8px] border border-[#d0d9e6] bg-white text-[12.5px] font-semibold text-[#182436] cursor-pointer"
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {roleDisplayName(r, lang)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={saving || activeAccountOverrideCount === 0}
                        onClick={handleResetAccountToRole}
                        className="h-[36px] px-3 rounded-[8px] border border-[#d0d9e6] bg-white hover:bg-[#f8fafc] text-[12.5px] font-semibold text-[#182436] disabled:opacity-45 cursor-pointer"
                      >
                        {t("Reset to role", "إعادة للدور")}
                      </button>
                      {selectedAccount.uid !== user?.uid && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={handleToggleSuspendAccount}
                          className={clsx(
                            "h-[36px] px-3 rounded-[8px] border text-[12.5px] font-semibold cursor-pointer",
                            selectedAccount.status === "suspended"
                              ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d]"
                              : "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
                          )}
                        >
                          {selectedAccount.status === "suspended"
                            ? t("Reactivate account", "إعادة تفعيل")
                            : t("Suspend account", "إيقاف الحساب")}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Account client visibility & chips */}
                  {accDraftRoleId !== "admin" && (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[13px] font-bold text-[#182436]">
                          {t(
                            "Which clients can this account see?",
                            "أي عملاء يمكن لهذا الحساب رؤيتهم؟"
                          )}
                        </span>
                        <div className="inline-flex rounded-[9px] bg-[#f2f5fa] p-1 border border-[#d0d9e6]">
                          {(["all", "assigned"] as const).map((scope) => (
                            <button
                              key={scope}
                              type="button"
                              onClick={() => {
                                setAccDraftScope(scope);
                                setAccDirty(true);
                              }}
                              className={clsx(
                                "px-3 py-1.5 rounded-[7px] text-[12.5px] font-bold transition cursor-pointer",
                                accDraftScope === scope
                                  ? "bg-white text-[#0f64ae] shadow-xs"
                                  : "text-[#4e5e75] hover:text-[#182436]"
                              )}
                            >
                              {scope === "all"
                                ? t("All clients", "كل العملاء")
                                : t(
                                    "Assigned clients only",
                                    "العملاء المعيّنون فقط"
                                  )}
                            </button>
                          ))}
                        </div>
                      </div>

                      {accDraftScope === "assigned" && (
                        <div className="relative flex flex-wrap items-center gap-2">
                          {accDraftClientIds.map((cid) => (
                            <span
                              key={cid}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#eef6ff] border border-[#bfdbfe] text-[12px] font-semibold text-[#0f64ae]"
                            >
                              {clientLabelMap.get(cid) || cid}
                              <button
                                type="button"
                                onClick={() => {
                                  setAccDraftClientIds((prev) =>
                                    prev.filter((id) => id !== cid)
                                  );
                                  setAccDirty(true);
                                }}
                                className="hover:text-[#1e3a8a] cursor-pointer"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                          <button
                            type="button"
                            onClick={() => setShowClientPicker((v) => !v)}
                            className="inline-flex items-center px-2.5 py-1 rounded-full border border-dashed border-[#94a3b8] text-[12px] font-semibold text-[#334155] hover:bg-[#f8fafc] cursor-pointer"
                          >
                            + {t("Add clients", "إضافة عملاء")}
                          </button>

                          {showClientPicker && (
                            <div className="absolute top-full start-0 mt-1 z-30 w-[260px] max-h-[220px] overflow-y-auto rounded-[10px] border border-[#d0d9e6] bg-white shadow-lg p-1.5">
                              {clients.length === 0 ? (
                                <p className="text-[12px] text-[#64748b] p-2">
                                  {t("No clients found.", "لا يوجد عملاء.")}
                                </p>
                              ) : (
                                clients.map((c) => {
                                  const selected = accDraftClientIds.includes(c.id);
                                  return (
                                    <button
                                      key={c.id}
                                      type="button"
                                      onClick={() => {
                                        setAccDraftClientIds((prev) =>
                                          selected
                                            ? prev.filter((id) => id !== c.id)
                                            : [...prev, c.id]
                                        );
                                        setAccDirty(true);
                                      }}
                                      className={clsx(
                                        "w-full text-start px-2.5 py-1.5 rounded-[7px] text-[12.5px] flex items-center justify-between cursor-pointer",
                                        selected
                                          ? "bg-[#eef6ff] text-[#0f64ae] font-bold"
                                          : "hover:bg-[#f8fafc] text-[#182436]"
                                      )}
                                    >
                                      <span className="truncate">
                                        {c.company || c.name || c.email}
                                      </span>
                                      {selected && <span>✓</span>}
                                    </button>
                                  );
                                })
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 5-item legend for account overrides */}
                  <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#4e5e75]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded bg-[#0062e6] text-white inline-flex items-center justify-center text-[10px]">
                        ✓
                      </span>
                      {t("Allowed", "مسموح")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded border border-[#cbd5e1] bg-white inline-flex items-center justify-center" />
                      {t("Not allowed", "غير مسموح")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded bg-[#16a34a] text-white inline-flex items-center justify-center text-[10px]">
                        ✓
                      </span>
                      {t("Allowed for this account only", "مسموح لهذا الحساب فقط")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded bg-[#ef4444] text-white inline-flex items-center justify-center text-[10px]">
                        ×
                      </span>
                      {t("Blocked for this account only", "محظور لهذا الحساب فقط")}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-4 rounded bg-[#e8edf4] text-[#64748b] inline-flex items-center justify-center text-[10px]">
                        🔒
                      </span>
                      {t("Admin only", "للمدير فقط")}
                    </span>
                  </div>
                </div>

                <PermissionMatrixTable
                  lang={lang}
                  matrix={effectiveAccountMatrix}
                  baseMatrix={activeAccountBaseRole.permissions}
                  locked={accDraftRoleId === "admin"}
                  onToggle={toggleAccountCell}
                />

                <div className="px-6 py-4 bg-[#f8fafc] border-t border-[#e8edf4] flex flex-wrap items-center justify-between gap-3">
                  <span
                    className={clsx(
                      "text-[13px] font-semibold",
                      accDirty ? "text-[#b45309]" : "text-[#64748b]"
                    )}
                  >
                    {accDirty
                      ? t("You have unsaved changes", "لديك تغييرات غير محفوظة")
                      : t("No unsaved changes", "لا توجد تغييرات غير محفوظة")}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={!accDirty || saving}
                      onClick={() => {
                        setAccDraftRoleId(selectedAccount.staffRoleId);
                        setAccDraftScope(selectedAccount.clientScope);
                        setAccDraftClientIds([...selectedAccount.assignedClientIds]);
                        setAccDraftOverrides(
                          JSON.parse(JSON.stringify(selectedAccount.customPermissions || {}))
                        );
                        setAccDirty(false);
                      }}
                      className="h-[38px] px-4 rounded-[8px] border border-[#d0d9e6] bg-white text-[13px] font-bold text-[#182436] disabled:opacity-45 cursor-pointer"
                    >
                      {t("Discard", "تراجع")}
                    </button>
                    <button
                      type="button"
                      disabled={!accDirty || saving}
                      onClick={handleSaveAccount}
                      className="h-[38px] px-4 rounded-[8px] bg-[#0062e6] hover:bg-[#0050c4] text-[13px] font-bold text-white disabled:opacity-45 cursor-pointer"
                    >
                      {saving
                        ? t("Saving...", "جاري الحفظ...")
                        : t("Save changes", "حفظ التغييرات")}
                    </button>
                  </div>
                </div>
              </>
            ) : null}
          </section>
        </div>
      )}

      {/* ── ADD ACCOUNT MODAL ── */}
      {showAddAccountModal &&
        createPortal(
          <div
            dir={isArabic ? "rtl" : "ltr"}
            className="fixed inset-0 z-[999] bg-[#061426]/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowAddAccountModal(false)}
          >
            <form
              onSubmit={handleSubmitAddAccount}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[540px] rounded-[16px] bg-white border border-[#d0d9e6] shadow-2xl p-6 space-y-4"
            >
              <div>
                <h3 className="text-[18px] font-extrabold text-[#061426]">
                  {t("Add account", "إضافة حساب")}
                </h3>
                <p className="text-[13px] text-[#4e5e75] mt-1">
                  {t(
                    "The new account starts with the permissions of its role. You can change them after it is created.",
                    "يبدأ الحساب الجديد بصلاحيات دوره، ويمكنك تعديلها بعد إنشائه."
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[12px] font-bold text-[#182436]">
                    {t("First name", "الاسم الأول")} *
                  </span>
                  <input
                    required
                    value={addFirstName}
                    onChange={(e) => setAddFirstName(e.target.value)}
                    className="w-full h-[40px] px-3 rounded-[8px] border border-[#cbd5e1] text-[13px] focus:outline-none focus:border-[#0062e6]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[12px] font-bold text-[#182436]">
                    {t("Last name", "اسم العائلة")} *
                  </span>
                  <input
                    required
                    value={addLastName}
                    onChange={(e) => setAddLastName(e.target.value)}
                    className="w-full h-[40px] px-3 rounded-[8px] border border-[#cbd5e1] text-[13px] focus:outline-none focus:border-[#0062e6]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[12px] font-bold text-[#182436]">
                  {t("Work email", "البريد الإلكتروني للعمل")} *
                </span>
                <input
                  type="email"
                  required
                  value={addEmail}
                  onChange={(e) => setAddEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full h-[40px] px-3 rounded-[8px] border border-[#cbd5e1] text-[13px] focus:outline-none focus:border-[#0062e6]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[12px] font-bold text-[#182436]">
                  {t("Role", "الدور")}
                </span>
                <select
                  value={addRoleId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setAddRoleId(nextId);
                    const found = roles.find((r) => r.id === nextId);
                    if (found) setAddClientScope(found.clientScope);
                  }}
                  className="w-full h-[40px] px-3 rounded-[8px] border border-[#cbd5e1] text-[13px] bg-white focus:outline-none focus:border-[#0062e6]"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {roleDisplayName(r, lang)}
                    </option>
                  ))}
                </select>
              </label>

              {addRoleId !== "admin" && (
                <div className="space-y-1.5">
                  <span className="text-[12px] font-bold text-[#182436] block">
                    {t(
                      "Which clients can this account see?",
                      "أي عملاء يمكن لهذا الحساب رؤيتهم؟"
                    )}
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(["all", "assigned"] as const).map((scope) => (
                      <button
                        key={scope}
                        type="button"
                        onClick={() => setAddClientScope(scope)}
                        className={clsx(
                          "h-[40px] rounded-[8px] border text-[13px] font-semibold transition cursor-pointer",
                          addClientScope === scope
                            ? "border-[#0062e6] bg-[#eef6ff] text-[#0f64ae]"
                            : "border-[#d0d9e6] bg-white text-[#4e5e75]"
                        )}
                      >
                        {scope === "all"
                          ? t("All clients", "كل العملاء")
                          : t("Assigned clients only", "العملاء المعيّنون فقط")}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <p className="text-[12px] text-[#64748b]">
                {t(
                  "An email invitation is sent so the person can set their own password.",
                  "يتم إنشاء رابط دعوة لكي يعيّن الموظف كلمة المرور الخاصة به."
                )}
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAccountModal(false)}
                  className="h-[40px] px-4 rounded-[8px] border border-[#d0d9e6] text-[13px] font-bold text-[#182436] cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="submit"
                  disabled={addSubmitting}
                  className="h-[40px] px-5 rounded-[8px] bg-[#0062e6] hover:bg-[#0050c4] text-[13px] font-bold text-white disabled:opacity-50 cursor-pointer"
                >
                  {addSubmitting
                    ? t("Creating...", "جاري الإنشاء...")
                    : t("Send invitation", "إرسال الدعوة")}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* ── NEW / DUPLICATE / RENAME ROLE MODAL ── */}
      {showNewRoleModal &&
        createPortal(
          <div
            dir={isArabic ? "rtl" : "ltr"}
            className="fixed inset-0 z-[999] bg-[#061426]/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowNewRoleModal(false)}
          >
            <form
              onSubmit={handleSubmitRoleModal}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[500px] rounded-[16px] bg-white border border-[#d0d9e6] shadow-2xl p-6 space-y-4"
            >
              <div>
                <h3 className="text-[18px] font-extrabold text-[#061426]">
                  {roleModalMode === "rename"
                    ? t("Rename role", "إعادة تسمية الدور")
                    : roleModalMode === "duplicate"
                    ? t("Duplicate role", "نسخ الدور")
                    : t("New role", "دور جديد")}
                </h3>
                <p className="text-[13px] text-[#4e5e75] mt-1">
                  {t(
                    "Name the role, then choose where its first permissions come from.",
                    "اختر اسماً للدور ثم حدد مصدر صلاحياته الابتدائية."
                  )}
                </p>
              </div>

              <label className="block space-y-1">
                <span className="text-[12px] font-bold text-[#182436]">
                  {t("Role name", "اسم الدور")} *
                </span>
                <input
                  required
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder={t("e.g. Account Manager", "مثال: مدير حسابات")}
                  className="w-full h-[40px] px-3 rounded-[8px] border border-[#cbd5e1] text-[13px] focus:outline-none focus:border-[#0062e6]"
                />
              </label>

              {roleModalMode !== "rename" && (
                <label className="block space-y-1">
                  <span className="text-[12px] font-bold text-[#182436]">
                    {t("Copy permissions from", "نسخ الصلاحيات من")}
                  </span>
                  <select
                    value={newRoleCopyFrom}
                    onChange={(e) => setNewRoleCopyFrom(e.target.value)}
                    className="w-full h-[40px] px-3 rounded-[8px] border border-[#cbd5e1] text-[13px] bg-white focus:outline-none focus:border-[#0062e6]"
                  >
                    <option value="">
                      {t("Start with no permissions", "البدء بدون صلاحيات")}
                    </option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {roleDisplayName(r, lang)}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <p className="text-[12px] text-[#64748b]">
                {t(
                  "Nothing is shared with anyone until you add accounts to this role.",
                  "لا يتم منح أي صلاحية لأي شخص حتى تضيف حسابات لهذا الدور."
                )}
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewRoleModal(false)}
                  className="h-[40px] px-4 rounded-[8px] border border-[#d0d9e6] text-[13px] font-bold text-[#182436] cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-[40px] px-5 rounded-[8px] bg-[#0062e6] hover:bg-[#0050c4] text-[13px] font-bold text-white disabled:opacity-50 cursor-pointer"
                >
                  {roleModalMode === "rename"
                    ? t("Save name", "حفظ الاسم")
                    : t("Create role", "إنشاء الدور")}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
    </div>
  );
}

function PermissionMatrixTable({
  lang,
  matrix,
  baseMatrix,
  locked,
  onToggle,
}: {
  lang: "en" | "ar";
  matrix: PermissionMatrix;
  baseMatrix?: PermissionMatrix;
  locked: boolean;
  onToggle: (area: PermissionArea, action: PermissionAction) => void;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse min-w-[680px]">
        <thead>
          <tr className="bg-[#f2f5fa] border-b border-[#e8edf4] text-[11.5px] font-bold text-[#4e5e75] uppercase tracking-wider">
            <th className="py-3 px-5 text-start w-[340px]">
              {lang === "ar" ? "القسم" : "Area"}
            </th>
            {ALL_PERMISSION_ACTIONS.map((action) => (
              <th key={action} className="py-3 px-2 text-center w-[92px]">
                {lang === "ar"
                  ? PERMISSION_ACTION_LABELS[action].ar
                  : PERMISSION_ACTION_LABELS[action].en}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERMISSION_GROUPS.map((group) => (
            <React.Fragment key={group.id}>
              <tr className="bg-[#f8fafc] border-y border-[#e8edf4]">
                <td
                  colSpan={6}
                  className="py-2 px-5 text-[11px] font-extrabold uppercase tracking-wider text-[#0f64ae]"
                >
                  {lang === "ar" ? group.labelAr : group.labelEn}
                </td>
              </tr>
              {group.areas.map((area) => (
                <tr
                  key={area.key}
                  className="border-b border-[#eef2f7] hover:bg-[#f8fafc]/60"
                >
                  <td className="py-3 px-5">
                    <div className="text-[13px] font-semibold text-[#182436]">
                      {lang === "ar" ? area.labelAr : area.labelEn}
                    </div>
                    {(area.hintEn || area.hintAr) && (
                      <div className="text-[11px] text-[#64748b] mt-0.5">
                        {lang === "ar" ? area.hintAr : area.hintEn}
                      </div>
                    )}
                  </td>
                  {ALL_PERMISSION_ACTIONS.map((action) => {
                    const checked = Boolean(matrix[area.key]?.[action]);
                    const isAdminLocked = locked || Boolean(area.adminOnly);
                    const inherited = baseMatrix
                      ? Boolean(baseMatrix[area.key]?.[action])
                      : checked;
                    const isCustomAllow = Boolean(baseMatrix && checked && !inherited);
                    const isCustomBlock = Boolean(baseMatrix && !checked && inherited);

                    return (
                      <td key={action} className="py-3 px-2 text-center">
                        {isAdminLocked ? (
                          <span
                            title={lang === "ar" ? "للمدير فقط" : "Admin only"}
                            className={clsx(
                              "w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[11px]",
                              checked
                                ? "bg-[#e8edf4] text-[#475569]"
                                : "bg-[#f1f5f9] text-[#94a3b8]"
                            )}
                          >
                            {checked ? "✓" : "🔒"}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onToggle(area.key, action)}
                            aria-label={`${area.labelEn} — ${PERMISSION_ACTION_LABELS[action].en}`}
                            aria-pressed={checked}
                            className={clsx(
                              "w-6 h-6 rounded-[6px] inline-flex items-center justify-center text-[12px] font-bold transition cursor-pointer",
                              isCustomAllow
                                ? "bg-[#16a34a] text-white shadow-xs"
                                : isCustomBlock
                                ? "bg-[#ef4444] text-white shadow-xs"
                                : checked
                                ? "bg-[#0062e6] text-white hover:bg-[#0050c4]"
                                : "bg-white border border-[#cbd5e1] hover:border-[#0062e6]"
                            )}
                          >
                            {isCustomBlock ? "×" : checked ? "✓" : ""}
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
