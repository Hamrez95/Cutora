"""Score local ASR JSON without sending audio or text anywhere.

Input: arrays of {id, text, words?: [{text, start, end?}]} (seconds).
Reference word times must be independently annotated for acceptance. The tool
reports start error only for exact, sequence-aligned single-token matches.
"""
import argparse
import difflib
import json
import re
import unicodedata

TRANSLATE = str.maketrans('يك٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', 'یک01234567890123456789')


def tokens(text):
    text = unicodedata.normalize('NFKC', text).translate(TRANSLATE).casefold()
    text = ''.join(' ' if unicodedata.category(c).startswith('P') else c for c in text)
    return text.split()


def distance(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        next_row = [i]
        for j, y in enumerate(b, 1):
            next_row.append(min(next_row[-1] + 1, row[j] + 1, row[j-1] + (x != y)))
        row = next_row
    return row[-1]


def timed(words):
    return [(t, float(w['start'])) for w in words
            if isinstance(w.get('start'), (int, float)) and len(tokens(w['text'])) == 1
            for t in tokens(w['text'])]


def score(ref, hyp, terms):
    a, b = tokens(ref['text']), tokens(hyp['text'])
    ca, cb = ''.join(a), ''.join(b)
    literal_a, literal_b = ref['text'].split(), hyp['text'].split()
    literal_ca, literal_cb = ''.join(literal_a), ''.join(literal_b)
    literal_w = distance(literal_a, literal_b)
    literal_c = distance(literal_ca, literal_cb)
    errors, char_errors = distance(a, b), distance(ca, cb)
    ra, hb = timed(ref.get('words', [])), timed(hyp.get('words', []))
    pairs = difflib.SequenceMatcher(None, [x[0] for x in ra], [x[0] for x in hb],
                                     autojunk=False).get_matching_blocks()
    drift = [abs(ra[i+k][1] - hb[j+k][1]) for i,j,n in pairs for k in range(n)]
    # Literal case-sensitive terms are deliberately not digit-normalized.
    exact = {term: {'reference':len(re.findall(r'(?<!\w)'+re.escape(term)+r'(?!\w)',ref['text'])),
                    'hypothesis':len(re.findall(r'(?<!\w)'+re.escape(term)+r'(?!\w)',hyp['text']))}
             for term in terms}
    return dict(literalWordErrors=literal_w, literalReferenceWords=len(literal_a),
                literalWer=literal_w/len(literal_a) if literal_a else None,
                literalCharErrors=literal_c, literalReferenceChars=len(literal_ca),
                literalCer=literal_c/len(literal_ca) if literal_ca else None,
                wordErrors=errors, referenceWords=len(a), wer=errors/len(a) if a else None,
                charErrors=char_errors, referenceChars=len(ca), cer=char_errors/len(ca) if ca else None,
                matchedTimedWords=len(drift), meanStartErrorMs=1000*sum(drift)/len(drift) if drift else None,
                referenceTimedWords=len(ra), literalTerms=exact,
                silenceInsertions=len(b) if not a else 0)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('reference')
    parser.add_argument('hypothesis')
    parser.add_argument('--term', action='append', default=[])
    args = parser.parse_args()
    def load(path):
        with open(path, encoding='utf8') as f: rows = json.load(f)
        result = {r['id']: r for r in rows}
        if len(result) != len(rows): raise ValueError('Duplicate IDs')
        return result
    ref, hyp = load(args.reference), load(args.hypothesis)
    if ref.keys() != hyp.keys(): raise ValueError('Reference/hypothesis IDs differ')
    rows = {key:score(value,hyp[key],args.term) for key,value in ref.items()}
    w = sum(x['referenceWords'] for x in rows.values())
    c = sum(x['referenceChars'] for x in rows.values())
    lw=sum(x['literalReferenceWords'] for x in rows.values())
    lc=sum(x['literalReferenceChars'] for x in rows.values())
    total = dict(literalWer=sum(x['literalWordErrors'] for x in rows.values())/lw if lw else None,
                 literalCer=sum(x['literalCharErrors'] for x in rows.values())/lc if lc else None,
                 referenceWords=w, wer=sum(x['wordErrors'] for x in rows.values())/w if w else None,
                 referenceChars=c, cer=sum(x['charErrors'] for x in rows.values())/c if c else None,
                 silenceInsertions=sum(x['silenceInsertions'] for x in rows.values()))
    print(json.dumps(dict(total=total, clips=rows), ensure_ascii=False, indent=2))

if __name__ == '__main__': main()
