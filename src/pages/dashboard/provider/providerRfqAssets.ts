/**
 * @file src/pages/dashboard/provider/providerRfqAssets.ts
 * @description Local asset URL resolver for Provider Glass RFQ Detail & Offer Composer
 *              (Figma section 1393:13995). All assets are stored locally under
 *              public/spider/provider-rfq/ and cached by sw.js.
 */

export function providerRfqAsset(file: string): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base}spider/provider-rfq/${file}`;
}

export function providerDeskAsset(file: string): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base}spider/provider-desk/${file}`;
}

export function providerAnalyticsAsset(file: string): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base}spider/provider-analytics/${file}`;
}

export function providerInitiateAsset(file: string): string {
  const base = import.meta.env.BASE_URL || "/";
  return `${base}spider/provider-initiate/${file}`;
}
