import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "practice"))

import validate  # noqa: E402

SPANISH = "## Tarea\n\nEscribe f.\n\n## Entrada y salida\n\nUna tabla.\n\n## Restricciones\n\nNinguna.\n\n## Ejemplos\n\nUna llamada.\n"
ENGLISH = "## Task\n\nWrite f.\n\n## Input and output\n\nA table.\n\n## Constraints\n\nNone.\n\n## Examples\n\nOne call.\n"


class HeadingTest(unittest.TestCase):
    def shape(self, statement):
        with tempfile.TemporaryDirectory() as folder:
            problem = Path(folder)
            (problem / "problem.md").write_text(statement)
            (problem / "hints.md").write_text("## Hint 1\n\nOne.\n\n## Hint 2\n\nTwo.\n")
            (problem / "notes.md").write_text("Notas.\n")
            (problem / "starter.py").write_text("def f():\n    raise NotImplementedError\n")
            (problem / "solution.py").write_text("def f():\n    return 0\n")
            (problem / "tests.py").write_text("from practice_check import check\n\n\n@check('examples', 'f', 'E.')\ndef check_f(sub):\n    sub.f()\n")
            return [text for text in validate.shape_problems(problem) if "problem.md needs the section" in text]

    def test_spanish_sections_pass(self):
        self.assertEqual(self.shape(SPANISH), [])

    def test_english_sections_still_pass(self):
        self.assertEqual(self.shape(ENGLISH), [])

    def test_missing_section_names_both_accepted_headings(self):
        found = self.shape(SPANISH.replace("## Restricciones\n\nNinguna.\n\n", ""))
        self.assertEqual(found, ["problem.md needs the section '## Restricciones' or '## Constraints'"])

    def test_malformed_heading_is_rejected(self):
        found = self.shape(SPANISH.replace("## Restricciones", "## Restricciones adicionales"))
        self.assertEqual(found, ["problem.md needs the section '## Restricciones' or '## Constraints'"])

    def test_heading_inside_a_code_fence_does_not_count(self):
        found = self.shape(SPANISH.replace("## Ejemplos\n", "```text\n## Ejemplos\n```\n"))
        self.assertEqual(found, ["problem.md needs the section '## Ejemplos' or '## Examples'"])

    def test_level_three_heading_does_not_count(self):
        found = self.shape(SPANISH.replace("## Tarea", "### Tarea"))
        self.assertEqual(found, ["problem.md needs the section '## Tarea' or '## Task'"])


if __name__ == "__main__":
    unittest.main()
