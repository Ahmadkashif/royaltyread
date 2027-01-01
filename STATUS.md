# Status

Version 0.1, 2026-12-31. Each line of "Done means" in `docs/PRODUCT.md`, with its proof.

| # | What must be true | Proof |
|---|---|---|
| 1 | A stranger gets from sign-up to an explained statement with only their own file | `tests/e2e/journey.spec.ts`, "from sign-up to a letter", on laptop and phone |
| 2 | An unseen layout is read, and any line whose sums do not agree is marked | `docs/MEASUREMENTS.md` for the scores. `tests/unit/reading.test.ts`, "a wrong figure on the page is never passed as right". The browser journey adds a page with a wrong price |
| 3 | A photo is read, with a correction screen beside the picture | `tests/unit/reading.test.ts`, "a leaning photo"; the browser journey corrects a line |
| 4 | The reasons add up to the change, to the cent | `tests/unit/money.test.ts`, 3,000 random pairs |
| 5 | A state lease is suggested with reasons, used only after a person confirms, and can be undone | `tests/api/royalty.test.ts`, "a state file is added"; the browser journey |
| 6 | State and paid volumes are compared by month, with a note that sales and production differ | `tests/unit/money.test.ts`; the browser journey |
| 7 | A new or larger deduction is shown beside the owner's own lease words, with no verdict | `tests/unit/money.test.ts`; the lease page in the sample |
| 8 | Every question opens the lines behind it | The browser journey |
| 9 | The letter names what K.S.A. 55-1622 allows, leaves out months it does not, and accuses nobody | `tests/unit/money.test.ts`, `tests/api/royalty.test.ts`, "a letter keeps its words" |
| 10 | Year totals equal the sum of the checks and list what is missing | `tests/unit/money.test.ts`; `tests/api/royalty.test.ts`, "a year's sheet" |
| 11 | One workspace never sees another's records | `tests/api/isolation.test.ts`, every route; `tests/api/royalty.test.ts` tries to match and save across workspaces |
| 12 | Everything can be exported, and a statement or workspace deleted | `tests/api/accounts.test.ts`, `tests/api/royalty.test.ts`, and in the browser |

## Checked from a clean copy, 2026-12-31
The folder was copied without build output, installed from the lock file and run again.

| Check | Result |
|---|---|
| Dependency audit | 0 known problems |
| Types | no errors |
| Unit and API tests | 116 of 116 pass on 2027-01-01 |
| Browser tests, laptop and phone at 360 px, with accessibility checks | 16 of 16 pass on 2027-01-01 |
| Lighthouse, home, phone and laptop | 100 performance, 100 accessibility, 100 best practices, 100 search |
| Lighthouse, pricing, phone and laptop | 99 and 100 performance, 100 for the rest |
| Lighthouse, method, phone and laptop | 98 and 100 performance, 100 for the rest |
| Home page size | 230 KB before pictures, 158 KB of pictures |
| Docker | builds, answers its health check, reads the made-up statement as a PDF and as a picture, and shows the page picture |

## Limits
- **No real file from the Kansas survey has been tried.** The reader for it was built from the survey's own description and tested on made-up files. Download one production file by hand and add it before launch.
- **No real owner's statement has been tried.** Every score is on pages we made up, and we wrote the reader too. Try 20 to 30 real statements from several payers before charging money.
- The first two groups of new layouts scored near zero on whole lines before we fixed what they showed. A payer with an unusual layout can still give a page that needs a lot of correcting.
- Sums do not catch a wrong lease name or a tax listed as a deduction. The app asks about both on a payer's first page.
- When the right state lease is not in the file, a wrong one is still suggested more than half the time. A person has to confirm.
- One page is read at a time on a server. A photo takes 4 to 12 seconds.
- Kansas is the only state whose files can be added. Official pages of North Dakota, New Mexico, Utah, Montana, Colorado and the federal energy statistics office refused or did not answer our automated visits, so none of their figures are used.

## Before launch
- [ ] Try one Kansas production file, downloaded by hand.
- [ ] Try real statements, with the owners' consent.
- [ ] A Kansas oil and gas lawyer reads the letter and the help page.
- [ ] Lawyer's review of `/privacy` and `/terms`. Both are drafts.
- [ ] Trademark search for the name.
- [ ] `CONTACT_EMAIL`, `AUTH_SECRET`, `APP_URL`, `SMTP_URL` and the Stripe keys. Without Stripe keys the app takes no money and says so.
- [ ] An encrypted disk and daily backups on the server.

## Fixed on 2027-01-01
- Two checks of one payer on one day stood in a random order. So the next check could be compared with either one. They now count as one payment: both are compared together with the payment before and the one after, and the page says so.
- A question could run backwards, such as "It was 0.02 for August and 0.015625 for July". A changed share and a larger deduction are now looked for by the month sold, not by the check. A charge is new when no earlier statement has it. Inside one day the month sold decides.

## Changed in the shared kit
The notes example, the Files page and the public share pages were taken out. The route that makes share links is still there and refuses every request, because no table is listed for sharing. The home, website and account pages have our own design. In `src/server/scoped.ts`, `list` can keep rows with the same value in the order they were added.

## Usage data
Next.js and the Stripe library can send usage data. Both are switched off (`tests/api/usage-data.test.ts`). `onnxruntime-node` can send usage data to Microsoft. It is switched off before the library loads (`tests/unit/telemetry.test.ts`).
