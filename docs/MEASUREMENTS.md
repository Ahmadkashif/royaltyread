# How well it reads a statement

All pages here are made up. Volumes, prices, names and numbers are random. The reader and the page layouts had the same author, so real statements will be harder.

"Right" means all ten things on a line are right: property, month, product, volume, price, decimal, your share, tax, deductions and net. "Simple way" gives each number the meaning of the heading above it.

| Group | First score, before any fix | Simple way |
|---|---|---|
| First set aside: 3 layouts, 300 pages | 17 of 1,056 lines | 0 of 1,056 |
| Second set aside: 3 new layouts, 300 pages | 0 of 979 lines | 0 of 979 |
| Third set aside: 3 new layouts, 300 pages | 964 of 964 lines | 329 of 964 |

Each group was written before the fixes that came ahead of its score, and scored once with the reader frozen. After its first score, a group was used to improve the reader, so later scores on it are not a fair test.

## What went wrong in the first two groups
- The property number stuck to the property name.
- Headings in words the reader did not know were missed, so taxes were taken for deductions. In one layout the tax and the net were swapped. The check total did not agree, so the page would have been marked.
- In other layouts all the sums agreed while the name or the kind of charge was wrong. Sums cannot catch that. This is why the product asks the owner to check names and charges on the first statement from each payer.

## Still wrong
On two layouts in the second group, some pages have headings or numbers printed over each other. There, 121 of 145 and 104 of 133 lines are fully right.

## Published sample pages
Two sample statements that companies publish, from Continental Resources and ConocoPhillips, were used while building, so they are not a fair test. On the four sales in them, the volume, price, decimal, share, taxes, deductions and net are right. The property name on three of the four has stray characters. The page of the Continental sample that repeats the lines in large print is read as two extra lines.

## Pictures
The same made-up layouts, turned into pictures. The reader had already been improved on all of them, so this measures the step from picture to text, not new layouts.

| | Clean scan, 200 dots an inch | Rough phone photo |
|---|---|---|
| Pages | 26 | 52 |
| Money right | 83 of 83 lines | 175 of 176 lines |
| Everything on the line right | 72 of 83 | 154 of 176 |
| Pages with a wrong amount | 0 | 1, and its sums marked it |
| Time for a page, on a busy machine | 4 to 7 seconds | 7 to 12 seconds |

"Rough" means tilted up to 2.5 degrees, uneven light, soft focus and strong JPEG compression. No real phone photo was tried. Most misses were a tax listed as a deduction in one layout, and in another a name with the county stuck to it. After this test we changed the reader to cut the county off. The scores above are from before that change.

## Which state lease is it?
`1,000` made-up owners, each with 30 state leases. Names had other spellings, shortened words or swapped letters, volumes differed by up to 6%, and 15% were paid on a quarter less than the state had. The settings were written before the first run, and the matcher was not changed after it. We also wrote the matcher, so real names may be harder.

| | RoyaltyRead | Closest spelling |
|---|---|---|
| The right lease is there: first suggestion right | 805 of 816 (98.7%) | 711 of 816 (87.1%) |
| The right lease is there: among the suggestions | 813 of 816 | not measured |
| The right lease is not there: still suggests one | 106 of 184 | always |

The last row is why a person confirms every match.

## Reasons for a change
3,000 random pairs of checks: the reasons added up to the difference, to the cent, in all of them (`tests/unit/money.test.ts`).

## Not measured
- Real owners' statements.
- A real production file from the Kansas survey. The file reader was built from the survey's own description of the format and tried only on made-up files.
