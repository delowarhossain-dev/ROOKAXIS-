import json
import os
import pathlib
import subprocess
import sys
import unittest

import chess
from pydantic import ValidationError

from chessmind.tools import execute


class TypedToolsTests(unittest.TestCase):
    def test_position_facts_and_legal_move_list_agree(self):
        result = execute({'tool': 'position.inspect', 'input': {'fen': chess.STARTING_FEN}})['result']
        self.assertEqual(result['legalCount'], 20)
        self.assertEqual(len(result['legalMoves']), 20)
        self.assertIn('e2e4', result['legalMoves'])
        self.assertFalse(result['terminal'])

    def test_replay_validates_and_returns_san_with_final_facts(self):
        result = execute({'tool': 'line.replay', 'input': {'fen': chess.STARTING_FEN, 'moves': ['e2e4', 'e7e5']}})['result']
        self.assertEqual([row['san'] for row in result['moves']], ['e4', 'e5'])
        self.assertEqual(result['position']['turn'], 'white')
        self.assertEqual(result['position']['legalCount'], 29)

    def test_illegal_and_null_moves_and_invalid_boards_are_rejected(self):
        for move in ('e2e5', '0000', 'invalid'):
            with self.assertRaises(ValueError):
                execute({'tool': 'line.replay', 'input': {'fen': chess.STARTING_FEN, 'moves': [move]}})
        with self.assertRaises(ValueError):
            execute({'tool': 'position.inspect', 'input': {'fen': '8/8/8/8/8/8/8/8 w - - 0 1'}})

    def test_unknown_tools_extra_fields_and_coerced_types_are_rejected(self):
        for raw in ({'tool': 'shell.exec', 'input': {}},
                    {'tool': 'position.inspect', 'input': {'fen': chess.STARTING_FEN, 'path': 'anything'}},
                    {'tool': 'knowledge.search', 'input': {'query': 'king', 'limit': True}},
                    {'tool': 'knowledge.search', 'input': {'query': 'king', 'limit': '3'}}):
            with self.assertRaises(ValidationError):
                execute(raw)

    def test_line_length_is_bounded_and_terminal_lines_stop(self):
        with self.assertRaises(ValidationError):
            execute({'tool': 'line.replay', 'input': {'fen': chess.STARTING_FEN, 'moves': ['e2e4'] * 25}})
        with self.assertRaisesRegex(ValueError, 'terminal'):
            execute({'tool': 'line.replay', 'input': {'fen': '7k/8/5KQ1/8/8/8/8/8 b - - 0 1', 'moves': ['h8h7']}})

    def test_knowledge_results_preserve_locale_and_source_identity(self):
        result = execute({'tool': 'knowledge.search', 'input': {'query': 'রাজার নিরাপত্তা', 'locale': 'bn', 'limit': 1}})['result']
        self.assertEqual(result['locale'], 'bn')
        self.assertEqual(result['matches'][0]['id'], 'plans')
        self.assertEqual(len(result['matches']), 1)

    def test_bengali_cli_output_is_utf8_even_with_a_legacy_console_encoding(self):
        call = json.dumps({'tool': 'knowledge.search', 'input': {'query': 'রাজার নিরাপত্তা', 'locale': 'bn', 'limit': 1}}, ensure_ascii=False)
        commands = [('chessmind.retrieval', ['রাজার নিরাপত্তা', '--locale', 'bn']),
                    ('chessmind.tools', [call])]
        for module, args in commands:
            with self.subTest(module=module):
                result = subprocess.run([sys.executable, '-m', module, *args],
                                        cwd=pathlib.Path(__file__).resolve().parents[1],
                                        env={**os.environ, 'PYTHONIOENCODING': 'ascii'},
                                        capture_output=True, timeout=15, check=True)
                payload = json.loads(result.stdout.decode('utf-8'))
                matches = payload['matches'] if module.endswith('retrieval') else payload['result']['matches']
                self.assertEqual(matches[0]['id'], 'plans')
                self.assertIn('রাজার', matches[0]['text'])


if __name__ == '__main__':
    unittest.main()
