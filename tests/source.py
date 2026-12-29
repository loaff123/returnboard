"""Compare numerical fixtures against the FIDE website and the PDF text."""
import json
import re
import subprocess
import sys
from pathlib import Path
from html import unescape

if not __debug__:
    raise SystemExit('Enable assertions')
html = unescape(re.sub('<[^>]+>', ' ', Path(sys.argv[1]).read_text()))
pdf = Path(sys.argv[2]).read_text()
code = "import {berger} from './engine.mjs';console.log(JSON.stringify([4,6,8,10,12,14,16].map(berger)))"
draws = json.loads(subprocess.check_output(['node','--input-type=module','-e',code]))
for kind, source in [('HTML', html), ('PDF', pdf)]:
    section = source.split('3 or 4 players:')[-1].split('For a double-round')[0]
    count = 0
    errors = []
    for n, draw in zip(range(4,17,2), draws):
        chunk = section if n == 4 else section.split(f'{n-1} or {n} players:')[1]
        chunk = chunk.split(f'{n+1} or {n+2} players:')[0]
        rounds = re.split(r'Rd\s*\d+\s*:', chunk)[1:]
        assert len(rounds) == n-1, (kind, n, len(rounds))
        for i, row in enumerate(rounds):
            pairs = [list(map(int, p)) for p in re.findall(r'(\d+)\s*-\s*(\d+)',row)]
            assert len(pairs)==n//2
            if sorted(draw[i])!=sorted(pairs):
                errors.append((n,i+1,[p for p in pairs if p not in draw[i]],
                               [p for p in draw[i] if p not in pairs]))
            count += len(pairs)
    print(kind,count,'oriented pairs. Differences (field, round, printed, generated)',errors)
    assert errors == ([(16,6,[[13,8]],[[13,9]])] if kind=='PDF' else [])
