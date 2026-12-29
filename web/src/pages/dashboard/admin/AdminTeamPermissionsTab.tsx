/**
 * @file src/pages/dashboard/admin/AdminTeamPermissionsTab.tsx
 * @description Pixel-accurate full-stack Admin Team & Permissions Matrix matching
 *              Figma `4539:33034` (`4539:33035`, `4539:33747`, `4539:34477`,
 *              `4540:34614`, `4540:35033`) in EN (LTR) and AR (RTL).
 */

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { clsx } from "clsx";
import { useAuth } from "../../../contexts/AuthContext";
import { useLanguage } from "../../../contexts/LanguageContext";
import { AdminSubHeaderBar } from "../../../components/layout/AdminGlassShell";
import { ClientProfile } from "../../../services/rfqService";
import {
  ALL_PERMISSION_ACTIONS,
  AREA_APPLICABLE_ACTIONS,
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

/* ── Crisp Inline SVGs (zero emojis) ── */
const IconSearch = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0 text-[#4e5e75]">
    <circle cx="7.25" cy="7.25" r="4.75" stroke="currentColor" strokeWidth="1.5" />
    <path d="M10.8 10.8L13.5 13.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

const IconChevron = ({ open }: { open: boolean }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 14 14"
    fill="none"
    className={clsx("shrink-0 text-[#4e5e75] transition-transform", !open && "-rotate-90 rtl:rotate-90")}
  >
    <path d="M3.5 5.25L7 8.75L10.5 5.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconCheck = ({ size = 12, className = "" }: { size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" fill="none" className={className}>
    <path d="M2.5 6.2L5 8.7L9.5 3.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconX = ({ size = 10, className = "" }: { size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 12 12" fill="none" className={className}>
    <path d="M3 3L9 9M9 3L3 9" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

const IconLock = ({ size = 12, className = "" }: { size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 14 14" fill="none" className={className}>
    <rect x="3" y="6.25" width="8" height="5.5" rx="1.4" stroke="currentColor" strokeWidth="1.3" />
    <path d="M4.75 6.25V4.75C4.75 3.507 5.757 2.5 7 2.5C8.243 2.5 9.25 3.507 9.25 4.75V6.25" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
  </svg>
);

const IconChevronDown = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="shrink-0 text-[#4e5e75] pointer-events-none">
    <path d="M4 6L8 10L12 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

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

function ScopeOptionButton({
  selected,
  label,
  onClick,
}: {
  selected: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "h-[44px] px-4 rounded-[8px] border-[1.5px] inline-flex items-center gap-2.5 text-[13.5px] font-semibold transition cursor-pointer w-full sm:w-auto sm:min-w-[200px]",
        selected
          ? "bg-[#eef6ff] border-[#0062e6] text-[#061426]"
          : "bg-white border-[#1c375c]/45 text-[#182436] hover:border-[#0062e6]/70"
      )}
    >
      <span
        className={clsx(
          "w-[18px] h-[18px] rounded-full inline-flex items-center justify-center shrink-0 transition",
          selected
            ? "bg-[#0062e6] text-white"
            : "border-[1.5px] border-[#1c375c]/65 bg-white"
        )}
      >
        {selected && <IconCheck size={10} />}
      </span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function MatrixCheckbox({
  checked,
  customAllow,
  customBlock,
  adminLocked,
  onClick,
  ariaLabel,
  title,
}: {
  checked: boolean;
  customAllow?: boolean;
  customBlock?: boolean;
  adminLocked?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
  title?: string;
}) {
  if (adminLocked) {
    return (
      <span
        title={title}
        className="w-[20px] h-[20px] rounded-[5px] bg-[#f2f5fa] border border-[#d0d9e6] text-[#8094b0] inline-flex items-center justify-center shrink-0"
      >
        <IconLock size={11} />
      </span>
    );
  }

  const interactive = Boolean(onClick);
  const cls = clsx(
    "w-[20px] h-[20px] rounded-[5px] inline-flex items-center justify-center shrink-0 transition",
    interactive && "cursor-pointer",
    customAllow
      ? "bg-[#0062e6] text-white border-[2px] border-[#f1a037] ring-1 ring-[#f1a037]/40"
      : customBlock
      ? "bg-white text-[#182436] border-[2px] border-[#f1a037]"
      : checked
      ? "bg-[#0062e6] text-white hover:bg-[#0050c4]"
      : "bg-white border-[1.5px] border-[#aabacf] hover:border-[#0062e6]"
  );

  if (!interactive) {
    return (
      <span className={cls} aria-hidden="true">
        {customBlock ? <IconX size={9} /> : checked ? <IconCheck size={11} /> : null}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={checked}
      className={cls}
    >
      {customBlock ? <IconX size={9} /> : checked ? <IconCheck size={11} /> : null}
    </button>
  );
}

export function AdminTeamPermissionsTab({
  clients,
  onToast,
  onError,
}: AdminTeamPermissionsTabProps) {
  const navigate = useNavigate();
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

  const [searchQuery, setSearchQuery] = useState("");
  const [expandedRoles, setExpandedRoles] = useState<Record<string, boolean>>({
    admin: true,
    operations: true,
    sales: true,
  });

  const [selection, setSelection] = useState<Selection>({
    kind: "role",
    roleId: "sales",
  });

  // Draft state for currently selected Role
  const [roleDraftScope, setRoleDraftScope] =
    useState<ClientVisibilityScope>("all");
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
        setExpandedRoles((prev) => {
          const next = { ...prev };
          for (const r of nextRoles) {
            if (next[r.id] === undefined) next[r.id] = true;
          }
          return next;
        });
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
        setAccDraftOverrides(
          JSON.parse(JSON.stringify(a.customPermissions || {}))
        );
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

  const filteredRoleGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return roles
      .map((role) => {
        const members = accountsByRole.get(role.id) || [];
        if (!q) return { role, members };
        const roleMatch =
          role.name.toLowerCase().includes(q) ||
          (role.nameAr || "").toLowerCase().includes(q);
        const matchingMembers = members.filter(
          (m) =>
            m.displayName.toLowerCase().includes(q) ||
            m.email.toLowerCase().includes(q)
        );
        if (roleMatch) return { role, members };
        if (matchingMembers.length > 0) return { role, members: matchingMembers };
        return null;
      })
      .filter((x): x is { role: StaffRoleRecord; members: StaffAccountRecord[] } =>
        Boolean(x)
      );
  }, [roles, accountsByRole, searchQuery]);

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
        onToast(
          t(`Renamed role to ${saved.name}.`, `تم تغيير اسم الدور إلى ${saved.name}.`)
        );
      } else {
        const permissions = copySource
          ? clonePermissionMatrix(copySource.permissions)
          : createEmptyPermissionMatrix();
        const saved = isRealAccount
          ? await saveStaffRoleApi({
              name: trimmed,
              copyFromRoleId: newRoleCopyFrom || undefined,
              clientScope: copySource?.clientScope || "all",
              permissions,
            })
          : {
              id: slugifyLocal(trimmed),
              name: trimmed,
              isSystem: false,
              clientScope: (copySource?.clientScope || "all") as ClientVisibilityScope,
              permissions,
            };
        setRoles((prev) => [...prev, saved]);
        setExpandedRoles((prev) => ({ ...prev, [saved.id]: true }));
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
    <div dir={isArabic ? "rtl" : "ltr"} className="w-full">
      {/* Sub-header Breadcrumb Bar matching Figma 4539:33034 */}
      <AdminSubHeaderBar
        breadcrumbs={[
          {
            label: t("Admin", "الإدارة"),
            onClick: () => navigate("/dashboard?tab=dashboard"),
          },
          { label: t("Team & permissions", "الفريق والصلاحيات") },
        ]}
      />

      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-6 pb-8 space-y-5">
        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[24px] leading-[32px] font-bold text-[#061426] tracking-[-0.015em]">
              {t("Team & permissions", "الفريق والصلاحيات")}
            </h1>
            <p className="text-[13px] leading-[20px] font-medium text-[#4e5e75] mt-1">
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
              className="h-[40px] px-[20px] rounded-[8px] border-[1.5px] border-[#0c2340] bg-white hover:bg-[#f8fafc] text-[14px] font-bold text-[#061426] transition cursor-pointer"
            >
              {t("New role", "دور جديد")}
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
              className="h-[40px] px-[20px] rounded-[8px] bg-[#f1a037] hover:bg-[#e0922b] text-[14px] font-bold text-[#061426] transition cursor-pointer"
            >
              {t("Add account", "إضافة حساب")}
            </button>
          </div>
        </div>

        {/* Password setup invite link banner (when real Cloud Function returns link) */}
        {inviteLinkBanner && (
          <div className="rounded-[12px] border border-[#0f64ae]/25 bg-[#eef6ff] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-[#061426]">
                {t(
                  `Password setup link ready for ${inviteLinkBanner.email}`,
                  `رابط تعيين كلمة المرور جاهز لـ ${inviteLinkBanner.email}`
                )}
              </p>
              <p className="text-[12px] text-[#0f64ae] truncate max-w-[680px]">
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
                className="px-3 py-1.5 rounded-[7px] bg-[#0062e6] text-white text-[12px] font-bold cursor-pointer"
              >
                {t("Copy link", "نسخ الرابط")}
              </button>
              <button
                type="button"
                onClick={() => setInviteLinkBanner(null)}
                className="px-2.5 py-1.5 rounded-[7px] text-[#0f64ae] text-[12px] font-bold hover:bg-white cursor-pointer"
              >
                {t("Dismiss", "إغلاق")}
              </button>
            </div>
          </div>
        )}

        {/* Clean Underline Sub-tabs (no count pill per Figma 4539:33035) */}
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => setSubTab("roles")}
            className={clsx(
              "px-1 py-2.5 text-[13px] font-semibold border-b-2 transition cursor-pointer",
              subTab === "roles"
                ? "border-[#3f9beb] text-[#0f64ae]"
                : "border-transparent text-[#182436] hover:text-[#0f64ae]"
            )}
          >
            {t("Roles & accounts", "الأدوار والحسابات")}
          </button>

          <button
            type="button"
            onClick={() => setSubTab("compare")}
            className={clsx(
              "px-1 py-2.5 text-[13px] font-semibold border-b-2 transition cursor-pointer",
              subTab === "compare"
                ? "border-[#3f9beb] text-[#0f64ae]"
                : "border-transparent text-[#182436] hover:text-[#0f64ae]"
            )}
          >
            {t("Compare roles", "مقارنة الأدوار")}
          </button>
        </div>

        {loading ? (
          <div className="rounded-[16px] bg-white/95 border border-white shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] p-12 text-center text-[14px] text-[#4e5e75]">
            {t("Loading team and permissions...", "جاري تحميل الفريق والصلاحيات...")}
          </div>
        ) : subTab === "compare" ? (
          /* ── COMPARE ROLES VIEW (Figma 4539:34477) ── */
          <div className="rounded-[16px] bg-white/95 border border-white shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] p-6 space-y-4">
            <h2 className="text-[16px] font-bold text-[#061426]">
              {t("What each role can do", "ما الذي يمكن لكل دور فعله")}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse min-w-[680px]">
                <thead>
                  <tr className="bg-[#f2f5fa] text-[12px] font-bold text-[#182436]">
                    <th className="py-2.5 px-4 text-start rounded-s-[8px] w-[36%]">
                      {t("Area", "القسم")}
                    </th>
                    {roles.map((r, idx) => (
                      <th
                        key={r.id}
                        className={clsx(
                          "py-2.5 px-4 text-start",
                          idx === roles.length - 1 && "rounded-e-[8px]"
                        )}
                      >
                        {roleDisplayName(r, lang)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PERMISSION_GROUPS.map((group) => (
                    <React.Fragment key={group.id}>
                      <tr>
                        <td
                          colSpan={roles.length + 1}
                          className="pt-4 pb-2 px-4 text-[12px] font-bold text-[#0062e6]"
                        >
                          {lang === "ar" ? group.labelAr : group.labelEn}
                        </td>
                      </tr>
                      {group.areas.map((area) => (
                        <tr
                          key={area.key}
                          className="border-b border-[#e8edf4]/90 last:border-b-0"
                        >
                          <td className="py-3 px-4 text-[13px] font-semibold text-[#182436]">
                            {lang === "ar" ? area.labelAr : area.labelEn}
                          </td>
                          {roles.map((r) => {
                            const summary = summarizeRoleAreaAccess(r, area.key, lang);
                            return (
                              <td key={r.id} className="py-3 px-4 text-[13px]">
                                <span
                                  className={clsx(
                                    summary.tone === "full" &&
                                      "font-semibold text-[#0062e6]",
                                    summary.tone === "partial" &&
                                      "font-semibold text-[#061426]",
                                    summary.tone === "view" &&
                                      "font-medium text-[#182436]",
                                    summary.tone === "none" &&
                                      "font-medium text-[#94a3b8]"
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
          /* ── ROLES & ACCOUNTS SPLIT VIEW (Figma 4539:33035 & 4539:33747) ── */
          <div className="flex flex-col lg:flex-row gap-5 items-start">
            {/* Left Sidebar */}
            <aside className="w-full lg:w-[272px] shrink-0 rounded-[16px] bg-white/95 border border-white shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] p-[14px] space-y-3">
              {/* Search Box */}
              <div className="h-[38px] px-3 rounded-[8px] border-[1.5px] border-[#0c2340]/45 bg-white flex items-center gap-2 focus-within:border-[#0062e6]">
                <IconSearch />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t(
                    "Search role or account...",
                    "ابحث عن دور أو حساب..."
                  )}
                  className="flex-1 min-w-0 bg-transparent text-[13px] font-medium text-[#061426] placeholder:text-[#64748b] focus:outline-none"
                />
              </div>

              {/* Roles & nested accounts */}
              <div className="space-y-2">
                {filteredRoleGroups.map(({ role, members }) => {
                  const isRoleSelected =
                    selection.kind === "role" && selection.roleId === role.id;
                  const isExpanded = expandedRoles[role.id] !== false;
                  const roleCountText =
                    role.id === "admin"
                      ? t(
                          `${members.length} ${members.length === 1 ? "account" : "accounts"} · full access`,
                          `${members.length} حساب · صلاحية كاملة`
                        )
                      : t(
                          `${members.length} ${members.length === 1 ? "account" : "accounts"}`,
                          `${members.length} حسابات`
                        );

                  return (
                    <div key={role.id} className="space-y-1">
                      <div
                        className={clsx(
                          "w-full flex items-center gap-2 px-2.5 py-2 rounded-[10px] transition",
                          isRoleSelected
                            ? "bg-[#eef6ff] border-[1.5px] border-[#3f9beb]"
                            : "border-[1.5px] border-transparent hover:bg-[#f2f5fa]"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRoles((prev) => ({
                              ...prev,
                              [role.id]: !isExpanded,
                            }))
                          }
                          aria-label={t("Toggle group", "فتح أو طي المجموعة")}
                          className="p-0.5 cursor-pointer"
                        >
                          <IconChevron open={isExpanded} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSelection({ kind: "role", roleId: role.id })
                          }
                          className="flex-1 min-w-0 text-start cursor-pointer"
                        >
                          <div className="text-[13px] font-bold text-[#061426] truncate">
                            {roleDisplayName(role, lang)}
                          </div>
                          <div className="text-[11px] font-medium text-[#4e5e75] truncate">
                            {roleCountText}
                          </div>
                        </button>
                      </div>

                      {isExpanded && members.length > 0 && (
                        <div className="space-y-0.5 ps-4">
                          {members.map((acc) => {
                            const isAccSelected =
                              selection.kind === "account" &&
                              selection.uid === acc.uid;
                            const customCnt = countCustomOverrides(
                              role,
                              acc.customPermissions
                            );
                            const isSelf =
                              acc.uid === user?.uid ||
                              acc.uid === "demo-admin-ia";

                            return (
                              <button
                                key={acc.uid}
                                type="button"
                                onClick={() =>
                                  setSelection({ kind: "account", uid: acc.uid })
                                }
                                className={clsx(
                                  "w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-start transition cursor-pointer",
                                  isAccSelected
                                    ? "bg-[#eef6ff] border-[1.5px] border-[#3f9beb]"
                                    : "border-[1.5px] border-transparent hover:bg-[#f2f5fa]"
                                )}
                              >
                                <span className="w-[30px] h-[30px] rounded-full bg-[#e8f1ff] text-[#0050c4] text-[11px] font-bold inline-flex items-center justify-center shrink-0">
                                  {getInitials(acc.displayName)}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="text-[12.5px] font-bold text-[#061426] truncate">
                                    {acc.displayName}
                                  </div>
                                  <div
                                    className={clsx(
                                      "text-[11px] truncate",
                                      acc.status === "suspended"
                                        ? "text-[#b91c1c] font-semibold"
                                        : "text-[#4e5e75] font-medium"
                                    )}
                                  >
                                    {acc.status === "suspended"
                                      ? t("Suspended", "موقوف")
                                      : isSelf
                                      ? t("You", "أنت")
                                      : customCnt > 0
                                      ? t(
                                          `${customCnt} custom permissions`,
                                          `${customCnt} صلاحيات مخصصة`
                                        )
                                      : t("Follows role", "يتبع الدور")}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
                {isRealAccount && accounts.length === 0 && (
                  <p className="text-[12px] text-[#4e5e75] px-2 pt-1">
                    {t(
                      "No staff accounts yet. Click Add account to invite your team.",
                      "لا توجد حسابات موظفين بعد. اضغط إضافة حساب لدعوة فريقك."
                    )}
                  </p>
                )}
              </div>
            </aside>

            {/* Right Panel: Selected Role OR Account */}
            <section className="flex-1 min-w-0 w-full rounded-[16px] bg-white/95 border border-white shadow-[2px_8px_22px_0px_rgba(10,31,61,0.08)] p-6 space-y-5">
              {selection.kind === "role" && selectedRole ? (
                <>
                  {/* Role Header */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h2 className="text-[20px] font-bold text-[#061426]">
                            {roleDisplayName(selectedRole, lang)}
                          </h2>
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e8f1ff] text-[#0050c4] text-[10.5px] font-bold uppercase tracking-[0.5px]">
                            <span className="w-[5px] h-[5px] bg-[#0062e6]" />
                            {t("ROLE", "دور")}
                          </span>
                        </div>
                        <p className="text-[12.5px] font-medium text-[#4e5e75] mt-1">
                          {t(
                            `Default permissions for all ${(accountsByRole.get(selectedRole.id) || []).length} ${selectedRole.name} accounts.`,
                            `الصلاحيات الافتراضية لجميع حسابات ${roleDisplayName(selectedRole, "ar")} (${(accountsByRole.get(selectedRole.id) || []).length}).`
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 pt-1">
                        <button
                          type="button"
                          onClick={() => openRoleModal("duplicate")}
                          className="text-[13px] font-bold text-[#0062e6] hover:text-[#0050c4] cursor-pointer"
                        >
                          {t("Duplicate role", "نسخ الدور")}
                        </button>
                        {!selectedRole.isSystem && (
                          <>
                            <button
                              type="button"
                              onClick={() => openRoleModal("rename")}
                              className="text-[13px] font-bold text-[#0062e6] hover:text-[#0050c4] cursor-pointer"
                            >
                              {t("Rename", "إعادة تسمية")}
                            </button>
                            {(accountsByRole.get(selectedRole.id) || []).length === 0 && (
                              <button
                                type="button"
                                onClick={handleDeleteRole}
                                className="text-[13px] font-bold text-[#b91c1c] hover:text-[#991b1b] cursor-pointer"
                              >
                                {t("Delete", "حذف")}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Client visibility scope */}
                    {selectedRole.id !== "admin" && (
                      <div className="space-y-2">
                        <p className="text-[12.5px] font-bold text-[#061426]">
                          {t(
                            "Which clients can this role see?",
                            "أي عملاء يمكن لهذا الدور رؤيتهم؟"
                          )}
                        </p>
                        <div className="flex flex-wrap items-center gap-3">
                          <ScopeOptionButton
                            selected={roleDraftScope === "all"}
                            label={t("All clients", "كل العملاء")}
                            onClick={() => {
                              setRoleDraftScope("all");
                              setRoleDirty(true);
                            }}
                          />
                          <ScopeOptionButton
                            selected={roleDraftScope === "assigned"}
                            label={t(
                              "Assigned clients only",
                              "العملاء المعيّنون فقط"
                            )}
                            onClick={() => {
                              setRoleDraftScope("assigned");
                              setRoleDirty(true);
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {/* 3-item Role Legend */}
                    <div className="flex flex-wrap items-center gap-5 pt-1 text-[12px] font-medium text-[#4e5e75]">
                      <span className="inline-flex items-center gap-2">
                        <MatrixCheckbox checked />
                        {t("Allowed", "مسموح")}
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <MatrixCheckbox checked={false} />
                        {t("Not allowed", "غير مسموح")}
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <MatrixCheckbox checked={false} adminLocked />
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

                  {/* Bottom Action Bar */}
                  <div className="pt-4 border-t border-[#e8edf4] flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[12.5px] font-medium text-[#4e5e75]">
                      {roleDirty
                        ? t("You have unsaved changes", "لديك تغييرات غير محفوظة")
                        : t("No unsaved changes", "لا توجد تغييرات غير محفوظة")}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={!roleDirty || saving}
                        onClick={handleDiscardRole}
                        className={clsx(
                          "h-[40px] px-[20px] rounded-[8px] text-[13.5px] font-bold transition",
                          roleDirty && !saving
                            ? "border-[1.5px] border-[#0c2340] bg-white text-[#061426] hover:bg-[#f8fafc] cursor-pointer"
                            : "border border-[#d0d9e6] bg-[#f2f5fa] text-[#94a3b8] cursor-not-allowed"
                        )}
                      >
                        {t("Discard", "تراجع")}
                      </button>
                      <button
                        type="button"
                        disabled={!roleDirty || saving || selectedRole.id === "admin"}
                        onClick={handleSaveRole}
                        className={clsx(
                          "h-[40px] px-[20px] rounded-[8px] text-[13.5px] font-bold transition",
                          roleDirty && !saving && selectedRole.id !== "admin"
                            ? "bg-[#f1a037] hover:bg-[#e0922b] text-[#061426] cursor-pointer"
                            : "border border-[#d0d9e6] bg-[#f2f5fa] text-[#94a3b8] cursor-not-allowed"
                        )}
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
                  {/* Account Header */}
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h2 className="text-[20px] font-bold text-[#061426]">
                            {selectedAccount.displayName}
                          </h2>
                          {activeAccountOverrideCount > 0 ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#fff4dc] text-[#8a5a00] text-[10.5px] font-bold uppercase tracking-[0.5px]">
                              <span className="w-[5px] h-[5px] bg-[#f1a037]" />
                              {t(
                                `${activeAccountOverrideCount} custom permissions`,
                                `${activeAccountOverrideCount} صلاحيات مخصصة`
                              )}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#f2f5fa] text-[#4e5e75] text-[10.5px] font-bold uppercase tracking-[0.5px]">
                              {t("Follows role", "يتبع الدور")}
                            </span>
                          )}
                          {selectedAccount.status === "suspended" && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#fee2e2] text-[#b91c1c] text-[10.5px] font-bold uppercase">
                              {t("Suspended", "موقوف")}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[12.5px] font-medium text-[#4e5e75]">
                          <select
                            aria-label={t("Account role", "دور الحساب")}
                            value={accDraftRoleId}
                            onChange={(e) => {
                              setAccDraftRoleId(e.target.value);
                              setAccDraftOverrides({});
                              setAccDirty(true);
                            }}
                            className="bg-transparent font-semibold text-[#182436] hover:text-[#0062e6] focus:outline-none cursor-pointer"
                          >
                            {roles.map((r) => (
                              <option key={r.id} value={r.id}>
                                {roleDisplayName(r, lang)}
                              </option>
                            ))}
                          </select>
                          <span>·</span>
                          <span>{selectedAccount.email}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 pt-1">
                        <button
                          type="button"
                          disabled={saving || activeAccountOverrideCount === 0}
                          onClick={handleResetAccountToRole}
                          className="text-[13px] font-bold text-[#0062e6] hover:text-[#0050c4] disabled:opacity-40 cursor-pointer"
                        >
                          {t("Reset to role", "إعادة للدور")}
                        </button>
                        {selectedAccount.uid !== user?.uid &&
                          selectedAccount.uid !== "demo-admin-ia" && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={handleToggleSuspendAccount}
                              className="text-[13px] font-bold text-[#0062e6] hover:text-[#0050c4] disabled:opacity-40 cursor-pointer"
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
                      <div className="space-y-2.5">
                        <p className="text-[12.5px] font-bold text-[#061426]">
                          {t(
                            "Which clients can this account see?",
                            "أي عملاء يمكن لهذا الحساب رؤيتهم؟"
                          )}
                        </p>
                        <div className="flex flex-wrap items-center gap-3">
                          <ScopeOptionButton
                            selected={accDraftScope === "all"}
                            label={t("All clients", "كل العملاء")}
                            onClick={() => {
                              setAccDraftScope("all");
                              setAccDirty(true);
                            }}
                          />
                          <ScopeOptionButton
                            selected={accDraftScope === "assigned"}
                            label={t(
                              "Assigned clients only",
                              "العملاء المعيّنون فقط"
                            )}
                            onClick={() => {
                              setAccDraftScope("assigned");
                              setAccDirty(true);
                            }}
                          />
                        </div>

                        {accDraftScope === "assigned" && (
                          <div className="relative flex flex-wrap items-center gap-2 pt-1">
                            {accDraftClientIds.map((cid) => (
                              <span
                                key={cid}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[#e8f1ff] text-[#0050c4] text-[12px] font-semibold"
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
                                  aria-label={t("Remove client", "إزالة عميل")}
                                  className="hover:text-[#061426] cursor-pointer"
                                >
                                  <IconX size={8} />
                                </button>
                              </span>
                            ))}
                            <button
                              type="button"
                              onClick={() => setShowClientPicker((v) => !v)}
                              className="text-[12.5px] font-bold text-[#0062e6] hover:text-[#0050c4] px-1 cursor-pointer"
                            >
                              {t("Add clients", "إضافة عملاء")}
                            </button>

                            {showClientPicker && (
                              <div className="absolute top-full start-0 mt-1.5 z-30 w-[260px] max-h-[220px] overflow-y-auto rounded-[10px] border border-[#d0d9e6] bg-white shadow-lg p-1.5">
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
                                            ? "bg-[#eef6ff] text-[#0050c4] font-bold"
                                            : "hover:bg-[#f8fafc] text-[#182436]"
                                        )}
                                      >
                                        <span className="truncate">
                                          {c.company || c.name || c.email}
                                        </span>
                                        {selected && <IconCheck size={11} />}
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

                    {/* 5-item Account Legend matching Figma 4539:33747 */}
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-[12px] font-medium text-[#4e5e75]">
                      <span className="inline-flex items-center gap-2">
                        <MatrixCheckbox checked />
                        {t("Allowed", "مسموح")}
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <MatrixCheckbox checked={false} />
                        {t("Not allowed", "غير مسموح")}
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <MatrixCheckbox checked customAllow />
                        {t(
                          "Allowed for this account only",
                          "مسموح لهذا الحساب فقط"
                        )}
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <MatrixCheckbox checked={false} customBlock />
                        {t(
                          "Blocked for this account only",
                          "محظور لهذا الحساب فقط"
                        )}
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <MatrixCheckbox checked={false} adminLocked />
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

                  <div className="pt-4 border-t border-[#e8edf4] flex flex-wrap items-center justify-between gap-3">
                    <span className="text-[12.5px] font-medium text-[#4e5e75]">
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
                          setAccDraftClientIds([
                            ...selectedAccount.assignedClientIds,
                          ]);
                          setAccDraftOverrides(
                            JSON.parse(
                              JSON.stringify(
                                selectedAccount.customPermissions || {}
                              )
                            )
                          );
                          setAccDirty(false);
                        }}
                        className={clsx(
                          "h-[40px] px-[20px] rounded-[8px] text-[13.5px] font-bold transition",
                          accDirty && !saving
                            ? "border-[1.5px] border-[#0c2340] bg-white text-[#061426] hover:bg-[#f8fafc] cursor-pointer"
                            : "border border-[#d0d9e6] bg-[#f2f5fa] text-[#94a3b8] cursor-not-allowed"
                        )}
                      >
                        {t("Discard", "تراجع")}
                      </button>
                      <button
                        type="button"
                        disabled={!accDirty || saving}
                        onClick={handleSaveAccount}
                        className={clsx(
                          "h-[40px] px-[20px] rounded-[8px] text-[13.5px] font-bold transition",
                          accDirty && !saving
                            ? "bg-[#f1a037] hover:bg-[#e0922b] text-[#061426] cursor-pointer"
                            : "border border-[#d0d9e6] bg-[#f2f5fa] text-[#94a3b8] cursor-not-allowed"
                        )}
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
      </div>

      {/* ── ADD ACCOUNT DIALOG (Figma 4540:34614) ── */}
      {showAddAccountModal &&
        createPortal(
          <div
            dir={isArabic ? "rtl" : "ltr"}
            className="fixed inset-0 z-[999] bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowAddAccountModal(false)}
          >
            <form
              onSubmit={handleSubmitAddAccount}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[560px] rounded-[16px] bg-white border border-[#e8edf4] shadow-[0_24px_64px_rgba(6,20,38,0.28)] p-6 space-y-4"
            >
              <div>
                <h3 className="text-[20px] font-bold text-[#061426]">
                  {t("Add account", "إضافة حساب")}
                </h3>
                <p className="text-[13px] font-medium text-[#4e5e75] mt-1">
                  {t(
                    "The new account starts with the permissions of its role. You can change them after it is created.",
                    "يبدأ الحساب الجديد بصلاحيات دوره، ويمكنك تعديلها بعد إنشائه."
                  )}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block space-y-1.5">
                  <span className="text-[12.5px] font-bold text-[#061426]">
                    {t("First name", "الاسم الأول")}{" "}
                    <span className="text-[#d92d20]">*</span>
                  </span>
                  <input
                    required
                    value={addFirstName}
                    onChange={(e) => setAddFirstName(e.target.value)}
                    placeholder={t("Nour", "نور")}
                    className="w-full h-[42px] px-3.5 rounded-[8px] border-[1.5px] border-[#aabacf] text-[13.5px] font-semibold text-[#061426] placeholder:font-normal placeholder:text-[#94a3b8] focus:outline-none focus:border-[#0062e6]"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-[12.5px] font-bold text-[#061426]">
                    {t("Last name", "اسم العائلة")}{" "}
                    <span className="text-[#d92d20]">*</span>
                  </span>
                  <input
                    required
                    value={addLastName}
                    onChange={(e) => setAddLastName(e.target.value)}
                    placeholder={t("Adel", "عادل")}
                    className="w-full h-[42px] px-3.5 rounded-[8px] border-[1.5px] border-[#aabacf] text-[13.5px] font-semibold text-[#061426] placeholder:font-normal placeholder:text-[#94a3b8] focus:outline-none focus:border-[#0062e6]"
                  />
                </label>
              </div>

              <label className="block space-y-1.5">
                <span className="text-[12.5px] font-bold text-[#061426]">
                  {t("Work email", "البريد الإلكتروني للعمل")}{" "}
                  <span className="text-[#d92d20]">*</span>
                </span>
                <input
                  type="email"
                  required
                  value={addEmail}
                  onChange={(e) => setAddEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-[42px] px-3.5 rounded-[8px] border-[1.5px] border-[#aabacf] text-[13.5px] font-semibold text-[#061426] placeholder:font-normal placeholder:text-[#94a3b8] focus:outline-none focus:border-[#0062e6]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-[12.5px] font-bold text-[#061426]">
                  {t("Role", "الدور")} <span className="text-[#d92d20]">*</span>
                </span>
                <div className="relative">
                  <select
                    value={addRoleId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setAddRoleId(nextId);
                      const found = roles.find((r) => r.id === nextId);
                      if (found) setAddClientScope(found.clientScope);
                    }}
                    className="w-full h-[42px] ps-3.5 pe-9 rounded-[8px] border-[1.5px] border-[#aabacf] text-[13.5px] font-semibold text-[#061426] bg-white appearance-none focus:outline-none focus:border-[#0062e6] cursor-pointer"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {roleDisplayName(r, lang)}
                      </option>
                    ))}
                  </select>
                  <span className="absolute end-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    <IconChevronDown />
                  </span>
                </div>
              </label>

              {addRoleId !== "admin" && (
                <div className="space-y-2">
                  <span className="text-[12.5px] font-bold text-[#061426] block">
                    {t(
                      "Which clients can this account see?",
                      "أي عملاء يمكن لهذا الحساب رؤيتهم؟"
                    )}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <ScopeOptionButton
                      selected={addClientScope === "all"}
                      label={t("All clients", "كل العملاء")}
                      onClick={() => setAddClientScope("all")}
                    />
                    <ScopeOptionButton
                      selected={addClientScope === "assigned"}
                      label={t("Assigned clients only", "العملاء المعيّنون فقط")}
                      onClick={() => setAddClientScope("assigned")}
                    />
                  </div>
                </div>
              )}

              <p className="text-[12px] font-medium text-[#4e5e75]">
                {t(
                  "An email invitation is sent so the person can set their own password.",
                  "يتم إرسال دعوة بالبريد الإلكتروني لكي يعيّن الموظف كلمة المرور الخاصة به."
                )}
              </p>

              <div className="flex items-center justify-end gap-5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddAccountModal(false)}
                  className="text-[14px] font-bold text-[#0062e6] hover:text-[#0050c4] cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="submit"
                  disabled={addSubmitting}
                  className="h-[44px] px-[22px] rounded-[8px] bg-[#f1a037] hover:bg-[#e0922b] text-[14px] font-bold text-[#061426] disabled:opacity-50 cursor-pointer"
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

      {/* ── NEW / DUPLICATE / RENAME ROLE DIALOG (Figma 4540:35033) ── */}
      {showNewRoleModal &&
        createPortal(
          <div
            dir={isArabic ? "rtl" : "ltr"}
            className="fixed inset-0 z-[999] bg-[#061426]/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setShowNewRoleModal(false)}
          >
            <form
              onSubmit={handleSubmitRoleModal}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[560px] rounded-[16px] bg-white border border-[#e8edf4] shadow-[0_24px_64px_rgba(6,20,38,0.28)] p-6 space-y-4"
            >
              <div>
                <h3 className="text-[20px] font-bold text-[#061426]">
                  {roleModalMode === "rename"
                    ? t("Rename role", "إعادة تسمية الدور")
                    : roleModalMode === "duplicate"
                    ? t("Duplicate role", "نسخ الدور")
                    : t("New role", "دور جديد")}
                </h3>
                <p className="text-[13px] font-medium text-[#4e5e75] mt-1">
                  {t(
                    "Name the role, then choose where its first permissions come from.",
                    "اختر اسماً للدور ثم حدد مصدر صلاحياته الابتدائية."
                  )}
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-[12.5px] font-bold text-[#061426]">
                  {t("Role name", "اسم الدور")}{" "}
                  <span className="text-[#d92d20]">*</span>
                </span>
                <input
                  required
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder={t("Accounting", "المحاسبة")}
                  className="w-full h-[42px] px-3.5 rounded-[8px] border-[1.5px] border-[#aabacf] text-[13.5px] font-semibold text-[#061426] placeholder:font-normal placeholder:text-[#94a3b8] focus:outline-none focus:border-[#0062e6]"
                />
              </label>

              {roleModalMode !== "rename" && (
                <label className="block space-y-1.5">
                  <span className="text-[12.5px] font-bold text-[#061426]">
                    {t("Copy permissions from", "نسخ الصلاحيات من")}{" "}
                    <span className="text-[#d92d20]">*</span>
                  </span>
                  <div className="relative">
                    <select
                      value={newRoleCopyFrom}
                      onChange={(e) => setNewRoleCopyFrom(e.target.value)}
                      className="w-full h-[42px] ps-3.5 pe-9 rounded-[8px] border-[1.5px] border-[#aabacf] text-[13.5px] font-semibold text-[#061426] bg-white appearance-none focus:outline-none focus:border-[#0062e6] cursor-pointer"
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
                    <span className="absolute end-3 top-1/2 -translate-y-1/2 pointer-events-none">
                      <IconChevronDown />
                    </span>
                  </div>
                </label>
              )}

              <p className="text-[12px] font-medium text-[#4e5e75]">
                {t(
                  "Nothing is shared with anyone until you add accounts to this role.",
                  "لا يتم منح أي صلاحية لأي شخص حتى تضيف حسابات لهذا الدور."
                )}
              </p>

              <div className="flex items-center justify-end gap-5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewRoleModal(false)}
                  className="text-[14px] font-bold text-[#0062e6] hover:text-[#0050c4] cursor-pointer"
                >
                  {t("Cancel", "إلغاء")}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-[44px] px-[22px] rounded-[8px] bg-[#f1a037] hover:bg-[#e0922b] text-[14px] font-bold text-[#061426] disabled:opacity-50 cursor-pointer"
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
      <table className="w-full border-collapse min-w-[660px]">
        <thead>
          <tr className="bg-[#f2f5fa] text-[12px] font-bold text-[#182436]">
            <th className="py-2.5 px-4 text-start rounded-s-[8px] w-[42%]">
              {lang === "ar" ? "القسم" : "Area"}
            </th>
            {ALL_PERMISSION_ACTIONS.map((action, idx) => (
              <th
                key={action}
                className={clsx(
                  "py-2.5 px-2 text-center",
                  idx === ALL_PERMISSION_ACTIONS.length - 1 && "rounded-e-[8px]"
                )}
              >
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
              <tr>
                <td
                  colSpan={6}
                  className="pt-4 pb-2 px-4 text-[12px] font-bold text-[#0062e6]"
                >
                  {lang === "ar" ? group.labelAr : group.labelEn}
                </td>
              </tr>
              {group.areas.map((area) => {
                const applicable = AREA_APPLICABLE_ACTIONS[area.key];
                return (
                  <tr
                    key={area.key}
                    className="border-b border-[#e8edf4]/90 last:border-b-0 hover:bg-[#f8fafc]/50"
                  >
                    <td className="py-3 px-4">
                      <div className="text-[13px] font-semibold text-[#061426]">
                        {lang === "ar" ? area.labelAr : area.labelEn}
                      </div>
                      {(area.hintEn || area.hintAr) && (
                        <div className="text-[11px] font-medium text-[#4e5e75] mt-0.5">
                          {lang === "ar" ? area.hintAr : area.hintEn}
                        </div>
                      )}
                    </td>
                    {ALL_PERMISSION_ACTIONS.map((action) => {
                      if (!applicable.includes(action)) {
                        return (
                          <td
                            key={action}
                            className="py-3 px-2 text-center text-[13px] text-[#94a3b8]"
                          >
                            —
                          </td>
                        );
                      }

                      const checked = Boolean(matrix[area.key]?.[action]);
                      const isAdminLocked = locked || Boolean(area.adminOnly);
                      const inherited = baseMatrix
                        ? Boolean(baseMatrix[area.key]?.[action])
                        : checked;
                      const isCustomAllow = Boolean(
                        baseMatrix && checked && !inherited
                      );
                      const isCustomBlock = Boolean(
                        baseMatrix && !checked && inherited
                      );

                      return (
                        <td key={action} className="py-3 px-2 text-center">
                          <div className="inline-flex items-center justify-center">
                            <MatrixCheckbox
                              checked={checked}
                              customAllow={isCustomAllow}
                              customBlock={isCustomBlock}
                              adminLocked={isAdminLocked}
                              title={
                                isAdminLocked
                                  ? lang === "ar"
                                    ? "للمدير فقط"
                                    : "Admin only"
                                  : undefined
                              }
                              ariaLabel={`${area.labelEn} — ${PERMISSION_ACTION_LABELS[action].en}`}
                              onClick={
                                isAdminLocked
                                  ? undefined
                                  : () => onToggle(area.key, action)
                              }
                            />
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
