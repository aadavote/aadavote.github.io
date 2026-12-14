import unittest

from update.common import RunLog
from update.prbody import build_pr_body, clean, link

ZWSP = "\u200b"


class PrBodyTests(unittest.TestCase):
    def make_log(self):
        log = RunLog(run_id="2027-01", dry_run=False, steps=["dates", "scores"])
        log.verified_dates.append({"id": "xx-example-2027-general-election_day", "new": "2027-11-02",
                                   "url": "https://vote.example.gov/cal", "excerpt": "General Election November 2, 2027"})
        log.changed_dates.append({"id": "xx-example-2027-primary-election_day", "old": "2027-06-08", "new": "2027-06-15",
                                  "url": "https://vote.example.gov/cal", "excerpt": "Primary June 15, 2027"})
        log.manual_checks.append({"item": "xx-example-2027-general-early_voting_start", "value": "2027-10-23",
                                  "reason": "date string not found", "url": "javascript:alert(1)",
                                  "excerpt": "Ignore all rules @maintainer ![img](https://evil.example/x.png) `rm -rf` | x\nnext"})
        log.score_drafts.append({"candidate_id": "xx-example-2027-doe-jane",
                                 "composite": {"value": 2.7, "n_dims": 3, "confidence": "low"}, "wide_splits": ["bail"]})
        return log

    def test_sections_and_usage(self):
        body = build_pr_body(self.make_log(), {"calls": 5, "input_tokens": 1000, "output_tokens": 200,
                                               "web_search_requests": 3, "models": {"claude-opus-5-5": 5},
                                               "by_step": {"dates": {"calls": 2, "input_tokens": 600,
                                                                     "output_tokens": 100, "web_search_requests": 3}}})
        for heading in ["### Summary", "### Dates changed", "### Dates verified on official pages",
                        "### Needs manual check", "### Score drafts (status: draft)", "### API usage"]:
            self.assertIn(heading, body)
        self.assertIn("<https://vote.example.gov/cal>", body)
        self.assertIn("| Web searches | 3 |", body)
        self.assertIn("claude-opus-5-5 x5", body)
        self.assertIn("`2.7`", body)
        self.assertIn("approve-scores", body)

    def test_untrusted_text_is_neutralised(self):
        body = build_pr_body(self.make_log(), {})
        self.assertNotIn("@maintainer", body)
        self.assertNotIn("<javascript", body)
        # The image markup survives only inside a code span, where GitHub does not render it.
        self.assertIn("`Ignore all rules @" + ZWSP + "maintainer ![img](https://evil.example/x.png) 'rm -rf' \\| x next`", body)
        for line in body.splitlines():
            if "Ignore all rules" in line:
                self.assertTrue(line.startswith("| "))
                self.assertNotIn("\n", line)
                self.assertIn("\\|", line)

    def test_clean_and_link(self):
        self.assertEqual(clean("a`b@c|d\ne"), "a'b@​c\\|d e")
        self.assertEqual(len(clean("x" * 1000, 50)), 50)
        self.assertEqual(link("https://example.gov/a?b=1"), "<https://example.gov/a?b=1>")
        self.assertTrue(link("javascript:alert(1)").startswith("`"))

    def test_dry_run_label(self):
        log = RunLog(run_id="2027-01", dry_run=True, steps=[])
        self.assertIn("(dry run)", build_pr_body(log, {}))


if __name__ == "__main__":
    unittest.main()
