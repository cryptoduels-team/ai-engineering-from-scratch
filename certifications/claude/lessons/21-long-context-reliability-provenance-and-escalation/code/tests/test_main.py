import pathlib
import sys
import unittest


CODE_DIR = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(CODE_DIR))
import main  # noqa: E402


class ReliabilityPacketTests(unittest.TestCase):
    def setUp(self):
        self.text = main.ARTIFACT.read_text(encoding="utf-8")

    def test_shipped_packet_is_ready(self):
        self.assertEqual(main.validate_text(self.text)["status"], "ready_for_bounded_review")

    def test_coverage_count_is_required(self):
        text = self.text.replace("18 de 24", "la mayoría").replace("omitidos", "otros")
        self.assertTrue(any("coverage" in finding for finding in main.validate_text(text)["findings"]))

    def test_provenance_location_is_required(self):
        self.assertEqual(main.validate_text(self.text.replace("ubicación", "lugar"))["status"], "blocked")

    def test_conflict_owner_is_required(self):
        text = self.text.replace("propietario", "equipo").replace("siguiente acción segura", "seguimiento")
        self.assertTrue(any("escalation" in finding for finding in main.validate_text(text)["findings"]))

    def test_random_sample_is_required(self):
        self.assertEqual(main.validate_text(self.text.replace("muestra aleatoria", "casos marcados"))["status"], "blocked")

    def test_placeholder_blocks(self):
        self.assertEqual(main.validate_text(self.text + "\nTBD\n")["status"], "blocked")


if __name__ == "__main__":
    unittest.main()
