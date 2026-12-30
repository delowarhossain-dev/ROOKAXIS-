import unittest
from chessmind.evaluation import allowed_failures


class EvaluationGateTests(unittest.TestCase):
    def test_small_benchmarks_cannot_round_down_the_required_pass_count(self):
        self.assertEqual(allowed_failures(20), 0)
        self.assertEqual(allowed_failures(49), 0)
        self.assertEqual(allowed_failures(50), 1)
        self.assertEqual(allowed_failures(100), 2)

    def test_empty_benchmark_is_not_a_pass(self):
        with self.assertRaises(ValueError):
            allowed_failures(0)


if __name__ == '__main__':
    unittest.main()
