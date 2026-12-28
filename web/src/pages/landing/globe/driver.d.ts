export interface LandingGlobeCopy {
  rtl: boolean;
  client: string;
  providers: string;
  offers: [string, string, string, string, string][];
  heads: [string, string, string, string];
  freightRequest: string;
  rfq: string;
  chips: [string, string, string];
}

export function mountLandingGlobe(copy: LandingGlobeCopy): void;
export function setLandingGlobeAuthOpen(isOpen: boolean): void;
export function unmountLandingGlobe(): void;
