/**
 * @file src/services/rfq/mutations/shared.ts
 * @description Shared Firebase Callable wrapper, session helper, and pure helper re-exports
 *              for all RFQ domain mutation modules.
 */

import { httpsCallable } from "firebase/functions";
import { auth, functions } from "../../../config/firebase";
import { stripUndefinedDeep } from "./pureHelpers";

export {
  isPlainObject,
  stripUndefinedDeep,
  buildClientSideBlindProviderProjection,
  blindQuoteForClientRead,
} from "./pureHelpers";

/**
 * Returns true when a real Firebase Auth session is active (as opposed to Demo Mode).
 */
export function isLiveSession(): boolean {
  return Boolean(auth.currentUser);
}

/**
 * Invokes a deployed Cloud Function (`europe-west1`) with `stripUndefinedDeep` applied.
 * Surfaces server-side errors directly instead of silently falling back to client writes.
 */
export async function callCloudFunction<TReq, TRes = unknown>(
  name: string,
  payload: TReq
): Promise<TRes> {
  try {
    const fn = httpsCallable<TReq, TRes>(functions, name);
    const res = await fn(stripUndefinedDeep(payload));
    return res.data;
  } catch (err) {
    console.error(`[callable:${name} error]`, err);
    throw err;
  }
}
