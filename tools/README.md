# Art pipeline

New paintings arrive as flat gray sheets. Cut them here. Do not redraw art that is already in `assets/`.

```bash
python3 -m venv tools/.venv
tools/.venv/bin/pip install pillow numpy scipy
tools/.venv/bin/python -I tools/cut_sheet.py
```

`python -I` keeps the script off any globally installed packages. Measurements (emitters, roof profile, windows, paint lightness) belong in `assets/manifest.json`, as fractions of the picture.

```bash
tools/.venv/bin/python -I tools/cut_sheet.py sheet.png crane assets/cars --measure
tools/.venv/bin/python -I tools/contact_sheet.py assets/cars tools/contact.png
tools/.venv/bin/python -I tools/season_variants.py assets/trees/oak.webp
```

Crane, Dinosaur, and Rocket cars stay locked in the yard until those cuts exist. The barrier defaults to 30 (the useful range is about 26 to 34).
