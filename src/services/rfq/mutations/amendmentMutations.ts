/**
 * @file src/services/rfq/mutations/amendmentMutations.ts
 * @description Admin direct request versioning and Client-Initiated Amendment
 *              two-stage Operations approval workflow mutations.
 */

import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "../../../config/firebase";
import {
  RfqRecord,
  RfqQuote,
  RfqVersionChange,
  RfqVersionEntry,
  RfqVersionSnapshot,
  RfqAmendment,
  AmendmentAuditEvent,
  CanonicalShipmentData,
} from "../../../types/domain";
import {
  createNotification,
  createAdminNotification,
} from "../../notificationService";
import { demoStore } from "../demoStore";
import {
  callCloudFunction,
  stripUndefinedDeep,
} from "./shared";

export interface PublishAdminRequestVersionInput {
  snapshot: RfqVersionSnapshot;
  previousSnapshot: RfqVersionSnapshot;
  changedFields: RfqVersionChange[];
  reason?: string;
  editedBy: string;
}

export interface PublishAdminRequestVersionResult {
  versionNumber: number;
  notifiedProviderCount: number;
  affectedOfferCount: number;
}

/**
 * Step: Admin publishes a new versioned edit of a request (Figma 4369:19098).
 * - Hard-locked from `approved` onward (`approved`, `in_progress`, `history`).
 * - Appends immutable Version 01 (if missing) + Version N entry into `versionHistory`.
 * - Updates `amendment` so Client & Provider amendment UI reflects the exact diff.
 * - Stage-aware: in `offer` / `quotation`, flags active quotes as `pending_reconfirmation`.
 * - Syncs Double-Blind projection `/providerRfqs/{rfqId}` and sends real-time notifications.
 */
export async function publishAdminRequestVersion(
  rfqId: string,
  input: PublishAdminRequestVersionInput
): Promise<PublishAdminRequestVersionResult> {
  const nowIso = new Date().toISOString();
  const formattedEn = new Date(nowIso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const formattedAr = new Date(nowIso).toLocaleString("ar-EG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const buildUpdatePayload = (curr: RfqRecord) => {
    if (["approved", "in_progress", "history"].includes(curr.stage)) {
      throw new Error(
        "Request editing is closed from Approved stage onward."
      );
    }

    const prevVersion = curr.versionNumber || 1;
    const nextVersion = prevVersion + 1;

    const existingHistory: RfqVersionEntry[] =
      curr.versionHistory && curr.versionHistory.length > 0
        ? [...curr.versionHistory]
        : [
            {
              version: 1,
              createdAt: curr.createdAt || nowIso,
              editedBy: curr.clientCompany || curr.clientName || "Client",
              role: "client",
              changedFields: [],
              snapshot: input.previousSnapshot,
            },
          ];

    const newEntry: RfqVersionEntry = {
      version: nextVersion,
      createdAt: nowIso,
      editedBy: input.editedBy,
      role: "admin",
      ...(input.reason?.trim() ? { reason: input.reason.trim() } : {}),
      changedFields: input.changedFields,
      snapshot: input.snapshot,
    };

    const nextHistory = [...existingHistory, newEntry];
    const nextRoute = `${input.snapshot.origin} ➔ ${input.snapshot.destination}`;
    const nextWeightLabel = `${input.snapshot.weightKg.toLocaleString("en-US")} kg`;

    const amendment: RfqAmendment = {
      publishedAtEn: formattedEn,
      publishedAtAr: formattedAr,
      changedFields: input.changedFields.map((c) => ({
        fieldEn: c.fieldEn,
        fieldAr: c.fieldAr,
        previousEn: c.previous,
        previousAr: c.previous,
        updatedEn: c.updated,
        updatedAr: c.updated,
        type: "modified",
      })),
    };

    // Stage-aware quote handling: keep active offers and flag pending_reconfirmation
    const isOfferOrQuotation =
      curr.stage === "offer" || curr.stage === "quotation";
    let affectedOfferCount = 0;
    const nextQuotes: RfqQuote[] = (curr.quotes || []).map((q) => {
      if (isOfferOrQuotation && q.status === "active") {
        affectedOfferCount += 1;
        return {
          ...q,
          revisionStatus: "pending_reconfirmation" as const,
          submittedAgainstVersion: q.submittedAgainstVersion ?? prevVersion,
        };
      }
      return q;
    });

    const mergedShipment: CanonicalShipmentData | undefined = curr.shipment
      ? {
          ...curr.shipment,
          common: {
            ...curr.shipment.common,
            operationType: input.snapshot.operationType,
            incoterm: input.snapshot.incoterm,
            cargo: input.snapshot.cargo,
            hsCode: input.snapshot.hsCode,
            ready: input.snapshot.ready,
            routingPreference: input.snapshot.routingPreference,
            notes: input.snapshot.clientNotes,
          },
          specific: {
            ...curr.shipment.specific,
            shipmentType: input.snapshot.shipmentType.toLowerCase() as
              | "fcl"
              | "lcl"
              | "ftl"
              | "ltl"
              | "",
            grossWeight: String(input.snapshot.weightKg),
            cargoWeight: String(input.snapshot.weightKg),
            cargoVolume:
              input.snapshot.volumeCbm !== undefined
                ? String(input.snapshot.volumeCbm)
                : curr.shipment.specific.cargoVolume,
            dangerousGoods: input.snapshot.dangerousGoods,
            refrigeratedCargo: input.snapshot.temperatureControl,
            fclServicePreference: input.snapshot.fclServicePreference,
          },
          paymentTerms: {
            ...curr.shipment.paymentTerms,
            type: input.snapshot.paymentTermsType,
          },
        }
      : undefined;

    const providerIdSet = new Set<string>(curr.dispatchedProviders || []);
    (curr.quotes || []).forEach((q) => {
      if (q.providerId) providerIdSet.add(q.providerId);
    });
    const providerIds = Array.from(providerIdSet);

    const newAuditEvents: AmendmentAuditEvent[] = [
      {
        id: `audit-${Date.now()}-1`,
        timestamp: nowIso,
        textEn: `${input.editedBy} published Version ${nextVersion < 10 ? `0${nextVersion}` : nextVersion} · ${input.changedFields.length} fields changed`,
        textAr: `نشر ${input.editedBy} الإصدار ${nextVersion < 10 ? `0${nextVersion}` : nextVersion} · تم تعديل ${input.changedFields.length} حقول`,
      },
      {
        id: `audit-${Date.now()}-2`,
        timestamp: nowIso,
        textEn:
          affectedOfferCount > 0
            ? `Client and ${providerIds.length} providers notified · ${affectedOfferCount} offers marked Pending Reconfirmation`
            : providerIds.length > 0
              ? `Client and ${providerIds.length} providers notified`
              : `Client notified of Version ${nextVersion < 10 ? `0${nextVersion}` : nextVersion}`,
        textAr:
          affectedOfferCount > 0
            ? `تم إشعار العميل و ${providerIds.length} مزودين · تعليم ${affectedOfferCount} عروض بانتظار إعادة التأكيد`
            : providerIds.length > 0
              ? `تم إشعار العميل و ${providerIds.length} مزودين`
              : `تم إشعار العميل بالإصدار ${nextVersion < 10 ? `0${nextVersion}` : nextVersion}`,
      },
    ];

    const patch: Partial<RfqRecord> = stripUndefinedDeep({
      mode: input.snapshot.mode,
      shipmentType: input.snapshot.shipmentType,
      containerType: input.snapshot.containerType,
      origin: input.snapshot.origin,
      destination: input.snapshot.destination,
      route: nextRoute,
      incoterm: input.snapshot.incoterm,
      cargo: input.snapshot.cargo,
      weightKg: input.snapshot.weightKg,
      weight: nextWeightLabel,
      volumeCbm: input.snapshot.volumeCbm,
      ready: input.snapshot.ready,
      clientNotes: input.snapshot.clientNotes,
      versionNumber: nextVersion,
      versionHistory: nextHistory,
      amendment,
      amendmentAuditTrail: [...(curr.amendmentAuditTrail || []), ...newAuditEvents],
      quotes: nextQuotes,
      ...(mergedShipment ? { shipment: mergedShipment } : {}),
    });

    return {
      patch,
      nextVersion,
      providerIds,
      affectedOfferCount,
      stage: curr.stage,
      clientUid: curr.client,
    };
  };

  if (!auth.currentUser) {
    const existing = demoStore.getRfqs().find((r) => r.id === rfqId);
    if (!existing) {
      throw new Error(`RFQ ${rfqId} not found`);
    }
    const built = buildUpdatePayload(existing);
    demoStore.updateRfq(rfqId, (r) => ({ ...r, ...built.patch }));
    return {
      versionNumber: built.nextVersion,
      notifiedProviderCount: built.providerIds.length,
      affectedOfferCount: built.affectedOfferCount,
    };
  }

  const ref = doc(db, "rfqs", rfqId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error(`RFQ ${rfqId} not found`);
  }
  const curr = snap.data() as RfqRecord;
  const built = buildUpdatePayload(curr);

  await updateDoc(ref, {
    ...built.patch,
    updatedAt: serverTimestamp(),
  });

  // Sync active quote subcollection docs so live Providers see pending_reconfirmation
  if (built.stage === "offer" || built.stage === "quotation") {
    try {
      const qSnap = await getDocs(collection(db, "rfqs", rfqId, "quotes"));
      const prevVer = curr.versionNumber || 1;
      const quoteUpdates = qSnap.docs
        .filter((d) => {
          const st = (d.data() as { status?: string }).status;
          return !st || st === "active";
        })
        .map((d) => {
          const existingVer = (d.data() as { submittedAgainstVersion?: number })
            .submittedAgainstVersion;
          return updateDoc(d.ref, {
            revisionStatus: "pending_reconfirmation",
            submittedAgainstVersion: existingVer ?? prevVer,
            updatedAt: serverTimestamp(),
          });
        });
      if (quoteUpdates.length > 0) {
        await Promise.allSettled(quoteUpdates);
      }
    } catch (err) {
      console.warn("[publishAdminRequestVersion] quote subcollection sync failed", err);
    }
  }

  // Sync Double-Blind provider projection (no client PII)
  if (built.providerIds.length > 0) {
    const providerSafePatch = stripUndefinedDeep({
      mode: built.patch.mode,
      shipmentType: built.patch.shipmentType,
      containerType: built.patch.containerType,
      origin: built.patch.origin,
      destination: built.patch.destination,
      route: built.patch.route,
      incoterm: built.patch.incoterm,
      cargo: built.patch.cargo,
      weightKg: built.patch.weightKg,
      weight: built.patch.weight,
      volumeCbm: built.patch.volumeCbm,
      ready: built.patch.ready,
      versionNumber: built.nextVersion,
      amendment: built.patch.amendment,
    });
    await setDoc(
      doc(db, "providerRfqs", rfqId),
      {
        ...providerSafePatch,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  // Real-time notifications to Client + Providers
  const vLabel = `Version 0${built.nextVersion}`;
  const vLabelAr = `الإصدار 0${built.nextVersion}`;
  const changeCount = input.changedFields.length;

  const notifyPromises: Promise<unknown>[] = [
    createAdminNotification({
      type: "rfq_amended",
      entityId: rfqId,
      title: "Request amendment published",
      titleAr: "تم نشر تعديل الطلب",
      body:
        built.affectedOfferCount > 0
          ? `${rfqId} · ${vLabel} published by Operations. ${built.affectedOfferCount} offers pending reconfirmation.`
          : `${rfqId} · ${vLabel} published by Operations (${changeCount} fields changed).`,
      bodyAr:
        built.affectedOfferCount > 0
          ? `${rfqId} · تم نشر ${vLabelAr}. ${built.affectedOfferCount} عروض بانتظار إعادة التأكيد.`
          : `${rfqId} · تم نشر ${vLabelAr} (${changeCount} حقول معدلة).`,
    }),
  ];
  if (built.clientUid) {
    notifyPromises.push(
      createNotification({
        recipientUid: built.clientUid,
        recipientRole: "client",
        type: "rfq_amended",
        entityId: rfqId,
        title: `Request updated (${vLabel})`,
        titleAr: `تم تحديث الطلب (${vLabelAr})`,
        body: `Your shipment request has been updated by the Spider team. (${rfqId} · ${changeCount} fields changed)`,
        bodyAr: `تم تحديث طلب الشحن الخاص بك بواسطة فريق Spider. (${rfqId} · ${changeCount} حقول)`,
      })
    );
  }

  built.providerIds.forEach((pid) => {
    notifyPromises.push(
      createNotification({
        recipientUid: pid,
        recipientRole: "provider",
        type: "rfq_amended",
        entityId: rfqId,
        title:
          built.affectedOfferCount > 0
            ? `Offer reconfirmation needed (${vLabel})`
            : `RFQ updated (${vLabel})`,
        titleAr:
          built.affectedOfferCount > 0
            ? `مطلوب إعادة تأكيد العرض (${vLabelAr})`
            : `تم تحديث طلب التسعير (${vLabelAr})`,
        body:
          built.affectedOfferCount > 0
            ? `${rfqId} was updated to ${vLabel} (${changeCount} fields changed). Please reconfirm or update your offer.`
            : `${rfqId} specifications were updated to ${vLabel} (${changeCount} fields changed).`,
        bodyAr:
          built.affectedOfferCount > 0
            ? `تم تحديث ${rfqId} إلى ${vLabelAr} (${changeCount} حقول). يرجى إعادة تأكيد عرضك أو تحديثه.`
            : `تم تحديث مواصفات ${rfqId} إلى ${vLabelAr} (${changeCount} حقول).`,
      })
    );
  });

  await Promise.allSettled(notifyPromises);

  return {
    versionNumber: built.nextVersion,
    notifiedProviderCount: built.providerIds.length,
    affectedOfferCount: built.affectedOfferCount,
  };
}


export type OperationsAmendmentDecision =
  | "approve_editing"
  | "reject_request"
  | "return_for_correction"
  | "reject_amendment"
  | "approve_publish";

export async function processClientAmendmentDecision(
  rfqId: string,
  decision: OperationsAmendmentDecision,
  options: {
    actorName: string;
    note?: string;
  }
): Promise<void> {
  const nowIso = new Date().toISOString();
  const formattedNow = new Date(nowIso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const buildUpdate = (curr: RfqRecord): Partial<RfqRecord> => {
    const req = curr.amendmentRequest;
    const prevVersion = curr.versionNumber || 1;
    const nextVersion = prevVersion + 1;
    const trail = [...(curr.amendmentAuditTrail || [])];

    const addAudit = (eventEn: string, eventAr: string) => {
      trail.unshift({
        id: `aud-${Date.now()}`,
        timestamp: nowIso,
        textEn: `${formattedNow} · ${eventEn} (${options.actorName})`,
        textAr: `${formattedNow} · ${eventAr} (${options.actorName})`,
      });
    };

    if (decision === "approve_editing") {
      addAudit(
        "Editing authorized for client amendment request",
        "تمت الموافقة على فتح التعديل لطلب تعديل العميل"
      );
      return {
        amendmentRequest: {
          ...(req || {
            reason: "",
            submittedAt: nowIso,
          }),
          status: "editing_approved",
          authorizedBy: options.actorName,
          authorizedAt: nowIso,
        },
        amendmentAuditTrail: trail,
      };
    }

    if (decision === "reject_request" || decision === "reject_amendment") {
      addAudit(
        `${
          decision === "reject_request"
            ? "Amendment request rejected"
            : "Proposed amendment rejected"
        }${options.note ? `: ${options.note}` : ""}`,
        `${
          decision === "reject_request"
            ? "تم رفض طلب التعديل"
            : "تم رفض التعديلات المقترحة"
        }${options.note ? `: ${options.note}` : ""}`
      );
      return {
        amendmentRequest: {
          ...(req || {
            reason: "",
            submittedAt: nowIso,
          }),
          status: "rejected",
          reviewedBy: options.actorName,
          reviewedAt: nowIso,
          rejectionReason: options.note || "",
        },
        amendmentAuditTrail: trail,
      };
    }

    if (decision === "return_for_correction") {
      addAudit(
        `Returned to client for correction${
          options.note ? `: ${options.note}` : ""
        }`,
        `أعيد للعميل للتصحيح${options.note ? `: ${options.note}` : ""}`
      );
      return {
        amendmentRequest: {
          ...(req || {
            reason: "",
            submittedAt: nowIso,
          }),
          status: "returned_for_correction",
          reviewedBy: options.actorName,
          reviewedAt: nowIso,
          correctionFeedback: options.note || "",
        },
        amendmentAuditTrail: trail,
      };
    }

    // approve_publish
    const changes = req?.proposedChanges || [];
    const updatedQuotes = (curr.quotes || []).map((q) =>
      q.status === "active"
        ? {
            ...q,
            revisionStatus: "pending_reconfirmation" as const,
            submittedAgainstVersion: q.submittedAgainstVersion || prevVersion,
          }
        : q
    );

    addAudit(
      `Version ${String(nextVersion).padStart(
        2,
        "0"
      )} approved and published; client and ${updatedQuotes.length} providers notified`,
      `تم اعتماد ونشر الإصدار ${String(nextVersion).padStart(
        2,
        "0"
      )} وإشعار العميل و${updatedQuotes.length} مزودي خدمة`
    );

    const newVersionEntry = {
      version: nextVersion,
      createdAt: nowIso,
      editedBy: `${options.actorName} (Operations)`,
      role: "admin" as const,
      reason: req?.reason || "",
      changedFields: changes.map((c, idx) => ({
        fieldKey: `field_${idx}`,
        fieldEn: c.fieldEn,
        fieldAr: c.fieldAr,
        previous: c.previousEn,
        updated: c.updatedEn,
      })),
      snapshot: {
        operationType: (curr.shipment?.common?.operationType || "import") as "import" | "export",
        mode: curr.mode,
        shipmentType: curr.shipmentType || "",
        origin: req?.proposedSnapshot?.origin || curr.origin,
        destination: req?.proposedSnapshot?.destination || curr.destination,
        incoterm: req?.proposedSnapshot?.incoterm || curr.incoterm || "",
        cargo: req?.proposedSnapshot?.cargo || curr.cargo,
        hsCode: curr.shipment?.common?.hsCode || "",
        containerType: curr.containerType || "",
        weightKg: curr.weightKg,
        volumeCbm: curr.volumeCbm,
        ready: req?.proposedSnapshot?.ready || curr.ready || "",
        dangerousGoods: curr.shipment?.specific?.dangerousGoods || "no",
        temperatureControl: curr.shipment?.specific?.refrigeratedCargo || "no",
        routingPreference: curr.shipment?.common?.routingPreference || "both",
        fclServicePreference: curr.shipment?.specific?.fclServicePreference || "both",
        paymentTermsType: curr.shipment?.paymentTerms?.type || "cash",
        clientNotes: curr.clientNotes || "",
      },
    };

    return {
      ...(req?.proposedSnapshot || {}),
      versionNumber: nextVersion,
      versionHistory: [newVersionEntry, ...(curr.versionHistory || [])],
      amendment: {
        publishedAtEn: formattedNow,
        publishedAtAr: formattedNow,
        changedFields: changes.map((c) => ({
          ...c,
          type: c.type === "removed" ? "modified" : c.type,
        })),
      },
      amendmentRequest: {
        ...(req || {
          reason: "",
          submittedAt: nowIso,
        }),
        status: "published",
        proposedVersion: nextVersion,
        reviewedBy: options.actorName,
        reviewedAt: nowIso,
      },
      quotes: updatedQuotes,
      amendmentAuditTrail: trail,
    };
  };

  if (!auth.currentUser) {
    let targetRfq: RfqRecord | undefined;
    demoStore.updateRfq(rfqId, (curr) => {
      targetRfq = { ...curr, ...buildUpdate(curr) };
      return targetRfq;
    });
    if (targetRfq) {
      const r = targetRfq as RfqRecord;
      const clientUid = r.client;
      if (clientUid) {
        const titleMap: Record<OperationsAmendmentDecision, [string, string]> = {
          approve_editing: ["Amendment editing approved", "تمت الموافقة على تعديل الطلب"],
          reject_request: ["Amendment request rejected", "تم رفض طلب التعديل"],
          return_for_correction: ["Amendment returned for correction", "أعيد التعديل للتصحيح"],
          reject_amendment: ["Proposed amendment rejected", "تم رفض التعديلات المقترحة"],
          approve_publish: [
            `Request updated (Version ${String(r.versionNumber || 2).padStart(2, "0")})`,
            `تم تحديث الطلب (الإصدار ${String(r.versionNumber || 2).padStart(2, "0")})`,
          ],
        };
        const [title, titleAr] = titleMap[decision];
        void createNotification({
          recipientUid: clientUid,
          recipientRole: "client",
          type: "rfq_amended",
          entityId: rfqId,
          title,
          titleAr,
          body:
            decision === "approve_publish"
              ? `Your shipment request amendment has been approved and published by the Spider team. (${rfqId})`
              : decision === "approve_editing"
              ? `You can now edit your shipment request ${rfqId} and submit your proposed changes.`
              : `${rfqId}: ${options.note || title}`,
          bodyAr:
            decision === "approve_publish"
              ? `تم اعتماد ونشر تعديل طلب الشحن الخاص بك بواسطة فريق Spider. (${rfqId})`
              : decision === "approve_editing"
              ? `يمكنك الآن تعديل طلب الشحن ${rfqId} وإرسال التعديلات المقترحة.`
              : `${rfqId}: ${options.note || titleAr}`,
        });
      }
      if (decision === "approve_publish") {
        (r.dispatchedProviders || []).forEach((pid) => {
          void createNotification({
            recipientUid: pid,
            recipientRole: "provider",
            type: "rfq_amended",
            entityId: rfqId,
            title: `Offer reconfirmation needed (Version ${String(r.versionNumber || 2).padStart(2, "0")})`,
            titleAr: `مطلوب إعادة تأكيد العرض (الإصدار ${String(r.versionNumber || 2).padStart(2, "0")})`,
            body: `${rfqId} has been updated. Please reconfirm or update your offer.`,
            bodyAr: `تم تحديث ${rfqId}. يرجى إعادة تأكيد عرضك أو تحديثه.`,
          });
        });
      }
    }
    return;
  }

  await callCloudFunction("reviewClientAmendment", {
    rfqId,
    decision,
    note: options.note,
  });
}

export async function submitClientAmendmentRequest(
  rfqId: string,
  reason: string,
  submittedByName?: string
): Promise<void> {
  const nowIso = new Date().toISOString();
  const formattedNow = new Date(nowIso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const buildPatch = (curr: RfqRecord): Partial<RfqRecord> => {
    const trail = [...(curr.amendmentAuditTrail || [])];
    trail.unshift({
      id: `aud-${Date.now()}`,
      timestamp: nowIso,
      textEn: `${formattedNow} · Amendment requested by ${submittedByName || curr.clientName || "client"}`,
      textAr: `${formattedNow} · طلب تعديل مقدم من ${submittedByName || curr.clientName || "العميل"}`,
    });
    return {
      amendmentRequest: {
        status: "pending_authorization",
        reason: reason.trim(),
        submittedAt: nowIso,
        submittedByName: submittedByName || curr.clientName || undefined,
      },
      amendmentAuditTrail: trail,
    };
  };

  if (!auth.currentUser) {
    demoStore.updateRfq(rfqId, (curr) => ({ ...curr, ...buildPatch(curr) }));
    void createAdminNotification({
      type: "rfq_amendment_requested",
      entityId: rfqId,
      title: "Client amendment requested",
      titleAr: "طلب تعديل من العميل",
      body: `${rfqId}: ${submittedByName || "Client"} requested editing permission.`,
      bodyAr: `${rfqId}: طلب ${submittedByName || "العميل"} إذن تعديل على الطلب.`,
    });
    return;
  }

  await callCloudFunction("requestClientAmendment", {
    rfqId,
    reason: reason.trim(),
    submittedByName,
  });
}

export async function submitClientAmendmentChanges(
  rfqId: string,
  proposedSnapshot: Partial<RfqRecord>,
  proposedChanges: Array<{
    fieldEn: string;
    fieldAr: string;
    previousEn: string;
    previousAr: string;
    updatedEn: string;
    updatedAr: string;
    type?: "modified" | "added" | "removed";
  }>
): Promise<void> {
  const nowIso = new Date().toISOString();
  const formattedNow = new Date(nowIso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const buildPatch = (curr: RfqRecord): Partial<RfqRecord> => {
    const trail = [...(curr.amendmentAuditTrail || [])];
    trail.unshift({
      id: `aud-${Date.now()}`,
      timestamp: nowIso,
      textEn: `${formattedNow} · Proposed amendment submitted for Operations review (${proposedChanges.length} fields changed)`,
      textAr: `${formattedNow} · تم إرسال التعديلات المقترحة لمراجعة العمليات (${proposedChanges.length} حقول معدّلة)`,
    });
    return {
      amendmentRequest: {
        ...(curr.amendmentRequest || { reason: "", submittedAt: nowIso }),
        status: "pending_review",
        proposedVersion: (curr.versionNumber || 1) + 1,
        proposedChanges,
        proposedSnapshot,
      },
      amendmentAuditTrail: trail,
    };
  };

  if (!auth.currentUser) {
    demoStore.updateRfq(rfqId, (curr) => ({ ...curr, ...buildPatch(curr) }));
    void createAdminNotification({
      type: "rfq_amendment_submitted",
      entityId: rfqId,
      title: "Proposed amendment submitted",
      titleAr: "تم إرسال تعديلات مقترحة",
      body: `${rfqId}: Client submitted proposed amendment (${proposedChanges.length} fields changed) for review.`,
      bodyAr: `${rfqId}: أرسل العميل تعديلات مقترحة (${proposedChanges.length} حقول) للمراجعة.`,
    });
    return;
  }

  await callCloudFunction("submitClientAmendment", {
    rfqId,
    proposedSnapshot,
    proposedChanges,
  });
}
