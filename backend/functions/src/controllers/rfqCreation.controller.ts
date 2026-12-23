/**
 * @file rfqCreation.controller.ts
 * @description Thin Firebase Cloud Functions v2 (`onCall`, `europe-west1`) controller
 *              for transactional server-side RFQ creation (`createRfqRequest`).
 */

import { CallableRequest, onCall } from "firebase-functions/v2/https";
import { createRfqRequest } from "../services/rfqCreation.service";
import {
  DEFAULT_CALLABLE_OPTIONS,
  requireActiveCaller,
} from "../utils/callable";

export const createRfqRequestCallable = onCall(
  DEFAULT_CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await createRfqRequest(caller, request.data || {});
    return { ok: true, id: result.id };
  }
);
