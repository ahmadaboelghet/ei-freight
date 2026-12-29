/**
 * @file src/services/rfq/mutations/rfqLifecycleMutations.ts
 * @description RFQ creation, execution start, tracking updates, shipment completion,
 *              client clarification requests, and admin field updates.
 */

import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  increment,
} from "firebase/firestore";
import { auth, db } from "../../../config/firebase";
import {
  RfqRecord,
  RfqTracking,
  LifecycleStage,
  ShipmentStatus,
  CanonicalShipmentData,
} from "../../../types/domain";
import {
  MasterCountry,
  MasterLocation,
  DEFAULT_COUNTRIES,
  DEFAULT_LOCATIONS,
} from "../../masterData";
import {
  createNotification,
  createAdminNotification,
} from "../../notificationService";
import { demoStore } from "../demoStore";
import {
  callCloudFunction,
  stripUndefinedDeep,
} from "./shared";

/**
 * Step: Awarded carrier updates shipment execution dates (ATD / ETA) & B/L release status.
 */
export async function updateShipmentTracking(
  rfqId: string,
  tracking: RfqTracking
): Promise<void> {
  if (!auth.currentUser) {
    demoStore.updateTracking(rfqId, tracking);
    return;
  }

  await callCloudFunction("updateProviderShipmentTracking", { rfqId, tracking });
}

/**
 * Step: Admin starts shipment execution and carrier coordination.
 */
export async function startExecution(
  rfqId: string,
  initTracking?: { etd?: string; eta?: string }
): Promise<void> {
  const nowIso = new Date().toISOString();
  const defaultEtd =
    initTracking?.etd ||
    new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  const defaultEta =
    initTracking?.eta ||
    new Date(Date.now() + 23 * 86400000).toISOString().slice(0, 10);

  const trackingObj: RfqTracking = {
    status: "scheduled",
    atdOrEtd: defaultEtd,
    plannedEtd: defaultEtd,
    etaOrAta: defaultEta,
    updatedAt: nowIso,
  };

  if (!auth.currentUser) {
    const updated = demoStore.updateRfq(rfqId, (r) => ({
      ...r,
      stage: "in_progress",
      status: "in_progress",
      tracking:
        r.tracking ||
        (r.mode === "sea"
          ? { ...trackingObj, blStatus: "not_released" }
          : trackingObj),
    }));
    if (updated?.client) {
      void createNotification({
        recipientUid: updated.client,
        recipientRole: "client",
        type: "shipment_execution_started",
        entityId: rfqId,
        title: "Shipment execution started",
        titleAr: "بدأ تنفيذ الشحنة",
        body: `Execution and booking coordination have started for ${rfqId}.`,
        bodyAr: `بدأ التنفيذ وتنسيق الحجز للطلب ${rfqId}.`,
      });
    }
    return;
  }
  try {
    const ref = doc(db, "rfqs", rfqId);
    const snap = await getDoc(ref);
    const curr = snap.exists() ? (snap.data() as RfqRecord) : null;
    const mergedTracking = curr?.tracking
      ? {
          ...curr.tracking,
          ...(initTracking?.etd ? { atdOrEtd: initTracking.etd } : {}),
          ...(initTracking?.eta ? { etaOrAta: initTracking.eta } : {}),
          updatedAt: nowIso,
        }
      : trackingObj;

    await updateDoc(ref, {
      stage: "in_progress" as LifecycleStage,
      status: "in_progress" as ShipmentStatus,
      tracking: stripUndefinedDeep(mergedTracking),
      updatedAt: serverTimestamp(),
    });
    await setDoc(
      doc(db, "providerRfqs", rfqId),
      {
        stage: "in_progress",
        status: "in_progress",
        tracking: stripUndefinedDeep(mergedTracking),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    if (curr?.client) {
      await createNotification({
        recipientUid: curr.client,
        recipientRole: "client",
        type: "shipment_execution_started",
        entityId: rfqId,
        title: "Shipment execution started",
        titleAr: "بدأ تنفيذ الشحنة",
        body: `Execution and carrier coordination have started for ${rfqId}.`,
        bodyAr: `بدأ تنفيذ الشحنة والتنسيق للطلب ${rfqId}.`,
      });
    }
  } catch (err) {
    console.error("[startExecution error]", err);
    throw err;
  }
}

/**
 * Step: Admin updates live shipment ETD/ETA/status or B/L release status and notifies Client.
 */
export async function updateAdminShipmentTracking(
  rfqId: string,
  patch: Partial<RfqTracking>
): Promise<void> {
  const nowIso = new Date().toISOString();

  if (!auth.currentUser) {
    let clientUid = "";
    demoStore.updateRfq(rfqId, (r) => {
      clientUid = r.client;
      const base: RfqTracking = r.tracking || {
        status: "scheduled",
        atdOrEtd: "",
        etaOrAta: "",
        blStatus: "not_released",
      };
      const resolvedBlStatus = patch.blStatus ?? base.blStatus ?? "not_released";
      const clearBlDate =
        resolvedBlStatus === "not_released" || resolvedBlStatus === "pending";
      return {
        ...r,
        tracking: {
          ...base,
          ...patch,
          blStatus: resolvedBlStatus,
          ...(clearBlDate
            ? { blDate: "" }
            : patch.blStatus === "released" && !patch.blDate && !base.blDate
            ? { blDate: nowIso.slice(0, 10) }
            : {}),
          updatedAt: nowIso,
        },
      };
    });
    if (clientUid) {
      const isBlRelease = patch.blStatus === "released";
      void createNotification({
        recipientUid: clientUid,
        recipientRole: "client",
        type: isBlRelease ? "bl_released" : "shipment_tracking_updated",
        entityId: rfqId,
        title: isBlRelease
          ? "Bill of Lading (B/L) released"
          : "Shipment schedule updated",
        titleAr: isBlRelease
          ? "تم إصدار بوليصة الشحن (B/L)"
          : "تم تحديث مواعيد الشحنة",
        body: isBlRelease
          ? `The Bill of Lading for ${rfqId} has been marked as released.`
          : `Shipment dates and status for ${rfqId} were updated by Operations.`,
        bodyAr: isBlRelease
          ? `تم إصدار بوليصة الشحن للطلب ${rfqId}.`
          : `تم تحديث مواعيد وحالة الشحنة للطلب ${rfqId}.`,
      });
    }
    return;
  }

  const ref = doc(db, "rfqs", rfqId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const curr = snap.data() as RfqRecord;
  const base: RfqTracking = curr.tracking || {
    status: "scheduled",
    atdOrEtd: "",
    etaOrAta: "",
    blStatus: "not_released",
  };
  const resolvedBlStatus = patch.blStatus ?? base.blStatus ?? "not_released";
  const clearBlDate =
    resolvedBlStatus === "not_released" || resolvedBlStatus === "pending";
  const nextTracking: RfqTracking = stripUndefinedDeep({
    ...base,
    ...patch,
    blStatus: resolvedBlStatus,
    ...(clearBlDate
      ? { blDate: "" }
      : patch.blStatus === "released" && !patch.blDate && !base.blDate
      ? { blDate: nowIso.slice(0, 10) }
      : {}),
    updatedAt: nowIso,
  });

  await callCloudFunction("updateProviderShipmentTracking", { rfqId, tracking: nextTracking });
}

export async function completeShipment(rfqId: string): Promise<void> {
  if (!auth.currentUser) {
    const updated = demoStore.updateRfq(rfqId, (r) => ({
      ...r,
      stage: "history",
      status: "completed",
      completedAt: new Date().toISOString(),
    }));
    if (updated?.client) {
      void createNotification({
        recipientUid: updated.client,
        recipientRole: "client",
        type: "shipment_completed",
        entityId: rfqId,
        title: "Shipment completed",
        titleAr: "اكتملت الشحنة",
        body: `Shipment ${rfqId} is complete and archived in your History.`,
        bodyAr: `اكتملت الشحنة ${rfqId} وتم نقلها إلى السجل.`,
      });
    }
    return;
  }
  try {
    const completedAt = new Date().toISOString();
    const ref = doc(db, "rfqs", rfqId);
    const snap = await getDoc(ref);
    const curr = snap.exists() ? (snap.data() as RfqRecord) : null;

    await updateDoc(ref, {
      stage: "history" as LifecycleStage,
      status: "completed" as ShipmentStatus,
      completedAt,
      updatedAt: serverTimestamp(),
    });
    await setDoc(
      doc(db, "providerRfqs", rfqId),
      { stage: "history", status: "completed", completedAt, updatedAt: serverTimestamp() },
      { merge: true }
    );
    if (curr?.client) {
      await createNotification({
        recipientUid: curr.client,
        recipientRole: "client",
        type: "shipment_completed",
        entityId: rfqId,
        title: "Shipment completed",
        titleAr: "اكتملت الشحنة",
        body: `Shipment ${rfqId} is complete and archived in your History.`,
        bodyAr: `اكتملت الشحنة ${rfqId} وتم نقلها إلى السجل.`,
      });
    }
  } catch (err) {
    console.error("[completeShipment error]", err);
    throw err;
  }
}

/**
 * Step: Admin requests clarification from Client on a submitted request,
 * or edits request parameters before/during sourcing.
 */
export async function requestClientClarification(
  rfqId: string,
  note: string
): Promise<void> {
  if (!auth.currentUser) {
    const updated = demoStore.updateRfq(rfqId, (r) => ({
      ...r,
      stage: "request",
      status: "clarification_required",
      adminNotes: note,
    }));
    if (updated?.client) {
      void createNotification({
        recipientUid: updated.client,
        recipientRole: "client",
        type: "clarification_required",
        entityId: rfqId,
        title: "Clarification needed on your request",
        titleAr: "مطلوب توضيح على طلب الشحن",
        body: note || `Operations requested clarification on ${rfqId}.`,
        bodyAr: note || `طلبت الإدارة توضيحاً على الطلب ${rfqId}.`,
      });
    }
    return;
  }

  const ref = doc(db, "rfqs", rfqId);
  const snap = await getDoc(ref);
  const curr = snap.exists() ? (snap.data() as RfqRecord) : null;
  await updateDoc(ref, {
    stage: "request" as LifecycleStage,
    status: "clarification_required" as ShipmentStatus,
    adminNotes: note,
    updatedAt: serverTimestamp(),
  });
  if (curr?.client) {
    await createNotification({
      recipientUid: curr.client,
      recipientRole: "client",
      type: "clarification_required",
      entityId: rfqId,
      title: "Clarification needed on your request",
      titleAr: "مطلوب توضيح على طلب الشحن",
      body: note || `Operations requested clarification on ${rfqId}.`,
      bodyAr: note || `طلبت الإدارة توضيحاً على الطلب ${rfqId}.`,
    });
  }
}

export async function updateRfqAdminFields(
  rfqId: string,
  patch: Partial<
    Pick<
      RfqRecord,
      | "origin"
      | "destination"
      | "incoterm"
      | "cargo"
      | "weight"
      | "ready"
      | "shipmentType"
      | "containerType"
    >
  >
): Promise<void> {
  const cleanPatch = stripUndefinedDeep(patch);
  if (!auth.currentUser) {
    demoStore.updateRfq(rfqId, (r) => ({
      ...r,
      ...cleanPatch,
      route: `${cleanPatch.origin || r.origin} ➔ ${
        cleanPatch.destination || r.destination
      }`,
      versionNumber: (r.versionNumber || 1) + 1,
    }));
    return;
  }

  const ref = doc(db, "rfqs", rfqId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const curr = snap.data() as RfqRecord;
  const nextRoute = `${cleanPatch.origin || curr.origin} ➔ ${
    cleanPatch.destination || curr.destination
  }`;
  const nextVersion = (curr.versionNumber || 1) + 1;

  await updateDoc(ref, {
    ...cleanPatch,
    route: nextRoute,
    versionNumber: nextVersion,
    updatedAt: serverTimestamp(),
  });

  if ((curr.dispatchedProviders || []).length > 0) {
    await setDoc(
      doc(db, "providerRfqs", rfqId),
      {
        ...cleanPatch,
        route: nextRoute,
        versionNumber: nextVersion,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
}

/**
 * Step: Operations / Admin creates an assisted RFQ on behalf of a client.
 */
export async function createAssistedRfq(rfq: Partial<RfqRecord>): Promise<string> {
  try {
    const id = rfq.id || `REQ-A-${Date.now()}`;
    const newRecord: RfqRecord = {
      id,
      client: rfq.client || "client-atlas",
      clientName: rfq.clientName || "Nour Hassan",
      clientCompany: rfq.clientCompany || "Atlas Homeware",
      mode: rfq.mode || "sea",
      shipmentType: rfq.shipmentType || "FCL",
      containerType: rfq.containerType || "40HC",
      route: rfq.route || "ميناء بورسعيد، مصر ➔ ميناء جبل علي، الإمارات",
      origin: rfq.origin || "ميناء بورسعيد، مصر",
      originCode: rfq.originCode ? rfq.originCode.toUpperCase() : "",
      destination: rfq.destination || "ميناء جبل علي، الإمارات",
      destinationCode: rfq.destinationCode ? rfq.destinationCode.toUpperCase() : "",
      cargo: rfq.cargo || "Commercial assisted cargo",
      weight: rfq.weight || "10,000 kg",
      weightKg: rfq.weightKg || 10000,
      ...(rfq.incoterm ? { incoterm: rfq.incoterm } : {}),
      ...(rfq.ready ? { ready: rfq.ready } : {}),
      ...(rfq.operation ? { operation: rfq.operation } : {}),
      ...(rfq.createdByRole ? { createdByRole: rfq.createdByRole } : {}),
      ...(rfq.createdByStaff !== undefined ? { createdByStaff: rfq.createdByStaff } : {}),
      ...(rfq.createdByName ? { createdByName: rfq.createdByName } : {}),
      ...(rfq.externalClient ? { externalClient: rfq.externalClient } : {}),
      ...(rfq.shipment ? { shipment: rfq.shipment } : {}),
      stage: "request",
      status: "admin_review",
      created: "اليوم",
      createdAt: new Date().toISOString(),
      dispatchedProviders: [],
      quotes: [],
      clientNotes: rfq.clientNotes || "",
    };

    const isRegisteredClient =
      !rfq.externalClient &&
      Boolean(rfq.client) &&
      !String(rfq.client).startsWith("ext-");

    if (!auth.currentUser) {
      demoStore.upsertRfq(newRecord);
      if (isRegisteredClient && rfq.client) {
        demoStore.updateClient(rfq.client, (c) => ({
          ...c,
          used: (c.used ?? 0) + 1,
        }));
      }
      return id;
    }

    const res = await callCloudFunction<Record<string, unknown>, { id: string }>(
      "createRfqRequest",
      {
        id,
        rfq: newRecord,
        targetClientUid: rfq.client,
        isExternalClient: !isRegisteredClient,
      }
    );
    return res.id;
  } catch (err) {
    console.error("[createAssistedRfq error]", err);
    throw err;
  }
}


/**
 * Step: Client submits a new RFQ from the Business Client Request Form.
 * Persists canonical shipment data along with top-level compatibility fields.
 */
export async function createClientRfq(
  shipment: CanonicalShipmentData,
  user: {
    uid?: string;
    id?: string;
    name?: string | null;
    displayName?: string | null;
    company?: string | null;
    companyName?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null,
  copiedFrom?: string | null,
  clientShipmentCode?: string
): Promise<string> {
  try {
    // Generate new RFQ ID
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const newId = `REQ-P-${Date.now().toString().slice(-4)}-${randomSuffix}`;

    // Resolve Origin & Destination labels (supports Master IDs, global UN/LOCODE/IATA labels & custom addresses)
    let originLabel = "";
    let originCode = "";
    let destinationLabel = "";
    let destinationCode = "";

    const locMap = new Map<string, MasterLocation>(DEFAULT_LOCATIONS.map((l) => [l.id, l]));
    const countryMap = new Map<string, MasterCountry>(DEFAULT_COUNTRIES.map((c) => [c.id, c]));

    const firstLeg = shipment.legs && shipment.legs.length > 0 ? shipment.legs[0] : undefined;
    const mode = shipment.common.mode || firstLeg?.mode || "sea";
    const opType = shipment.common.operationType || "import";

    if (firstLeg?.originLocationId && firstLeg?.destinationLocationId) {
      originCode = firstLeg.originCountryId || shipment.common.incotermCountryId || "";
      destinationCode = firstLeg.destinationCountryId || shipment.common.destinationCountryId || "";
      const origMaster = locMap.get(firstLeg.originLocationId);
      const destMaster = locMap.get(firstLeg.destinationLocationId);
      originLabel = origMaster ? `${origMaster.nameEn}` : firstLeg.originLocationId;
      destinationLabel = destMaster ? `${destMaster.nameEn}` : firstLeg.destinationLocationId;
    } else if (opType === "import") {
      originCode = shipment.common.incotermCountryId || "";
      const origCountry = countryMap.get(originCode);
      const origLoc = shipment.common.incotermLocationId ? locMap.get(shipment.common.incotermLocationId) : undefined;
      if (shipment.common.acceptableDepartureLocationIds && shipment.common.acceptableDepartureLocationIds.length > 0) {
        originLabel = shipment.common.acceptableDepartureLocationIds
          .map((id) => locMap.get(id)?.nameEn || id)
          .join(", ");
      } else {
        originLabel = origLoc
          ? `${origLoc.nameEn}`
          : shipment.common.incotermLocationId ||
            shipment.common.incotermAddress ||
            shipment.common.incotermLocationUrl ||
            origCountry?.nameEn ||
            "Origin";
      }

      destinationCode = shipment.common.destinationCountryId || shipment.common.operatingCountryId || "EG";
      if (shipment.common.deliveryType === "address" && shipment.common.destinationAddress) {
        destinationLabel = shipment.common.destinationAddress;
      } else {
        const destLoc = shipment.common.destinationLocationId ? locMap.get(shipment.common.destinationLocationId) : undefined;
        if (destLoc) {
          destinationLabel = destLoc.nameEn;
        } else if (shipment.common.destinationLocationId) {
          destinationLabel = shipment.common.destinationLocationId;
        } else if (shipment.common.acceptableDestinationLocationIds?.length > 0) {
          destinationLabel = shipment.common.acceptableDestinationLocationIds
            .map((id) => locMap.get(id)?.nameEn || id)
            .join(", ");
        } else {
          destinationLabel = countryMap.get(destinationCode)?.nameEn || destinationCode;
        }
      }
    } else {
      originCode = shipment.common.operatingCountryId || "EG";
      if (shipment.common.exportDepartureType === "address" && shipment.common.exportDepartureAddress) {
        originLabel = shipment.common.exportDepartureAddress;
      } else if (shipment.common.acceptableDepartureLocationIds && shipment.common.acceptableDepartureLocationIds.length > 0) {
        originLabel = shipment.common.acceptableDepartureLocationIds
          .map((id) => locMap.get(id)?.nameEn || id)
          .join(", ");
      } else if (shipment.common.incotermLocationId) {
        originLabel = locMap.get(shipment.common.incotermLocationId)?.nameEn || shipment.common.incotermLocationId;
      } else {
        originLabel = shipment.common.exportDepartureAddress || countryMap.get(originCode)?.nameEn || originCode;
      }

      destinationCode = shipment.common.destinationCountryId || "";
      if (shipment.common.deliveryType === "address" && shipment.common.destinationAddress) {
        destinationLabel = shipment.common.destinationAddress;
      } else {
        const destCountry = countryMap.get(destinationCode);
        const destLoc = shipment.common.destinationLocationId ? locMap.get(shipment.common.destinationLocationId) : undefined;
        if (destLoc) {
          destinationLabel = destLoc.nameEn;
        } else if (shipment.common.destinationLocationId) {
          destinationLabel = shipment.common.destinationLocationId;
        } else if (shipment.common.acceptableDestinationLocationIds?.length > 0) {
          destinationLabel = shipment.common.acceptableDestinationLocationIds
            .map((id) => locMap.get(id)?.nameEn || id)
            .join(", ");
        } else {
          destinationLabel = destCountry?.nameEn || shipment.common.destinationAddress || "Destination";
        }
      }
    }

    // Calculate weight & container summary (never fabricate FCL weight when intentionally omitted)
    let weightKg = 0;
    if (shipment.specific.cargoWeight) {
      weightKg = parseFloat(shipment.specific.cargoWeight) || 0;
    } else if (shipment.specific.grossWeight) {
      weightKg = parseFloat(shipment.specific.grossWeight) || 0;
    }

    const containerSummary =
      shipment.specific.containers && shipment.specific.containers.length > 0
        ? shipment.specific.containers
            .map((c) => `${c.quantity || 1} × ${c.type === "Other" && c.otherType ? c.otherType : c.type}`)
            .join(" + ")
        : undefined;

    const weightFormatted = weightKg > 0 ? `${weightKg.toLocaleString()} kg` : "";
    const route = `${originLabel} ➔ ${destinationLabel}`;

    const clientId = user?.uid || user?.id || "client-atlas";
    const clientName = user?.name || user?.displayName || "Client";
    const clientCompany = user?.company || user?.companyName || clientName;

    const rfqRecord: RfqRecord = {
      id: newId,
      requestId: clientShipmentCode || newId,
      client: clientId,
      clientName,
      clientCompany,
      mode,
      shipmentType: shipment.specific.shipmentType || (mode === "sea" ? "fcl" : mode === "road" ? "ftl" : "air"),
      containerType: containerSummary,
      origin: originLabel,
      originCode,
      destination: destinationLabel,
      destinationCode,
      route,
      cargo: shipment.common.cargo || "General cargo",
      weight: weightFormatted,
      weightKg,
      volumeCbm: shipment.specific.cargoVolume ? parseFloat(shipment.specific.cargoVolume) : undefined,
      ready: shipment.common.ready || undefined,
      incoterm: shipment.common.incoterm || undefined,
      stage: "request",
      status: "admin_review",
      statusLabelEn: "Admin Review",
      statusLabelAr: "مراجعة الإدارة",
      created: "Today",
      createdAt: new Date().toISOString(),
      dispatchedProviders: [],
      quotes: [],
      clientNotes: shipment.common.notes || "",
      copiedFrom: copiedFrom || null,
      shipment,
    };

    if (!auth.currentUser) {
      demoStore.upsertRfq(rfqRecord);
      void createAdminNotification({
        type: "client_rfq_submitted",
        entityId: newId,
        title: "New freight request submitted",
        titleAr: "تم تقديم طلب شحن جديد",
        body: `${clientCompany} submitted ${newId} (${originLabel} → ${destinationLabel}).`,
        bodyAr: `قدّم ${clientCompany} الطلب ${newId} (${originLabel} → ${destinationLabel}).`,
      });
      return newId;
    }

    const res = await callCloudFunction<Record<string, unknown>, { id: string }>(
      "createRfqRequest",
      {
        id: newId,
        rfq: rfqRecord,
      }
    );
    return res.id;
  } catch (err) {
    console.error("[createClientRfq error]", err);
    throw err;
  }
}

