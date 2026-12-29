"""Enumerate all pin-compatible return orders and compare to the Node CLI.

Run python3 -B tests/oracle.py from the source root. No third-party modules.
"""
from collections import deque
from copy import deepcopy
from itertools import groupby, permutations
from math import factorial
import json
import random
import subprocess

SEED = 20261229


def tables(n):
    """Keep seat n fixed. Fold the rotating strip into pairs at each step."""
    ring = deque(range(1, n))
    boards = {}
    for block in range(1, n):
        pivot = (ring[0], n)
        pairs = [pivot if block % 2 else pivot[::-1]]
        pairs.extend((ring[i], ring[-i]) for i in range(1, n // 2))
        boards[block] = pairs
        ring.rotate(n // 2 - 1)
    return boards


def calendar(boards, first, order):
    return [boards[i] for i in first] + [
        [(b, w) for w, b in boards[i]] for i in order
    ]


def strings(rounds, n):
    tracks = [""] * n
    for games in rounds:
        for white, black in games:
            tracks[white-1] += "W"
            tracks[black-1] += "B"
    return tracks


def score(tracks):
    triples = breaks = 0
    for track in tracks:
        for _, run in groupby(track):
            length = len(list(run))
            triples += max(0, length-2)
            breaks += length-1
    return triples, breaks


def include(old, value):
    if old is None or value < old[:2]:
        return (*value, 1)
    if value == old[:2]:
        return (*value, old[2]+1)
    return old


def as_dict(record):
    if record is None:
        return None
    return dict(zip(("triples", "breaks", "count"), record))


def reference(spec):
    n, first, pins, gap = (spec[k] for k in ("n", "first", "pins", "gap"))
    r = n-1
    boards = tables(n)
    mirrored = strings(calendar(boards, first, first), n)
    t, b = score(mirrored)
    mirror = dict(triples=t, breaks=b, ok=all(p == 0 or p == a for p, a in zip(pins, first)))
    free = [i for i, pin in enumerate(pins) if pin == 0]
    blocks = sorted(set(first) - set(pins))
    order = pins.copy()
    winner = []
    cells = [[None] * r for _ in range(r)]
    best = None
    feasible = 0
    for perm in permutations(blocks):
        for i, v in zip(free, perm):
            order[i] = v
        if any(r + order.index(k) - first.index(k) < gap for k in first):
            continue
        feasible += 1
        value = score(strings(calendar(boards, first, order), n))
        if best is None or value < best[:2]:
            # Sorted permutations over increasing slot indices give lexical order.
            winner = order.copy()
        best = include(best, value)
        for i, block in enumerate(order):
            cells[i][block-1] = include(cells[i][block-1], value)
    rounds = calendar(boards, first, winner) if winner else []
    result = dict(input=spec, feasible=feasible, ok=bool(winner), best=as_dict(best), order=winner,
                  mirror=mirror, colors=strings(rounds, n) if winner else [],
                  rounds=[sorted(games) for games in rounds],
                  cells=[[as_dict(x) for x in row] for row in cells])
    return result, factorial(len(blocks)), feasible


def compare(actual, expected):
    for key, value in expected.items():
        got = actual[key]
        if key == "rounds":
            # The order in which boards are displayed within a block is immaterial.
            got = [sorted(map(tuple, games)) for games in got]
        assert got == value, (expected["input"], key, got, value)
    if not actual["ok"]:
        assert actual["reason"] and actual["reasonZh"]


def cases():
    rng = random.Random(SEED)
    for n in (4, 6, 8, 10, 12, 14, 16):
        r = n-1
        base = list(range(1, n))
        if n <= 10:
            for gap in (1 if n < 10 else 7, r-1, r):
                yield dict(n=n, first=base, gap=gap, pins=[0]*r)
        for j in range(40 if n <= 8 else 8 if n == 10 else 2):
            first = rng.sample(base, r)
            pins = [0]*r
            k = rng.randrange(1, r+1) if n <= 8 else r-4
            for slot, block in zip(rng.sample(range(r), k), rng.sample(base, k)):
                pins[slot] = first[slot] if j % 4 == 0 else block
            yield dict(n=n, first=first, gap=rng.randint(1, r), pins=pins)
    # First block reserved too late to avoid displacing earlier ones, even
    # though the one explicitly pinned block meets its own gap requirement.
    yield dict(n=6, first=[1, 2, 3, 4, 5], pins=[0, 0, 0, 0, 1], gap=5)


def main():
    if not __debug__:
        raise RuntimeError("Enable assertions to run this check")
    designs = list({json.dumps(d): d for d in cases()}.values())
    assert len(designs) >= 100
    total = valid = infeasible = tied = cells = 0
    for start in range(0, len(designs), 30):
        batch = designs[start:start+30]
        proc = subprocess.run(["node", "cli.mjs", "--batch"], check=True,
                              input=json.dumps(batch), text=True, stdout=subprocess.PIPE)
        reports = json.loads(proc.stdout)
        assert len(reports) == len(batch)
        for spec, actual in zip(batch, reports):
            expected, tested, legal = reference(spec)
            compare(actual, expected)
            total += tested
            valid += legal
            infeasible += legal == 0
            tied += legal > 0 and expected["best"]["count"] > 1
            cells += (spec["n"]-1)**2
            if spec == designs[0]:
                for defect in ("calendar", "cell count"):
                    broken = deepcopy(actual)
                    if defect == "calendar":
                        broken["rounds"][-1][0].reverse()
                    else:
                        broken["cells"][0][broken["order"][0]-1]["count"] += 1
                    try:
                        compare(broken, expected)
                    except AssertionError:
                        continue
                    raise AssertionError("Missed a corrupted " + defect)
    assert infeasible and tied
    print(f"Permutation oracle seed {SEED}, {len(designs)} cases, "
          f"{total} orders checked, {valid} feasible orders, {cells} cells.")
    print(f"{infeasible} infeasible cases, {tied} with multiple winners. "
          "Colour reversal and altered cell count caught.")


if __name__ == "__main__":
    main()
