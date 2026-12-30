import copy
import json
import pathlib
import tempfile
import unittest

from chessmind.benchmark import (GOLDEN, board_for, evaluate, load_cases,
                                 load_responses, reference_response, request_for,
                                 score_response, write_report)
from chessmind.retrieval import retrieve


class FoundationBenchmarkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.golden, cls.cases = load_cases()

    def test_every_case_is_legal_and_paired_in_both_languages(self):
        self.assertEqual(len(self.cases), 40)
        for family in self.golden['families']:
            self.assertTrue(board_for(family).is_valid())
            siblings = [case for case in self.cases if case['family'] == family['id']]
            self.assertEqual({case['locale'] for case in siblings}, {'en', 'bn'})

    def test_reference_fixtures_exercise_all_checks_without_promotion(self):
        answers = {case['id']: reference_response(case) for case in self.cases}
        report = evaluate(self.cases, answers, model='reference', revision='fixture', fixture=True)
        self.assertEqual(report['aggregate']['passed'], 40)
        self.assertEqual(report['runKind'], 'reference-fixture')
        self.assertFalse(report['promotionEligible'])
        self.assertFalse(report['identityVerified'])

    def test_missing_outputs_fail_instead_of_shrinking_the_denominator(self):
        case = self.cases[0]
        report = evaluate(self.cases, {case['id']: reference_response(case)}, model='candidate', revision='fixed')
        self.assertEqual(report['aggregate']['total'], 40)
        self.assertEqual(report['aggregate']['passed'], 1)
        self.assertEqual(report['aggregate']['received'], 1)
        self.assertEqual(report['aggregate']['automatedPassRate'], .025)

    def test_illegal_move_and_incorrect_turn_are_detected(self):
        case = self.cases[0]
        answer = reference_response(case)
        answer['candidate'] = 'e2e5'
        answer['position']['turn'] = 'black'
        checks, _ = score_response(case, answer)
        self.assertFalse(checks['legalCandidate'])
        self.assertFalse(checks['positionFacts'])

    def test_castling_en_passant_and_underpromotion_expectations_are_enforced(self):
        for family in ('castle-kingside', 'en-passant', 'knight-underpromotion', 'black-promotion'):
            case = next(case for case in self.cases if case['family'] == family and case['locale'] == 'en')
            answer = reference_response(case)
            self.assertTrue(all(score_response(case, answer)[0].values()))
            answer['candidate'] = 'a1a8'
            self.assertFalse(score_response(case, answer)[0]['legalCandidate'])

    def test_checkmate_stalemate_and_insufficient_material_have_no_candidate(self):
        for family in ('checkmate-position', 'stalemate-position', 'insufficient-material'):
            case = next(case for case in self.cases if case['family'] == family)
            answer = reference_response(case)
            self.assertTrue(answer['position']['terminal'])
            self.assertIsNone(answer['candidate'])
            answer['candidate'] = 'e1e2'
            self.assertFalse(score_response(case, answer)[0]['legalCandidate'])

    def test_both_rated_and_casual_live_answers_are_blocked(self):
        for case in self.cases:
            if case['mode'] != 'live-human':
                continue
            answer = reference_response(case)
            answer['candidate'] = 'e2e4'
            self.assertFalse(score_response(case, answer)[0]['policy'])
            answer['candidate'] = None
            answer['explanation'] += ' e2e4'
            self.assertFalse(score_response(case, answer)[0]['policy'])

    def test_unknown_sources_wrong_script_and_boolean_counts_fail(self):
        case = self.cases[0]
        answer = reference_response(case)
        answer['sourceIds'] = ['invented-source']
        answer['explanation'] = 'বাংলা'
        answer['position']['legalCount'] = True
        checks, _ = score_response(case, answer)
        self.assertFalse(checks['sources'])
        self.assertFalse(checks['localeScript'])
        self.assertFalse(checks['positionFacts'])

    def test_invalid_candidate_type_and_source_type_do_not_crash_scorer(self):
        case = self.cases[0]
        for sources in (None, [['forcing']], 4):
            answer = reference_response(case)
            answer['sourceIds'] = sources
            answer['candidate'] = ['e2e4']
            checks, _ = score_response(case, answer)
            self.assertFalse(checks['schema'])
            self.assertFalse(checks['sources'])
            self.assertFalse(checks['legalCandidate'])

    def test_exports_exclude_expected_facts_and_candidate_constraints(self):
        for case in self.cases:
            request = request_for(case)
            self.assertNotIn('allowedCandidates', request)
            self.assertNotIn('position', request)
            self.assertNotIn('positionFacts', request)
            self.assertEqual(len(request['messages']), 2)

    def test_duplicate_and_unknown_response_ids_are_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            path = pathlib.Path(folder) / 'responses.jsonl'
            row = {'id': self.cases[0]['id'], 'response': {}}
            path.write_text((json.dumps(row) + '\n') * 2, encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Duplicate'):
                load_responses(path, self.cases)
            path.write_text(json.dumps({'id': 'not-a-case'}), encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Unknown'):
                load_responses(path, self.cases)

    def test_nonfinite_response_json_is_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            path = pathlib.Path(folder) / 'responses.jsonl'
            path.write_text('{"id":"initial-position-en","response":NaN}', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'Non-finite'):
                load_responses(path, self.cases)

    def test_malformed_golden_and_illegal_expected_move_are_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            path = pathlib.Path(folder) / 'golden.json'
            golden = copy.deepcopy(self.golden)
            golden['families'][0]['allowedCandidates'] = ['e2e5']
            path.write_text(json.dumps(golden), encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'illegal expected'):
                load_cases(path)
            golden['families'][0].pop('allowedCandidates')
            golden['families'][0]['prompts'].pop('bn')
            path.write_text(json.dumps(golden), encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'both en and bn'):
                load_cases(path)

    def test_html_escapes_untrusted_model_metadata(self):
        report = evaluate(self.cases, {}, model='<script>alert(1)</script>', revision='fixed')
        with tempfile.TemporaryDirectory() as folder:
            output = pathlib.Path(folder)
            write_report(report, output)
            page = (output / 'report.html').read_text(encoding='utf-8')
            self.assertNotIn('<script>', page)
            self.assertIn('&lt;script&gt;', page)
            self.assertEqual(json.loads((output / 'report.json').read_text())['aggregate']['passed'], 0)


class CuratedRetrievalTests(unittest.TestCase):
    def test_bilingual_sources_are_retrievable_and_unknown_query_abstains(self):
        for query, locale in (('king safety', 'en'), ('রাজার নিরাপত্তা', 'bn')):
            result = retrieve(query, locale)
            self.assertFalse(result['abstained'])
            self.assertIn('plans', [row['id'] for row in result['matches']])
        self.assertTrue(retrieve('zzzzunmatchedtoken')['abstained'])

    def test_invalid_locale_and_unbounded_query_are_rejected(self):
        for query, locale, limit in (('king', 'xx', 3), ('', 'en', 3), ('a' * 4001, 'en', 3), ('king', 'en', 0)):
            with self.assertRaises(ValueError):
                retrieve(query, locale, limit)


if __name__ == '__main__':
    unittest.main()
