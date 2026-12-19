"""Exercise the Mac launcher without launching Astral or asking for audio."""
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[2]


class VoiceLauncher(unittest.TestCase):
    def test_first_launch_without_spells(self):
        launcher = (ROOT / "Astra/Play.command").read_text()
        # Isolate the setup section so no game, build or user profile is opened.
        setup = launcher[launcher.index('library=""'):launcher.index("voice=$(")]
        with TemporaryDirectory() as home:
            output = subprocess.check_output(
                ["/bin/bash", "-eu", "-c", setup + 'printf "%s" "$library"'],
                cwd=ROOT, env={**os.environ, "HOME": home}, text=True)
            library = Path(home) / ".nightward/native-spells.json"
            self.assertEqual(Path(output), library)
            self.assertEqual(json.loads(library.read_text()), {"version": 1, "spells": []})
            self.assertEqual(library.stat().st_mode & 0o777, 0o600)

    def test_invalid_session_exits_before_authorization(self):
        app = Path(subprocess.check_output(
            ["bash", "Astra/Voice/build.sh"], cwd=ROOT, text=True).strip())
        subprocess.run(["codesign", "--verify", "--strict", app], check=True)
        subprocess.run(["plutil", "-lint", app / "Contents/Info.plist"], check=True)
        for args in ([], ["bad", "123"], ["C320E1AF-5584-44AB-81BF-D35BCA2577A9", "0"]):
            result = subprocess.run([app / "Contents/MacOS/NightwardVoice", *args], timeout=3)
            self.assertEqual(result.returncode, 1)


if __name__ == "__main__":
    unittest.main()
