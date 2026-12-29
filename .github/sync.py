"""Verify the signed TextMind distribution before importing a client-only snapshot."""
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import urllib.request

BASE = "https://ly-open-assets.oss-cn-shenzhen.aliyuncs.com/mcp-gateway/releases/dsh/"
SIGNER = "textmind ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIJRsqIhiPnLIsrVRjlDz5GBm+gxVqcBbWl6izc02LOnm"
LEGACY = {
    ".gitignore", "Makefile", "README.md", "dsh/build.py", "dsh/skills.lock.json", "dsh/visuals.md",
    "dsh/plugin/README.md", "dsh/plugin/cordis.patch.yml", "dsh/plugin/index.js",
    "dsh/plugin/locale/en.json", "dsh/plugin/locale/zh.json", "dsh/plugin/package.json",
    "public/logo.png", "tests/check_bundle.py", "tests/plugin.test.mjs",
}

ALLOWED = LEGACY | {
    "dsh/transform.py", "dsh/plugin/charts/evidence.js", "dsh/plugin/charts/kline.js",
    "tests/kline.test.mjs", "tests/runtime.py",
}


def download(path: str) -> bytes:
    with urllib.request.urlopen(BASE + path, timeout=35) as response:
        if response.url != BASE + path:
            raise ValueError("Unexpected release origin")
        result = response.read(2_000_001)
        if len(result) > 2_000_000:
            raise ValueError("Unexpected release size")
        return result


def validate(raw: bytes) -> tuple[str, dict[str, bytes]]:
    envelope = json.loads(raw)
    payload = base64.b64decode(envelope["payload"], validate=True)
    with tempfile.TemporaryDirectory() as tmp:
        signers = Path(tmp) / "allowed"
        sig = Path(tmp) / "signature"
        signers.write_text(SIGNER + "\n")
        sig.write_text(envelope["signature"])
        subprocess.run(["ssh-keygen", "-Y", "verify", "-f", str(signers), "-I", "textmind",
                        "-n", "textmind-dsh-v1", "-s", str(sig)], input=payload, check=True)
    document = json.loads(payload)
    version = document["version"]
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
        raise ValueError("Invalid version")
    expected = LEGACY if number(version) <= (0, 27, 14) else ALLOWED
    if set(document["files"]) != expected:
        raise ValueError("Unexpected source files")
    files = {k: base64.b64decode(v, validate=True) for k, v in document["files"].items()}
    if json.loads(files["dsh/plugin/package.json"])["version"] != version:
        raise ValueError("Version mismatch")
    return version, files


def number(tag: str) -> tuple[int, ...]:
    return tuple(map(int, tag.split(".")))


def main() -> None:
    raw = download("source.json")
    digest = hashlib.sha256(raw).hexdigest()
    if os.environ.get("VERIFIED_HASH", digest) != digest:
        raise ValueError("Release changed after testing")
    version, files = validate(raw)
    current = json.loads(Path("dsh/plugin/package.json").read_bytes())["version"]
    latest = json.loads(download("index.json"))["plugins"][0]["versions"][0]["version"]
    if version != latest or number(version) < number(current):
        raise ValueError("Index mismatch or version rollback")
    for name, data in files.items():
        path = Path(name)
        if path.resolve() != Path.cwd() / name:
            raise ValueError("Unexpected symlink")
        if current == version and (not path.is_file() or path.read_bytes() != data):
            raise ValueError("A released version cannot change")
    if current != version:
        for name, data in files.items():
            Path(name).parent.mkdir(parents=True, exist_ok=True)
            Path(name).write_bytes(data)
    with open(os.environ["GITHUB_OUTPUT"], "a") as output:
        print("version=" + version, "digest=" + digest, "changed=" + str(current != version).lower(), sep="\n", file=output)


if __name__ == "__main__":
    main()
