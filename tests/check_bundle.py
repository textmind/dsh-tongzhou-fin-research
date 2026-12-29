"""Check discovery metadata, npm integrity and the packaged skills without installing."""
import base64
import hashlib
import json
import tarfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public/dsh"
BASE = "https://ly-open-assets.oss-cn-shenzhen.aliyuncs.com/mcp-gateway/releases/dsh/"


def check() -> None:
    index = json.loads((PUBLIC / "index.json").read_text())
    assert index["format"] == 1
    plugin, = index["plugins"]
    assert (PUBLIC / plugin["icon"]).read_bytes() == (ROOT / "public/logo.png").read_bytes()
    assert plugin["metadata"]["category"] == "finance"
    assert "K线" in plugin["metadata"]["keywords"]
    version, = plugin["versions"]
    registry = BASE + version["version"] + "/npm/"
    assert version["source"] == {"type": "npm", "registry": registry}
    manifest = json.loads((PUBLIC / version["version"] / "npm" / plugin["name"]).read_text())
    tag = manifest["dist-tags"]["latest"]
    assert tag == version["version"]
    package = manifest["versions"][tag]
    assert package["engines"] == version["engines"]
    dist = package["dist"]
    path = PUBLIC / version["version"] / "npm" / f'{plugin["name"]}-{tag}.tgz'
    assert dist["tarball"] == registry + path.name
    digest = base64.b64encode(hashlib.sha512(path.read_bytes()).digest()).decode()
    assert dist["integrity"] == "sha512-" + digest
    with tarfile.open(path, "r:gz") as archive:
        names = archive.getnames()
        assert len(set(names)) == len(names)
        for item in archive:
            assert item.isfile() and item.name.startswith("package/")
            assert ".." not in PurePosixPath(item.name).parts
        for src in (ROOT / "dsh/plugin").rglob("*"):
            if src.is_file():
                ref = "package/" + src.relative_to(ROOT / "dsh/plugin").as_posix()
                assert archive.extractfile(ref).read() == src.read_bytes()
        assert {"package/charts/kline.js", "package/charts/evidence.js"} <= set(names)
        for name in names:
            if name.endswith(".md"):
                text = archive.extractfile(name).read().decode().lower()
                assert not any(x in text for x in ("workbuddy", "show_widget", "ui://", "codex")), name
        for skill in ("layer2-research-visuals", "layer2-stock-technical-brief", "tongzhou-fin-research-expert"):
            text = archive.extractfile(f"package/skills/{skill}/SKILL.md").read().decode()
            assert "tongzhou_draw_kline" in text and "present" in text
        assert sum(n.endswith("/SKILL.md") for n in names) == 27
        assert "package/skills/tongzhou-fin-research-expert/SKILL.md" in names
    print(f"Verified {plugin['name']}@{tag}, 27 skills, SHA-512 and registry metadata")


if __name__ == "__main__":
    check()
