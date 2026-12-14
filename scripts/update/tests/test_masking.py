import unittest

from update.masking import mask_text, unmask_summary


class MaskingTests(unittest.TestCase):
    def test_names_and_parties_are_replaced(self):
        text = ("Jane Doe (D) said the Democratic Party platform guides her. Doe, Jane signed it; "
                "JANE DOE and Ms. Doe agree. John Roe, a Republican (GOP), disagreed with DEM policy.")
        out = mask_text(text, "Jane Doe", ["John Roe"], ["DEM", "REP"])
        for word in ["Jane", "Doe", "JANE", "DOE", "John", "Roe", "Democratic", "Republican", "GOP", "DEM", "(D)"]:
            self.assertNotIn(word, out, out)
        self.assertIn("Candidate X", out)
        self.assertIn("Other candidate 1", out)
        self.assertIn("[party]", out)

    def test_common_words_survive(self):
        out = mask_text("Will Smith will review bail and the rose garden.", "Will Rose", [], [])
        self.assertIn("will review bail", out)
        self.assertIn("rose garden", out)
        self.assertNotIn("Will Smith", out.replace("Candidate X Smith", ""))

    def test_middle_names_and_suffixes(self):
        out = mask_text("Maria Elena Garcia-Lopez Jr. spoke; Garcia-Lopez said more.", "Maria Elena Garcia-Lopez Jr.", [], [])
        self.assertNotIn("Garcia", out)
        self.assertNotIn("Maria", out)

    def test_unmask_summary(self):
        self.assertEqual(unmask_summary("Candidate X supports diversion. Candidate X's record differs from Other candidate 2."),
                         "The candidate supports diversion. The candidate's record differs from another candidate.")
        self.assertEqual(unmask_summary("Records of Candidate X show this."), "Records of the candidate show this.")


if __name__ == "__main__":
    unittest.main()
