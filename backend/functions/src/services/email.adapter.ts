/**
 * @file email.adapter.ts
 * @description Pluggable transactional email adapter (Adapter Pattern).
 *              Currently logs structured events cleanly until Resend / SendGrid
 *              is connected — swap the exported `emailAdapter` in one line with
 *              zero changes to business services.
 */

import * as logger from "firebase-functions/logger";

export interface WelcomeClientEmailPayload {
  to: string;
  displayName: string;
  lang: "en" | "ar";
}

export interface ProviderPendingEmailPayload {
  to: string;
  displayName: string;
  companyName: string;
  lang: "en" | "ar";
}

export interface AccountReviewEmailPayload {
  to: string;
  displayName: string;
  decision: "approved" | "rejected" | "suspended" | "blocked";
  reason?: string;
  lang: "en" | "ar";
}

export interface IEmailAdapter {
  sendClientWelcome(payload: WelcomeClientEmailPayload): Promise<void>;
  sendProviderPending(payload: ProviderPendingEmailPayload): Promise<void>;
  sendAccountReviewDecision(payload: AccountReviewEmailPayload): Promise<void>;
}

export class StructuredLogEmailAdapter implements IEmailAdapter {
  async sendClientWelcome(payload: WelcomeClientEmailPayload): Promise<void> {
    logger.info("[EmailAdapter:noop] client_welcome", {
      to: payload.to,
      lang: payload.lang,
    });
  }

  async sendProviderPending(payload: ProviderPendingEmailPayload): Promise<void> {
    logger.info("[EmailAdapter:noop] provider_pending_review", {
      to: payload.to,
      companyName: payload.companyName,
      lang: payload.lang,
    });
  }

  async sendAccountReviewDecision(
    payload: AccountReviewEmailPayload
  ): Promise<void> {
    logger.info("[EmailAdapter:noop] account_review_decision", {
      to: payload.to,
      decision: payload.decision,
      lang: payload.lang,
    });
  }
}

export const emailAdapter: IEmailAdapter = new StructuredLogEmailAdapter();
