"""Cut a painted sheet into a transparent WebP.

The sheets arrive on a flat gray background. This is the phase-6 pipeline.
Phase 1 only reserves the tool so new art has a place to land.

Create the venv once, from the repo root:

    python3 -m venv tools/.venv
    tools/.venv/bin/pip install pillow numpy scipy
    tools/.venv/bin/python -I tools/cut_sheet.py sheet.png name assets/cars

Steps the cutter will run when a sheet is passed in:
  1. Flood from the edges through pixels within a color distance of about 26 to 34.
  2. Clear enclosed background pockets (spokes, balloon gaps, gaps between logs).
  3. Unblend the edge alpha against the fitted background color.
  4. Trim and save WebP at quality 85.
  5. Measure emitter points, a roof profile, the frame line, and window rects
     into assets/manifest.json as fractions of the picture.
"""

from __future__ import annotations

import sys


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print(__doc__)
        return 0
    print("The art cutter is reserved for new sheets. No WebP was written.", file=sys.stderr)
    print("Install Pillow, numpy, and scipy in tools/.venv, then pass a sheet.", file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
