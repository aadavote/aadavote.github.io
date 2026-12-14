import unittest

from update.textcheck import (date_appears, html_to_text, name_appears, normalize_text, page_text, quote_check,
                              strip_outer_quotes)


class DateMatchingTests(unittest.TestCase):
    def test_common_us_formats(self):
        for text in [
            "Election Day: November 2, 2027",
            "Tuesday, November 2, 2027",
            "Tue. Nov. 2, 2027",
            "Nov 2nd, 2027",
            "NOVEMBER 02, 2027",
            "2 November 2027",
            "the 2nd of November, 2027",
            "11/2/2027",
            "11/02/2027",
            "11/02/27",
            "11-02-2027",
            "11.02.2027",
            "2027-11-02",
            "2027/11/02",
            "November 2,\n2027",
        ]:
            with self.subTest(text=text):
                self.assertTrue(date_appears("2027-11-02", text))

    def test_september_abbreviations(self):
        self.assertTrue(date_appears("2027-09-14", "Sept. 14, 2027"))
        self.assertTrue(date_appears("2027-09-14", "Sep 14 2027"))

    def test_rejects_other_dates(self):
        for text in [
            "November 12, 2027",
            "November 2, 2028",
            "12/2/2027",
            "11/22/2027",
            "111/2/2027",
            "November 2",
            "October 2, 2027",
            "2027-11-021",
        ]:
            with self.subTest(text=text):
                self.assertFalse(date_appears("2027-11-02", text))

    def test_invalid_input(self):
        self.assertFalse(date_appears("", "November 2, 2027"))
        self.assertFalse(date_appears("2027-13-40", "anything"))


class QuoteCheckTests(unittest.TestCase):
    PAGE = "<p>We will “not ask” for cash   bail in misdemeanor cases — ever.</p>"

    def test_passes_with_normalised_quotes_and_whitespace(self):
        text = html_to_text(self.PAGE)
        self.assertEqual(quote_check('We will "not ask" for cash bail in misdemeanor cases - ever.', text), "passed")
        self.assertEqual(quote_check("“We will ‘not ask’”", "We will 'not ask' ok"), "passed")

    def test_fails_when_words_differ(self):
        text = html_to_text(self.PAGE)
        self.assertEqual(quote_check("We will never ask for cash bail", text), "failed")
        self.assertEqual(quote_check("we will \"not ask\"", text), "failed")  # case is kept

    def test_fails_over_25_words(self):
        page = " ".join(f"w{i}" for i in range(40))
        quote = " ".join(f"w{i}" for i in range(26))
        self.assertEqual(quote_check(quote, page), "failed")
        self.assertEqual(quote_check(" ".join(f"w{i}" for i in range(25)), page), "passed")

    def test_empty_quote_fails(self):
        self.assertEqual(quote_check("  ", "anything"), "failed")

    def test_strip_outer_quotes(self):
        self.assertEqual(strip_outer_quotes('"hello"'), "hello")
        self.assertEqual(strip_outer_quotes("'\"hi\"'"), "hi")


class ExtractionTests(unittest.TestCase):
    def test_script_and_style_are_ignored(self):
        html = "<html><head><style>p{}</style><script>var a='November 2, 2027';</script></head><body><p>Hi</p></body></html>"
        text = html_to_text(html)
        self.assertNotIn("November", text)
        self.assertIn("Hi", text)
        self.assertFalse(date_appears("2027-11-02", page_text(html.encode(), "text/html")))

    def test_entities_and_cells(self):
        text = html_to_text("<table><tr><td>General</td><td>Nov.&nbsp;2,&#32;2027</td></tr></table>")
        self.assertTrue(date_appears("2027-11-02", text))

    def test_simple_pdf_text(self):
        import zlib
        stream = zlib.compress(b"BT /F1 12 Tf 72 712 Td (Election Day November 2, 2027) Tj ET")
        nl = bytes([10])
        header = b"%PDF-1.4" + nl + b"1 0 obj << /Length " + str(len(stream)).encode() + b" /Filter /FlateDecode >>"
        pdf = header + nl + b"stream" + nl + stream + nl + b"endstream" + nl + b"endobj" + nl
        self.assertTrue(date_appears("2027-11-02", page_text(pdf, "application/pdf")))

    def test_normalize(self):
        self.assertEqual(normalize_text(" a ‘b’\n c "), "a 'b' c")


class NameTests(unittest.TestCase):
    def test_name_forms(self):
        self.assertTrue(name_appears("Jane Doe", "Candidates: JANE DOE, Democratic"))
        self.assertTrue(name_appears("John Roe", "Roe, John - Republican"))
        self.assertTrue(name_appears("Jane Doe", "Jane Q. Doe"))
        self.assertFalse(name_appears("Richard Moe", "Jane Doe and John Roe"))


if __name__ == "__main__":
    unittest.main()
