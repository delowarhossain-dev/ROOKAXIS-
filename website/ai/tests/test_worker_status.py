import json
import pathlib
import tempfile
import unittest
from chessmind.worker import public_status


class PublicResearchStatus(unittest.TestCase):
    def test_withheld_candidate_is_visible_without_private_artifacts(self):
        with tempfile.TemporaryDirectory() as folder:
            data = pathlib.Path(folder)
            (data / 'network').mkdir()
            card = {'name': 'Research', 'promoted': False, 'weights': 'private.pt', 'privatePath': '/secret', 'metrics': {'top1': .1}}
            for name in ('candidate.json', 'active.json'):
                (data / 'network' / name).write_text(json.dumps(card))
            status = public_status(data, True)
            self.assertIsNone(status['policy'])
            self.assertEqual(status['candidate']['metrics']['top1'], .1)
            self.assertNotIn('weights', status['candidate'])
            self.assertNotIn('privatePath', status['candidate'])
            self.assertEqual(status['coach']['mode'], 'verified-fallback')
            self.assertFalse(status['coach']['promoted'])

    def test_only_promoted_policy_is_active(self):
        with tempfile.TemporaryDirectory() as folder:
            data = pathlib.Path(folder)
            (data / 'network').mkdir()
            (data / 'network' / 'active.json').write_text(json.dumps({'name': 'Approved', 'promoted': True}))
            self.assertTrue(public_status(data, True)['policy']['promoted'])

    def test_pending_generation_does_not_look_like_a_completed_evaluation(self):
        with tempfile.TemporaryDirectory() as folder:
            data = pathlib.Path(folder)
            (data / 'coach').mkdir()
            (data / 'coach' / 'report.json').write_text(json.dumps({
                'stepsCompleted': 12, 'generationEvaluation': 'pending; candidate withheld'
            }))
            coach = public_status(data, True)['coach']
            self.assertEqual(coach['stepsCompleted'], 12)
            self.assertNotIn('generationEvaluation', coach)
            self.assertFalse(coach['promoted'])


if __name__ == '__main__':
    unittest.main()
