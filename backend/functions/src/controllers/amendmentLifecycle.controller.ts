/**
 * @file amendmentLifecycle.controller.ts
 * @description Firebase Cloud Functions v2 (`onCall`, `europe-west1`) controllers
 *              for Client-Initiated Request Amendments (Two Operations Approvals).
 */

import { CallableRequest, onCall } from "firebase-functions/v2/https";
import { amendmentLifecycleService } from "../services/amendmentLifecycle.service";
import {
  DEFAULT_CALLABLE_OPTIONS,
  requireActiveCaller,
} from "../utils/callable";

export const requestClientAmendmentCallable = onCall(
  DEFAULT_CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await amendmentLifecycleService.requestClientAmendment(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);

export const submitClientAmendmentCallable = onCall(
  DEFAULT_CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await amendmentLifecycleService.submitClientAmendment(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);

export const reviewClientAmendmentCallable = onCall(
  DEFAULT_CALLABLE_OPTIONS,
  async (request: CallableRequest) => {
    const caller = await requireActiveCaller(request);
    const result = await amendmentLifecycleService.reviewClientAmendment(
      caller,
      request.data || {}
    );
    return { ok: true, ...result };
  }
);
