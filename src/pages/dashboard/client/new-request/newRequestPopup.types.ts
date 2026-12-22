/**
 * @file src/pages/dashboard/client/new-request/newRequestPopup.types.ts
 * @description Barrel re-export of pure v2.0 Business Client Request Form types & helpers
 *              plus Vite asset helper and popup view union.
 */

export type NewRequestPopupView =
  | "choose_start"
  | "previous_shipment"
  | "manual"
  | "packing_list"
  | "review";

export const newRequestAsset = (name: string) =>
  `${import.meta.env.BASE_URL}spider/new-request/${name}`;

export * from "./newRequestFormLogic";
