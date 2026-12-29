# How much does one more date lock cost?

The club example fixes the first nine rounds in Berger order and requires the colour-reversed games from block 7 in round 14. With minimum round difference 5, a literal repeat of the original order violates the lock. The solver returns seven best orders among 9,600 legal ones. Four start with block 5 and three start with block 3. Requiring block 4 instead costs four extra same-colour adjacencies. Requiring block 1 first forces at least two monochromatic three-game windows. The full matrix and game list are in [club.json](evidence/club.json). These constraints are illustrative.

## Reference checks

The [FIDE Handbook annex](https://handbook.fide.com/chapter/C05Annex1) describes Berger rounds and recommends exchanging the last two rounds of the first cycle to avoid three successive games of one colour. [Competition rules, section 5](https://handbook.fide.com/files/handbook/Competition_Rules.pdf) discuss double-round adjustments and advance notice of restrictions. This tool supports planning before a draw. No endorsement, entitlement to reorder a published event or empirical advantage for any player is implied.

We generated the groups by rotating the first n−1 numbers, advancing the pivot by n/2 each round, alternating its colour against number n and folding the ring on either side. Across all seven even fields from 4 to 16, **371 oriented pairs** agree with the HTML annex. The comparison ignores board order within each round. All player numbers occur exactly once per round and every unordered pair occurs once per leg.

A cross-check against [C02Standards, section 13.17](https://handbook.fide.com/files/handbook/C02Standards.pdf#page=30) found one different pairing. The 16-player round 6 in this PDF lists both 13–8 and 14–8. This repeats 8 and omits 9. The HTML version and the rotation give 13–9 and 14–8. Round 10 also lists two games in a different order. [The test](tests/source.py) expects the known numerical discrepancy with this PDF edition. A change in the source should trigger review. No handbook pages are bundled.

Optional online reference check using curl, Python and Poppler from the source root.

```sh
mkdir -p dist
curl -qfsSL https://handbook.fide.com/chapter/C05Annex1 -o dist/annex.html
curl -qfsSL https://handbook.fide.com/files/handbook/C02Standards.pdf -o dist/berger.pdf
sha256sum dist/berger.pdf
pdftotext -layout dist/berger.pdf dist/berger.txt
python3 -B tests/source.py dist/annex.html dist/berger.txt
```

Recorded PDF SHA-256 was 431dfeab6b4dde06518484f6252ba6f35980d7fe687abb49359cae702d497266. See [reference output](evidence/reference.txt).

## Controlled comparison

Ten players, no locks. Return colours are reversed in every row. A break is a same-colour adjacency for an individual. A triple is a sliding three-game same-colour window. Both sums include the join and the fixed first leg.

|First order|Minimum gap|Return order|Triples|Breaks|
|---|---:|---|---:|---:|
|1 through 9|9|1 through 9, forced|2|24|
|1 through 9|8|1 through 9, reference|2|24|
|1 through 9|8|2 through 9, then 1, optimal|0|20|
|1 through 7, then 9, 8|8|1 through 9, suggested adjustment and optimal under this first order|0|24|
|1 through 7, then 9, 8|8|Repeat the adjusted order|0|30|

The second and third rows isolate the effect of return reordering. The third and fourth compare different fixed first legs under the same gap. The interface baseline always repeats the supplied first order. No unpinned result is a solution to the club example. Even with perfect alternation as a goal the gap matters. In the open 16-player example, the unique optimum reverses the entire block order and starts with an immediate rematch.

## Algorithm and invariants

The UI and CLI share engine.mjs. Let R = n−1, and let i be the 1-based slot within the return leg. A block first played at position j is allowed if R + i − j ≥ gap. Reserve all pinned blocks up front and reject any impossible pinned distance. Eligible unreserved blocks form nested sets as slots advance. At free slot k among the free slots, exactly k−1 eligible blocks have been used. Multiply the remaining choice counts to count legal calendars. A shortfall provides a prefix witness. A single late lock can starve an early slot even though its own distance is legal.

For optimisation, store the subset of return blocks used and the ordered last two blocks. The first leg supplies missing history at the start. These are sufficient because appending one block adds only the breaks ending there and the triples ending there. Colour bit masks give both counts by comparing consecutive masks. Encode the ordered objective as 512 times triples plus breaks. At most 16 × 29 = 464 breaks occur. The multiplier cannot change the ordering. This objective sums across players, so improvements can be distributed unevenly.

Every edge adds one bit. A reverse pass over the resulting acyclic graph finds the best remaining score and number of best completions. A forward pass finds the best prefix score and multiplicity at each state. To test an extra pin, consider all edges placing that block in that slot. Minimise prefix plus edge plus suffix. For each tied edge multiply the prefix and suffix counts, then add across ties. Every legal calendar uses exactly one edge at that depth. This gives all single-pin results in two passes. Joint choices still require a new solve. Following the smallest block ID that preserves suffix optimality at each step resolves ties deterministically.

There are O(2^R R²) states and O(2^R R³) transitions. Each mask receives a compact table indexed by ranks among its k set bits. Two score arrays and two count arrays use 24 bytes per allocated entry. The counts, including tied path products, cannot exceed 15! = 1,307,674,368,000, safely within exact binary64 integers. Do not raise the field limit without revisiting arithmetic, latency and memory. A 16-player solve is synchronous and can pause the interface, particularly on older phones.

## Evidence and limits

[Raw run](evidence/run.txt). Node 24.22.3 on a Linux x64 AMD EPYC 9V74, one JS thread. The direct baseline caches colour-window costs, prunes illegal choices and scores all cells in a single depth-first enumeration. The two implementations share Berger generation. Each receives identical input and must return the same optimum, multiplicity, representative and full additional-pin matrix. One warm-up each, then five alternating measurements per case. Timings include setup. The subset solver additionally builds the pairing report.

|Ten-player input|Legal returns|Subset median ms|Enumeration median ms|
|---|---:|---:|---:|
|Club|9,600|1.548|1.243|
|Gap 1, no locks|362,880|1.612|17.985|
|Gap 9, no locks|1|0.159|0.548|

Direct enumeration was faster on the club example. Timings fluctuate with allocation and runtime optimisation. The largest open field ran once in 549 ms with peak process RSS 87,888 KiB, producing 0 triples and 28 breaks. Enumeration of 15! orders was not attempted.

The independent Python check uses a rotating deque, run lengths and literal permutations on 145 inputs (seed 20261229). Of 1,110,168 orders after fixing pins, 13,587 satisfy the distance rule. All 5,497 cells agree, including 46 infeasible designs and eight designs with ties. For fields above ten the permutation checks use heavily pinned calendars. The largest open solve has structural checks, not an independent exhaustive comparison. Deliberate colour reversal and an altered cell count were detected. The CLI suite also rejects 25 bad inputs and 11 corrupted reports.

Chromium checks cover desktop and emulated mobile widths. Automated axe checks cannot establish complete accessibility. The six-file standalone site contains index.html, app.mjs, engine.mjs, style.css, LICENSE and .nojekyll. Code and original SVG are MIT. Test-only packages are Playwright and Playwright Core (Apache-2.0), axe-core (MPL-2.0) and optional macOS fsevents (MIT). No external data, accounts or network calls are required to solve.
