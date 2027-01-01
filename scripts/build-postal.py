"""Build local lookup shards from Japan Post's UTF-8 address and CP932 office ZIPs."""
from pathlib import Path
from collections import defaultdict
from zipfile import ZipFile
from io import TextIOWrapper
import csv, json, re, sys

def read_csv(archive, codec):
    with ZipFile(archive) as z:
        [member] = [name for name in z.namelist() if name.lower().endswith('.csv')]
        with z.open(member) as file:
            yield from csv.reader(TextIOWrapper(file, encoding=codec, newline=''))

def generate(addresses, offices):
    regions = defaultdict(set)
    codes = defaultdict(list)
    floors = []
    def add(code, pref, city, town):
        if not re.fullmatch('[0-9]{7}', code) or not pref or not city:
            raise ValueError(f'Invalid postal record: {code}')
        entry = (pref, city, town)
        if entry not in codes[code]:
            codes[code].append(entry)

    for row in read_csv(addresses, 'utf-8-sig'):
        code, pref, city, label = row[2], *row[6:9]
        # Ranges of blocks, exclusions and floors in parentheses are not address text.
        town = label.partition('（')[0]
        if label.endswith(('階）','階層不明）')):
            floors.append((code, pref, city, town))
            continue
        if (label == '以下に掲載がない場合' or label.endswith('の次に番地がくる場合')
                or (label.endswith('一円') and len(label)>2 and city.endswith(label[:-2]))):
            town = ''
        if town:
            regions[pref,city].add(town)
        add(code,pref,city,town)
    for code,pref,city,building in floors:
        # Building-level codes concatenate the town and building name.
        town = max((name for name in regions[pref,city] if building.startswith(name)), key=len, default='')
        add(code,pref,city,town)
    for row in read_csv(offices, 'cp932'):
        add(row[7], *row[3:6])
    if len(codes)<140000 or len({p for p,c in regions})!=47:
        raise ValueError('Expected national address and office data')
    shards = defaultdict(dict)
    for code, entries in sorted(codes.items()):
        shards[code[:2]][code[2:]] = entries
    if len(shards)!=100:
        raise ValueError('Missing postal prefix')
    out = Path(__file__).resolve().parents[1] / 'public' / 'postal'
    out.mkdir(exist_ok=True)
    for prefix, entries in shards.items():
        areas = {}
        rows = {suffix:[[areas.setdefault((p,c),len(areas)),town] for p,c,town in options]
                for suffix,options in entries.items()}
        data = dict(areas=list(areas),codes=rows)
        (out/f'{prefix}.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    print(len(codes),'codes,',sum(len(v)>1 for v in codes.values()),'with multiple choices')

if __name__=='__main__':
    generate(*sys.argv[1:])
