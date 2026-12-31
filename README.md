# RoyaltyRead

See why your oil and gas royalty check changed, and what to ask about.

Royalty owners get a check with a page of small numbers. RoyaltyRead reads the page from a PDF or a photo, puts a dollar amount on every reason the check changed, sets the volumes beside the state's figures, and writes the letter Kansas law lets an owner send. It is about oil and gas royalties only.

![Why a check changed](docs/screenshots/why.png)

## Run it
You need Node 24.

```
npm install
npm run dev
```
Open http://127.0.0.1:5204 and press "Try it with sample data". `npm run seed` makes an account with sample data and prints its password.

With Docker: `docker compose up --build`, then open the same address.

For a real server, copy `.env.example` to `.env` and read the notes in it.

| Command | What it does |
|---|---|
| `npm test` | Unit and API tests |
| `PW_CHANNEL=chrome npm run test:e2e` | Browser tests on laptop and phone sizes |
| `npm run typecheck` | Types |
| `npm run backup` | Copies the database, files and the made secret to `backups/` |
| `npm run outbox` | Shows messages that were not emailed because no mail server is set |

`/api/health` says whether the app is up. Database changes run by themselves at start.

**To restore:** stop the app, put the files from the backup folder into the data folder and start again.

## Which states
- **Kansas:** the owner saves the lease's production file from the Kansas Geological Survey's website and adds it here. RoyaltyRead never fetches from the survey. Months before 1987 are left out, because a company owns the rights to those figures. The request letter is for Kansas leases.
- **Everywhere else:** statements, changes, questions and yearly totals work. The owner types in the state's volumes.

## How well does it work?
**All of this was measured on pages we made up. The person who wrote the pages also wrote the reader, so real statements will be harder.** No real owner's statement and no real file from the Kansas survey has been tried yet.

**New page layouts.** Three groups of three layouts, 100 pages of each. Each group was scored once before it was used to improve the reader. A line counts only if all ten things on it are right. The simple way gives each number the meaning of the heading above it.

| Group | RoyaltyRead | Simple way |
|---|---|---|
| First | 17 of 1,056 lines | 0 |
| Second, after fixes from the first | 0 of 979 lines | 0 |
| Third, after fixes from the second | **964 of 964 lines** | 329 |

The first two scores are poor, and a layout unlike all nine can still give such a score. That is why the owner checks every page, and why a payer's first page asks about lease names and charges.

**Pictures**, on layouts the reader knew: on 52 rough photos the money was right on 175 of 176 lines, and everything on 154. The one page with a wrong amount was marked by its sums.

**Which state lease is it?** Of 816 made-up owners whose lease was on the list, the first suggestion was right for 805. The closest spelling was right for 711. If the lease is not on the list, a wrong one is still suggested more than half the time, so a person confirms every match.

**Reasons for a change** add up to the difference, to the cent, on 3,000 random pairs of checks.

Details are in `docs/MEASUREMENTS.md`.

## What it does not do
- Say that a payer owes money, or that a deduction is not allowed.
- Compare the price with a market price.
- Give legal or tax advice. The letter has not been reviewed by a lawyer.
- Send the letter. The owner prints and mails it.
- Read handwriting.

## How records are kept
- Every read and write is held to one workspace. Tests try to cross that line on every route.
- Statements are read on this server and sent to no other company. `onnxruntime-node`, which runs the reader, can send usage data to Microsoft. It is switched off before the library loads, and a test fails if that stops being true.
- Statement pages and figures are plain in the data folder. **Encrypt the server's disk.**
- Passwords are hashed. Changes from other websites are refused. Sign-in attempts are limited. Uploads are checked by their contents, not their names.
- A person can export or delete everything. Sample workspaces go after 24 hours.

## Folders
`src/engine` reads statements and does the sums, with no web framework in it. `src/product` connects it to the database. `src/server` is accounts, workspaces, files and billing. `docs/PRODUCT.md` says what the product must do, and `STATUS.md` shows the proof.

## Licence
Copyright (c) 2026 Ahmad Kashif. AGPL-3.0, see `LICENSE`: if you host a changed version for others, you must share your changes. Fonts, models and packages by others keep their own licences, listed in `DATA_LICENSES.md`.
