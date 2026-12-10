"""Download the CC0 surface textures the world build uses (from polyhaven.com).

    python3 blender/fetch_textures.py

Files land in blender/textures/ (git-ignored). Poly Haven assets are CC0.
"""
import json
import os
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "textures")
SETS = {            # material class -> Poly Haven asset
    "grass": "leafy_grass",
    "path": "sandy_gravel",
    "paving": "cobblestone_floor_08",
    "rock": "cliff_side",
    "bark": "bark_brown_02",
    "planks": "weathered_brown_planks",
    "veneer": "walnut_veneer",
    "roof": "clay_roof_tiles_02",
    "plaster": "white_plaster_02",
    "stone": "concrete_wall_006",
}
MAPS = {"diff": "Diffuse", "nor": "nor_gl", "rough": "Rough"}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "world-build-texture-fetch"})
    return urllib.request.urlopen(req, timeout=60).read()


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, asset in SETS.items():
        files = None
        for short, key in MAPS.items():
            path = os.path.join(OUT, f"{name}_{short}.jpg")
            if os.path.exists(path):
                continue
            files = files or json.loads(get(f"https://api.polyhaven.com/files/{asset}"))
            url = files[key]["1k"]["jpg"]["url"]
            open(path, "wb").write(get(url))
            print("fetched", os.path.basename(path), "from", asset)
    print("textures ready in", OUT)


if __name__ == "__main__":
    main()
