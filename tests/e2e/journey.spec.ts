import { expect, test } from "@playwright/test";
import { OIL, sampleChecks, samplePdf, sampleStateFile } from "../../src/product/sample.ts";
import { checkPage, lastMail, linkIn, newEmail, password, signIn, signUp } from "./helpers";

// Each run has its own address, so the sign-up limit does not stop the tests.
test.beforeEach(async ({ context }, info) => {
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.1.${info.workerIndex}.${info.parallelIndex + info.testId.charCodeAt(0) + info.testId.charCodeAt(5)}` });
});
const site = ["/", "/how-it-works", "/pricing", "/method", "/help", "/contact", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot", "/reset", "/no-such-page"];

test("from sign-up to a letter, with the owner's own files", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const last = new Date(); last.setUTCDate(1); last.setUTCMonth(last.getUTCMonth() - 1);
  const all = sampleChecks(last.toISOString().slice(0, 7)), two = all.filter((c) => c.payer === OIL).slice(-2);
  // The second page has a wrong price on one line, so its sums cannot all work out.
  two[1]!.lines[1]!.price += 4;

  await signUp(page, "Owner", "Miller family");
  await expect(page.getByRole("heading", { name: "Add your first statement" })).toBeVisible();
  await checkPage(page);
  await page.getByLabel("Your statement", { exact: true }).setInputFiles({ name: "first.pdf", mimeType: "application/pdf", buffer: Buffer.from(await samplePdf(two[0]!)) });
  await page.getByRole("button", { name: "Read this statement" }).click();
  await page.waitForURL(/statements\/[\w-]+$/);
  await expect(page.getByText("Every sum works out, and they add up to the check.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Leases we have not seen from this payer" })).toBeVisible();
  await checkPage(page);
  await page.getByRole("button", { name: "Save this statement" }).click();
  await expect(page.getByRole("heading", { name: `from ${OIL}` })).toBeVisible();

  await page.goto("/app/statements");
  await page.getByLabel("Your statement", { exact: true }).setInputFiles({ name: "second.pdf", mimeType: "application/pdf", buffer: Buffer.from(await samplePdf(two[1]!)) });
  await page.getByRole("button", { name: "Read this statement" }).click();
  await page.waitForURL(/statements\/[\w-]+$/);
  // The bad line is open and says why. Nothing claims that every sum works out.
  await expect(page.getByText("Look here:")).toHaveCount(1);
  await expect(page.getByText("Every sum works out")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Leases we have not seen from this payer" })).toHaveCount(0);
  await checkPage(page);
  const bad = page.locator("li.look"), good = sampleChecks(last.toISOString().slice(0, 7)).filter((c) => c.payer === OIL).at(-1)!.lines[1]!;
  await bad.getByLabel("Volume").fill(String(good.volume));
  await page.getByLabel("Price").fill("abc");
  await page.getByRole("button", { name: "Save this statement" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "price is not a number" })).toBeVisible();
  await page.getByLabel("Price").fill(String(good.price));
  await expect(page.getByText("Look here:")).toHaveCount(0);
  await page.getByRole("button", { name: "Save this statement" }).click();
  await expect(page.getByRole("heading", { name: "Why it changed" })).toBeVisible();
  await checkPage(page);

  await page.goto("/app/leases");
  await page.getByLabel("Production file from the survey").setInputFiles({ name: "lease.txt", mimeType: "text/plain", buffer: Buffer.from(sampleStateFile(sampleChecks(last.toISOString().slice(0, 7)))) });
  await page.getByRole("button", { name: "Add this file" }).click();
  await expect(page.getByText("Added 4 leases")).toBeVisible();
  await page.getByRole("link", { name: "HOFFMAN 2-14" }).first().click();
  await page.waitForURL(/leases\/[\w-]+$/);
  await checkPage(page);
  await page.getByRole("button", { name: /^Yes|this one|This is/ }).first().click();
  await expect(page.getByRole("button", { name: "Undo this match" })).toBeVisible();
  await expect(page.getByRole("region", { name: /volume beside the state/ })).toBeVisible();
  await checkPage(page);

  await page.goto("/app/questions");
  await checkPage(page);
  await page.getByText(/^See the .*line.* behind this$/).first().click();
  await page.getByRole("button", { name: "Write a letter" }).first().click();
  await page.waitForURL(/letters\/[\w-]+$/);
  await page.getByLabel("Your name").fill("Pat Miller");
  await page.getByLabel("Your mailing address").fill("12 Example Road\nGreat Bend, KS 67530");
  await page.getByLabel("The payer's mailing address").fill("100 Example Street\nWichita, KS 67202");
  await page.getByRole("button", { name: "Save and update the letter" }).click();
  await expect(page.getByText("Ready to print and mail.")).toBeVisible();
  await expect(page.getByText("K.S.A. 55-1622").first()).toBeVisible();
  await checkPage(page);
  const got = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download to print" }).click();
  expect((await got).suggestedFilename()).toMatch(/\.pdf$/);
  await page.getByLabel("Mailed on").fill(new Intl.DateTimeFormat("en-CA").format(new Date())); // The day where the browser is.
  await page.getByRole("button", { name: "Record the mailing" }).click();
  await expect(page.getByRole("heading", { name: "What happened" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a statement can be typed in, and a wrong sum is kept only on purpose", async ({ page }) => {
  await signUp(page, "Owner", "Typed family");
  await page.getByRole("button", { name: "Type one in" }).click();
  await page.waitForURL(/statements\/[\w-]+$/);
  await page.getByLabel("Payer's name").fill("Example Oil Co");
  await page.getByLabel("Check date").fill("2026-09-25");
  await page.getByLabel("Amount of the check").fill("100");
  await page.getByLabel("Name of the lease").fill("Miller A");
  await page.getByLabel("Month of sale").fill("2026-08");
  await page.getByLabel("Volume").fill("100"); await page.getByLabel("Price").fill("70"); await page.getByLabel("Gross value").fill("6400"); await page.getByLabel("Your decimal").fill("0.015625");
  await page.getByLabel("Your share before taxes").fill("100"); await page.getByLabel("Paid to you").fill("100");
  await checkPage(page);
  await page.getByRole("button", { name: "Save this statement" }).click();
  await page.getByLabel("The statement is printed this way").check();
  await page.getByRole("button", { name: "Save this statement" }).click();
  await expect(page.getByRole("heading", { name: "$100.00 from Example Oil Co" })).toBeVisible();
  await page.getByRole("link", { name: "Edit" }).click();
  // The line is open already, because its sum still does not work out.
  await page.getByLabel("Price").fill("64");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "$100.00 from Example Oil Co" })).toBeVisible();
  await page.goto("/app/history");
  await checkPage(page);
});

test("every screen of the sample opens, fits and is accessible", async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("/");
  await page.getByRole("button", { name: "Try it with sample data" }).click();
  await page.waitForURL("**/app");
  await expect(page.getByText("This is sample data")).toBeVisible();
  for (const path of ["/app", "/app/statements", "/app/leases", "/app/questions", "/app/letters", "/app/year", "/app/history", "/app/settings"]) { await page.goto(path); await checkPage(page); }
  for (const [list, link] of [["/app/statements", ".list a[href^='/app/statements/']"], ["/app/statements", "tbody th a"], ["/app/leases", "tbody th a"], ["/app/letters", ".list a"]] as const) {
    await page.goto(list); await page.goto((await page.locator(link).first().getAttribute("href"))!); await checkPage(page);
  }
  await page.goto("/app/statements");
  await page.getByRole("button", { name: "Read our made-up one" }).click();
  await page.waitForURL(/statements\/[\w-]+$/);
  await page.goto("/app/year");
  const got = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download for a spreadsheet" }).click();
  expect((await got).suggestedFilename()).toMatch(/^royalties-\d{4}\.csv$/);
  expect(errors).toEqual([]);
});

test("invite, reset the password, export and delete", async ({ page, browser }, info) => {
  const email = await signUp(page), guest = newEmail("guest");
  await page.goto("/app/settings");
  // The zone came from the browser when the workspace was made.
  const zone = page.getByRole("combobox", { name: "Time zone" }); await expect(zone).toHaveValue(await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone));
  await zone.selectOption("America/Los_Angeles"); await page.getByRole("button", { name: "Save time zone" }).click(); await expect(page.getByText("Saved.")).toBeVisible(); await page.reload(); await expect(zone).toHaveValue("America/Los_Angeles");
  await page.getByLabel("Email of the person to invite").fill(guest);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText(guest)).toBeVisible();
  const other = await browser.newContext(), theirs = await other.newPage();
  await theirs.goto(linkIn(lastMail(guest)));
  await expect(theirs.getByRole("heading", { name: "Join Corner Shop" })).toBeVisible();
  await checkPage(theirs);
  await theirs.getByLabel("Your name").fill("Guest");
  await theirs.getByLabel("Password").fill(password);
  await theirs.getByRole("button", { name: "Create account and join" }).click();
  await theirs.waitForURL("**/app");
  await theirs.goto("/app/settings");
  await expect(theirs.getByText("An owner can change it.")).toBeVisible(); await expect(theirs.getByRole("combobox", { name: "Time zone" })).toHaveCount(0);
  await expect(theirs.getByRole("button", { name: "Delete workspace" })).toHaveCount(0);
  await other.close();

  await page.goto("/app");
  if (info.project.name === "phone") await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/");
  await page.goto("/forgot");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText("a link is on its way")).toBeVisible();
  await page.goto(linkIn(lastMail(email)));
  await page.getByLabel("New password").fill("a brand new password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await page.waitForURL("**/sign-in?reset=1");
  await signIn(page, email, "a brand new password");
  for (const path of ["/app/settings", "/app/account"]) { await page.goto(path); await checkPage(page); }
  await page.goto("/app/settings");
  const zip = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download everything" }).click();
  expect((await zip).suggestedFilename()).toMatch(/\.zip$/);
  await page.getByRole("button", { name: "Delete workspace" }).click();
  await page.getByRole("button", { name: "Yes, delete workspace" }).click();
  await page.waitForURL("**/welcome");
});

test("the menu opens on a phone, and the contact form sends", async ({ page }, info) => {
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Menu" });
  if (info.project.name === "phone") { await menu.click(); await checkPage(page); } else await expect(menu).toBeHidden();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Help" }).click();
  await page.waitForURL("**/help");
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Sam");
  await page.getByLabel("Your email").fill("sam@example.com");
  await page.getByLabel("Message", { exact: true }).fill("How do I add a photo?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Thank you. We have your message.")).toBeVisible();
});

test("wrong password says so", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not the password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Invalid email or password" })).toBeVisible();
});

test("every public page is accessible and fits the screen", async ({ page }) => {
  for (const path of site) { await page.goto(path); await checkPage(page); }
});

test("two checks of one day are looked at together", async ({ page }) => {
  await signUp(page, "Owner", "Two Checks");
  const call = (method: string, path: string, body?: object) => page.evaluate(async ([m, p, b]) => { const r = await fetch(p!, { method: m, headers: { "content-type": "application/json" }, body: b }); if (!r.ok) throw new Error(await r.text()); return r.json(); }, [method, path, body && JSON.stringify(body)]);
  let payerId = "", leaseId = "", last = "";
  for (const [checkDate, checkNo, month, volume] of [["2026-08-25", "1", "2026-07", 100], ["2026-09-25", "2", "2026-08", 100], ["2026-09-25", "3", "2026-08", 200], ["2026-10-25", "4", "2026-09", 100]] as const) {
    last = (await call("POST", "/api/statements", { typed: true })).statement.id;
    await call("PUT", `/api/statements/${last}`, { payerId, payerName: "Example Oil Co", checkDate, checkNo, total: volume, lines: [{ leaseId, leaseName: "Becker", printed: "BECKER|1", month, product: "oil", volume, price: 64, gross: volume * 64, decimal: 0.015625, ownerGross: volume, ownerNet: volume, charges: [] }] });
    payerId = (await call("GET", "/api/payers")).payers[0].id; leaseId = (await call("GET", "/api/leases")).leases[0].id;
    if (checkNo === "3") { await page.goto("/app"); await expect(page.locator(".big")).toHaveText("$300.00"); await expect(page.getByText("2 checks together")).toBeVisible(); await checkPage(page); }
  }
  await page.goto(`/app/statements/${last}`);
  await expect(page.getByText(/^This check is \$200\.00 smaller than the 2 checks of .* together\./)).toBeVisible();
  await expect(page.getByRole("rowheader", { name: /^2 checks of/ })).toBeVisible();
  await checkPage(page);
  await page.goto("/app/statements"); await checkPage(page);
  await page.getByRole("row", { name: /2 checks together/ }).first().getByRole("link").first().click();
  await expect(page.getByText(/Example Oil Co sent 2 checks dated .*, so we look at them together\. They come to \$300\.00\. Together they are \$200\.00 larger than the one of/)).toBeVisible();
  await checkPage(page);
});
