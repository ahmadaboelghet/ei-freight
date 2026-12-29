import { expect, Page, test } from "@playwright/test";

function getFutureIsoDate(daysFromToday: number): string {
  const date = new Date(Date.now() + daysFromToday * 86_400_000);
  return date.toISOString().slice(0, 10);
}

/**
 * Blocks external Firebase / Google endpoints so E2E tests always run cleanly
 * against the isolated in-memory Demo Mode without ever touching production data.
 */
async function isolateFromProductionFirebase(page: Page): Promise<void> {
  await page.route(
    /https?:\/\/([^/]*\.)?(googleapis\.com|firebaseio\.com|cloudfunctions\.net|firestore\.googleapis\.com|identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com|firebasestorage\.googleapis\.com)(\/|$)/,
    (route) => route.abort("failed")
  );
}

test.describe("Spider Freight Platform — E2E", () => {
  test("Landing page renders Spider brand, toggles EN/AR RTL, and shows blocked account error", async ({
    page,
  }) => {
    await isolateFromProductionFirebase(page);
    await page.goto("/");

    // Verify default Arabic RTL Landing Page
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("button", { name: "تسجيل الدخول" })).toBeVisible();
    await expect(page.getByText("Spider", { exact: false }).first()).toBeVisible();

    // Toggle to English LTR
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();

    // Toggle back to Arabic RTL, then back to English LTR for sign-in error check
    await page.getByRole("button", { name: "العربية" }).click();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(page.getByRole("button", { name: "تسجيل الدخول" })).toBeVisible();
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();

    // Open Sign-In modal and verify blocked account error banner
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await page.getByPlaceholder("omar@atlashomeware.com").fill("blocked@test.com");
    await page.getByPlaceholder("••••••••••").fill("Demo123!");
    await page.getByRole("dialog").getByRole("button", { name: "Sign in" }).click();

    await expect(
      page.getByText("This account is not allowed to access the workspace.")
    ).toBeVisible();
  });

  test("Full freight lifecycle: Client -> Admin Dispatch -> Provider Quote -> Admin Markup & Shortlist -> Client Select -> Execution & Sea B/L Tracking", async ({
    page,
  }) => {
    await isolateFromProductionFirebase(page);
    await page.addInitScript(() => {
      window.localStorage.setItem("ei_freight_lang", "en");
    });
    await page.goto("/");

    // ─────────────────────────────────────────────────────────────────────────
    // 1. CLIENT SIGN-IN & CREATE SEA FCL REQUEST
    // ─────────────────────────────────────────────────────────────────────────
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByPlaceholder("omar@atlashomeware.com").fill("nour@atlashomeware.com");
    await page.getByPlaceholder("••••••••••").fill("Demo123!");
    await page.getByRole("dialog").getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/#\/dashboard/);
    await expect(page.getByRole("button", { name: /New freight request/i })).toBeVisible();

    // Open New Request popup and clone Sea FCL shipment (Quo-1056)
    await page.getByRole("button", { name: /New freight request/i }).click();
    await expect(page.getByRole("heading", { name: "New freight request" })).toBeVisible();
    await page.getByRole("button", { name: "Choose a shipment" }).click();
    await expect(page.getByRole("heading", { name: "Use a previous shipment" })).toBeVisible();
    await page.getByRole("button", { name: /^Quo-1056/i }).click();
    await page.getByRole("button", { name: "Use this shipment" }).click();

    // Fill required fields cleared on clone (Incoterm EXW + pickup, Cargo Ready Date, Routing, B/L, Payment)
    const incotermSection = page.locator("[data-section-id='incoterm']");
    await incotermSection.getByRole("button", { name: "EXW", exact: true }).click();
    await incotermSection.locator("select").selectOption("CN");
    await incotermSection
      .getByPlaceholder("Factory, warehouse, industrial zone…")
      .fill("Shanghai Industrial Zone, Building 4");

    const cargoSection = page.locator("[data-section-id='cargo']");
    const readyDateInput = cargoSection.locator("input[type='date']");
    await readyDateInput.fill(getFutureIsoDate(7));

    // Set container quantity & FCL service preference (required on Sea FCL)
    await cargoSection.getByPlaceholder("e.g. 2").first().fill("2");
    await cargoSection.getByRole("button", { name: "Liner", exact: true }).click();

    // Explicitly mark Dangerous = No and Refrigerated = No if radio/toggle defaults unset
    const termsSection = page.locator("[data-section-id='terms']");
    await termsSection.getByRole("button", { name: "Direct", exact: true }).click();
    await termsSection.locator("select").selectOption("original_bl");
    await termsSection.getByRole("button", { name: "Cash", exact: true }).click();

    // Review & Submit
    const reviewBtn = page.getByRole("button", { name: "Review request" }).first();
    await reviewBtn.click();

    // Verify Review Screen appears; if a validation banner appears (e.g. conditional weight), fail clearly
    const submitBtn = page.getByRole("button", { name: "Submit request" });
    await expect(submitBtn).toBeVisible();
    await submitBtn.click();

    // Wait for modal to close and capture newly created REQ-P-... code on Client Home
    await expect(submitBtn).toBeHidden();
    const newReqText = await page.getByText(/REQ-P-\d{4}-[A-Z0-9]{4}/).first().textContent();
    expect(newReqText).toBeTruthy();
    const reqIdMatch = (newReqText || "").match(/REQ-P-\d{4}-[A-Z0-9]{4}/);
    expect(reqIdMatch).not.toBeNull();
    const reqId = reqIdMatch![0];

    // ─────────────────────────────────────────────────────────────────────────
    // 2. ADMIN REVIEW & DISPATCH TO PROVIDERS
    // ─────────────────────────────────────────────────────────────────────────
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("button", { name: /Ibrahim Al-Iraqi/i }).click();

    await expect(page.getByRole("button", { name: "RFQ pipeline" }).first()).toBeVisible();
    await page.getByRole("button", { name: "RFQ pipeline" }).first().click();

    const adminRfqRow = page.locator("tbody tr", { hasText: "Furniture components" }).first();
    await expect(adminRfqRow).toBeVisible();
    await adminRfqRow.click();

    await expect(page.getByText("SilkRoute Forwarding")).toBeVisible();
    await expect(page.getByText("BlueWave Logistics")).toBeVisible();
    await page.getByRole("button", { name: /Dispatch automatic matches/i }).click();

    // Verify stage transitioned out of pre-dispatch request
    await expect(page.getByRole("button", { name: /Dispatch additional|Dispatched/i }).first()).toBeVisible();

    // ─────────────────────────────────────────────────────────────────────────
    // 3. PROVIDER QUOTE SUBMISSION + DOUBLE-BLIND INVARIANT CHECK
    // ─────────────────────────────────────────────────────────────────────────
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("button", { name: /SilkRoute Forwarding/i }).click();

    await expect(page.getByRole("button", { name: "Matched RFQs" }).first()).toBeVisible();
    await page.getByRole("button", { name: "Matched RFQs" }).first().click();

    const providerRfqCard = page.locator("div", { hasText: reqId }).filter({
      has: page.getByRole("button", { name: "Quote" }),
    }).first();
    await expect(providerRfqCard).toBeVisible();
    await providerRfqCard.getByRole("button", { name: "Quote" }).click();

    // Double-Blind invariant: Provider must NEVER see client identity
    await expect(page.getByText("Submit offer")).toBeVisible();
    const providerBodyText = await page.locator("body").innerText();
    expect(providerBodyText).not.toContain("Atlas Homeware");
    expect(providerBodyText).not.toContain("Nour Hassan");

    // Fill Sea FCL offer details (vessel name, freight rate = 2400, discharge = 350)
    await page.getByPlaceholder("MSC Aurora").fill("MSC Spider Express");
    await page.locator("form input[type='date']").first().fill(getFutureIsoDate(14));
    await page.locator("form input[type='date']").nth(1).fill(getFutureIsoDate(45));

    // Set freight & discharge rates on each container row cleanly
    const freightRateInputs = page.locator("form div:has(> span:text-is('Freight / container *')) input[type='number']");
    const dischargePrimaryInputs = page.locator(
      "form div:has(> span:text-is('Discharge / container *')) > div:nth-of-type(1) input[type='number']"
    );
    const rowCount = await freightRateInputs.count();
    expect(rowCount).toBeGreaterThan(0);
    for (let i = 0; i < rowCount; i++) {
      await freightRateInputs.nth(i).fill("2400");
      await dischargePrimaryInputs.nth(i).fill("350");
    }

    await page.getByRole("button", { name: "Submit offer" }).click();
    await expect(page.getByText(/submitted/i).first()).toBeVisible();

    // ─────────────────────────────────────────────────────────────────────────
    // 4. ADMIN FREIGHT-ONLY MARKUP (10%) & SHORTLIST TO CLIENT
    // ─────────────────────────────────────────────────────────────────────────
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("button", { name: /Ibrahim Al-Iraqi/i }).click();

    await page.getByRole("button", { name: "RFQ pipeline" }).first().click();
    const offerStageRow = page.locator("tbody tr", { hasText: "Furniture components" }).first();
    await expect(offerStageRow).toBeVisible();
    await offerStageRow.click();

    await expect(page.getByRole("table").getByText("SilkRoute Forwarding")).toBeVisible();

    // Open Batch Markup modal & apply 10% freight-only markup
    await page.getByRole("button", { name: "Set markup for selected" }).click();
    await expect(page.getByRole("heading", { name: /Set markup for \d+ selected offers/i })).toBeVisible();
    const markupModalInput = page.locator("div.fixed input[type='number']");
    await markupModalInput.fill("10");
    await page.getByRole("button", { name: "Apply markup" }).click();

    // Verify markup percentage applied (10 %) and discharge cost untouched (700 for 2x350)
    await expect(page.getByRole("table").getByText("10 %")).toBeVisible();
    await expect(page.getByRole("table").getByText("USD 5,280")).toBeVisible();
    await expect(page.getByRole("table").getByText("USD 700")).toBeVisible();

    // Send shortlisted offer(s) to client
    await page.getByRole("button", { name: /Send \d+ offers? to client/i }).click();
    await expect(page.getByRole("heading", { name: "Send quotation to client" })).toBeVisible();
    await page.getByRole("button", { name: "Confirm & Send" }).click();
    await expect(page.getByText("Offers sent · awaiting client decision")).toBeVisible();

    // ─────────────────────────────────────────────────────────────────────────
    // 5. CLIENT BLINDED OFFER REVIEW & SELECTION
    // ─────────────────────────────────────────────────────────────────────────
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("button", { name: /Atlas Homeware/i }).click();

    const clientNewCard = page
      .locator("div.rounded-\\[20px\\]", { hasText: reqId })
      .first();
    await expect(clientNewCard).toBeVisible();
    await clientNewCard.getByRole("button", { name: /View/i }).click();

    await expect(page.getByRole("heading", { name: "Choose an offer" })).toBeVisible();

    // Double-Blind invariant: Client must NEVER see provider identity
    const clientBodyText = await page.locator("body").innerText();
    expect(clientBodyText).not.toContain("SilkRoute Forwarding");
    expect(clientBodyText).not.toContain("Tarek Mansour");

    // Select offer and confirm — moves straight to In progress automatically
    await page.getByRole("button", { name: /Select offer/i }).first().click();
    await expect(page.getByText("Confirm offer selection")).toBeVisible();
    await page.getByRole("button", { name: "Confirm selection" }).click();
    await expect(page.getByRole("heading", { name: "Shipment in progress" })).toBeVisible();
    await expect(page.getByText("Offer selected. Execution has started.")).toBeVisible();

    // ─────────────────────────────────────────────────────────────────────────
    // 6. ADMIN TRACKING UPDATE & SEA B/L RELEASE (NO MANUAL START EXECUTION)
    // ─────────────────────────────────────────────────────────────────────────
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("button", { name: /Ibrahim Al-Iraqi/i }).click();

    await page.getByRole("button", { name: "RFQ pipeline" }).first().click();
    const activeRow = page.locator("tbody tr", { hasText: "Furniture components" }).first();
    await expect(activeRow).toBeVisible();
    await activeRow.click();

    // Already in_progress automatically — Update shipment is immediately visible
    await expect(page.getByRole("button", { name: "Update shipment" })).toBeVisible();

    // Update shipment schedule status -> Departed
    await page.getByRole("button", { name: "Update shipment" }).click();
    await page.locator("div.fixed select").selectOption("departed");
    await page.locator("div.fixed").getByRole("button", { name: "Save & Notify Client" }).click();

    // Sea-only B/L release status update (released requires date)
    const blButton = page.getByRole("button", { name: "Update B/L status" });
    await expect(blButton).toBeVisible();
    await blButton.click();
    await page.locator("div.fixed select").selectOption("released");
    await page.locator("div.fixed").getByRole("button", { name: "Save B/L status" }).click();

    // Switch back to Client and verify In Progress + B/L Released tracking view
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("button", { name: /Atlas Homeware/i }).click();

    const clientActiveCard = page
      .locator("div.rounded-\\[20px\\]", { hasText: reqId })
      .first();
    await expect(clientActiveCard).toBeVisible();
    await clientActiveCard.getByRole("button", { name: /View/i }).click();

    await expect(page.getByRole("heading", { name: "Shipment in progress" })).toBeVisible();
    await expect(page.getByText("B/L Released", { exact: true })).toBeVisible();
    await expect(page.getByText("B/L release status", { exact: true })).toBeVisible();
  });
});
