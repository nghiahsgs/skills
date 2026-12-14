"""python3 -I scripts/test/test_still_check.py"""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from still_check import still_runs, card_ranges  # noqa: E402


class StillRuns(unittest.TestCase):
    def test_s41_three_second_still_fails_naming_its_time(self):
        fps = 10
        diffs = [500] * 20 + [0] * 30 + [500] * 20  # 3 s still from 2.0 s
        runs = still_runs(diffs, fps, 6, 2.0)
        self.assertEqual(len(runs), 1)
        self.assertAlmostEqual(runs[0][0], 2.0, places=1)
        self.assertGreater(runs[0][1] - runs[0][0], 2.0)

    def test_s42_moving_video_passes(self):
        self.assertEqual(still_runs([300] * 100, 10, 6, 2.0), [])

    def test_short_still_passes(self):
        self.assertEqual(still_runs([500] * 10 + [0] * 15 + [500] * 10, 10, 6, 2.0), [])

    def test_still_at_the_end_is_found(self):
        self.assertEqual(len(still_runs([500] * 10 + [0] * 40, 10, 6, 2.0)), 1)

    def test_cards_are_skipped(self):
        diffs = [0] * 40 + [500] * 30  # a 4 s card then motion
        self.assertEqual(still_runs(diffs, 10, 6, 2.0, skip=[(0, 4.0)]), [])
        self.assertEqual(len(still_runs(diffs, 10, 6, 2.0)), 1)

    def test_card_ranges_from_script(self):
        s = {"fps": 30, "cards": {"intro": 120, "story": 180, "list": 90, "sceneIntro": 60, "outro": 150}, "showBefore": False,
              "scenes": [{"segs": [[0, 10, 1]]}]}
        self.assertEqual(card_ranges(s, 10), [(0, 13.0), (13.0, 15.0), (25.0, 30.0)])


if __name__ == "__main__":
    unittest.main()
