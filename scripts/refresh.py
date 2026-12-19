"""Build the offline reference-rate snapshot from the ECB's historical ZIP."""
from datetime import date
import csv
import io
from pathlib import Path
import sys
import urllib.request
import zipfile

SOURCE = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip'
CODES = 'EUR USD GBP JPY CHF INR AUD BRL CAD CNY CZK DKK HKD HUF IDR ILS ISK KRW MXN MYR NOK NZD PHP PLN RON SEK SGD THB TRY ZAR'.split()
TARGET = Path(__file__).resolve().parents[1] / 'data' / 'rates.csv'


def build(archive):
    with zipfile.ZipFile(archive) as data:
        content = data.read('eurofxref-hist.csv').decode('utf-8-sig')
    rows = sorted(csv.DictReader(io.StringIO(content)), key=lambda row: row['Date'])
    dates = [date.fromisoformat(row['Date']) for row in rows]
    if len(set(dates)) != len(rows) or dates[0].year != 1999 or len(rows) < 6000:
        raise ValueError('Expected unique daily observations since 1999')
    # Use only continuous coverage through the final observation for each series.
    starts = {}
    for code in CODES:
        if code == 'EUR':
            starts[code] = 0
            continue
        missing = [i for i, row in enumerate(rows) if row[code] in ('', 'N/A')]
        starts[code] = missing[-1] + 1 if missing else 0
        if starts[code] > len(rows) - 252:
            raise ValueError(f'Unexpected gap in {code}, check source before updating')
        for row in rows[starts[code]:]:
            if not 0 < float(row[code]) < 1e9:
                raise ValueError(f"Invalid {code} on {row['Date']}")
    if TARGET.exists() and TARGET.read_text().splitlines()[-1][:10] > rows[-1]['Date']:
        raise ValueError('Downloaded archive is older than the local snapshot')
    temp = TARGET.with_suffix('.tmp')
    with temp.open('w', newline='') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(['Date'] + CODES)
        for i, row in enumerate(rows):
            row['EUR'] = '1'
            writer.writerow([row['Date']] + [row[c] if i >= starts[c] else '' for c in CODES])
    temp.replace(TARGET)
    print(f'{len(rows)} observations from {dates[0]} through {dates[-1]}')
    print({c: rows[i]['Date'] for c, i in starts.items() if i})


if __name__ == '__main__':
    if len(sys.argv) > 1:
        build(Path(sys.argv[1]))
    else:
        with urllib.request.urlopen(SOURCE, timeout=60) as response:
            build(io.BytesIO(response.read()))
