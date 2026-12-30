"""Offline lexical retrieval over the original, bilingual RookAxis study notes.

This deliberately has no network, model, database, or arbitrary file tool. Scores
are lexical relevance signals, never a measure of chess truth or playing strength.
"""
import argparse
import json
import sys
import math
import pathlib
import re
import unicodedata
from collections import Counter

KNOWLEDGE = pathlib.Path(__file__).with_name('knowledge.json')
VERSION = 'rookaxis-original-v2'


def tokens(text: str) -> list[str]:
    # Keep Bengali combining marks with their letters rather than splitting them
    # with ASCII-oriented tokenization. English and Bengali remain distinct terms.
    normalized = unicodedata.normalize('NFC', text).casefold()
    return re.findall(r'[a-z0-9]+|[\u0980-\u09ff]+', normalized)


def load_knowledge(path: pathlib.Path = KNOWLEDGE) -> list[dict]:
    rows = json.loads(path.read_text(encoding='utf-8'))
    seen = set()
    if not isinstance(rows, list) or not rows:
        raise ValueError('Knowledge must be a nonempty list')
    for row in rows:
        if not isinstance(row, dict) or any(not isinstance(row.get(k), str) or not row[k].strip() for k in ('id', 'title', 'en', 'bn')):
            raise ValueError('Every knowledge note needs an id, title and both languages')
        if row['id'] in seen:
            raise ValueError('Duplicate knowledge source id')
        seen.add(row['id'])
    return rows


def retrieve(query: str, locale: str = 'en', limit: int = 3) -> dict:
    if locale not in ('en', 'bn'):
        raise ValueError('Locale must be en or bn')
    if not isinstance(query, str) or not query.strip() or len(query) > 4000:
        raise ValueError('Enter a query between 1 and 4000 characters')
    if type(limit) is not int or not 1 <= limit <= 6:
        raise ValueError('Limit must be between 1 and 6')
    rows = load_knowledge()
    query_terms = set(tokens(query))
    documents = [Counter(tokens(row['title'] + ' ' + row[locale])) for row in rows]
    average_length = sum(sum(doc.values()) for doc in documents) / len(documents)
    scored = []
    for row, doc in zip(rows, documents):
        length = sum(doc.values())
        score = 0.0
        for term in query_terms:
            frequency = doc[term]
            if not frequency:
                continue
            count = sum(term in item for item in documents)
            inverse = math.log(1 + (len(documents) - count + .5) / (count + .5))
            score += inverse * frequency * 2.2 / (frequency + 1.2 * (.25 + .75 * length / average_length))
        if score > 0:
            scored.append({'id': row['id'], 'title': row['title'], 'text': row[locale], 'score': round(score, 6)})
    scored.sort(key=lambda row: (-row['score'], row['id']))
    return {'version': VERSION, 'method': 'lexical-bm25', 'locale': locale,
            'matches': scored[:limit], 'abstained': not scored,
            'limitations': 'Six original notes; lexical matching only. No engine analysis or answer generation.'}


def main():
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('query')
    parser.add_argument('--locale', choices=('en', 'bn'), default='en')
    parser.add_argument('--limit', type=int, default=3)
    args = parser.parse_args()
    try:
        print(json.dumps(retrieve(args.query, args.locale, args.limit), ensure_ascii=False, indent=2))
    except ValueError as error:
        parser.error(str(error))


if __name__ == '__main__':
    main()
