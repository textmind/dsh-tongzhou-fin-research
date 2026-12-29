"""Build a dependency-free DSH bundle and a static npm registry from the published skill archive."""
import argparse
import base64
from datetime import datetime
import gzip
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import tarfile
import zipfile

from transform import adapt

ROOT = Path(__file__).resolve().parent
PUBLIC = "https://ly-open-assets.oss-cn-shenzhen.aliyuncs.com/mcp-gateway/releases/dsh"
MAIN = "skills/tongzhou-fin-research-expert/"


def project(text: str) -> str:
    start = text.index("## Codex Plugin Shape")
    end = text.index("## Mandatory Gateway Gate", start)
    text = text[:start] + """## DSH 插件

使用同舟插件注册的 tongzhou 技能和 tongzhou-fin-research 服务器。
在 DSH 中按需加载同包的 Layer 1 数据契约、Layer 2 工作流与 Layer 3 报告技能。
使用宿主实际提供的工具名和参数，保留数据来源与时间。

""" + text[end:]
    substitutions = {
        "Use this Codex plugin skill": "Use this DSH skill",
        "analyst in Codex.": "analyst in DSH.",
        "Its default Codex transport is the npm stdio OAuth proxy": "Its transport is DSH native OAuth over Streamable HTTP",
        "The client and npm OAuth proxy own": "DSH manages",
        "approve a fresh Device Flow verification entry": "reconnect in the DSH plugin account section",
        "Codex-side MCP Gateway access": "DSH MCP access",
    }
    for old, new in substitutions.items():
        text = text.replace(old, new)
    lines = []
    for line in text.splitlines():
        if line.startswith("If the registered MCP server reports authorization"):
            line = "授权缺失时请用户在 DSH 插件页点击「连接同舟」，浏览器确认后仅重试一次原始调用。严禁索取或输出密钥、令牌和授权码。"
        elif line.startswith("If the user explicitly asks how to rejoin"):
            line = "用户询问社群或反馈渠道时，引导前往同舟控制台。不要运行其他宿主的命令。"
        elif line.startswith("When a UI-capable host"):
            line = "DSH 中直接解释工具返回的证据。需要静态 HTML 时遵循 Layer 3 约束。"
        elif line.startswith(("- `references/binding.md`", "- `references/connector.md`")):
            continue
        lines.append(line)
    result = "\n".join(lines) + "\n"
    if any(term in result for term in ("Codex", "npm stdio", "npx --", "Device Flow", "ui://")):
        raise ValueError("Review changed host-specific instructions")
    return result


def build(archive: Path, output: Path, base: str) -> None:
    approved = json.loads((ROOT / "skills.lock.json").read_text())
    files = {name: (ROOT / "plugin" / name).read_bytes()
             for name in ("index.js", "charts/evidence.js", "charts/kline.js", "package.json", "cordis.patch.yml", "README.md", "locale/en.json", "locale/zh.json")}
    files["icon.png"] = (ROOT.parent / "public/logo.png").read_bytes()
    package = json.loads(files["package.json"])
    name, version = package["name"], package["version"]
    with zipfile.ZipFile(archive) as source:
        manifest = json.loads(source.read(".codex-plugin/plugin.json"))
        if manifest["version"] != version:
            raise ValueError("Wrong skills release")
        for path, expected in approved.items():
            if not path.startswith("skills/") or ".." in PurePosixPath(path).parts or "\\" in path:
                raise ValueError(path)
            data = source.read(path)
            if hashlib.sha256(data).hexdigest() != expected:
                raise ValueError(f"Source needs review: {path}")
            if path.endswith(".md"):
                text = data.decode()
                if path == MAIN + "SKILL.md":
                    text = project(text)
                data = adapt(path, text).encode()
            files[path] = data
    files["skills/layer2-research-visuals/SKILL.md"] = (ROOT / "visuals.md").read_bytes()
    if sum(p.endswith("/SKILL.md") for p in files) != 27 or MAIN + "SKILL.md" not in files:
        raise ValueError("Incomplete expert")
    buf = io.BytesIO()
    with gzip.GzipFile(fileobj=buf, mode="wb", mtime=0) as stream, tarfile.open(fileobj=stream, mode="w") as tar:
        for path, data in sorted(files.items()):
            entry = tarfile.TarInfo("package/" + path)
            entry.size = len(data)
            tar.addfile(entry, io.BytesIO(data))
    blob = buf.getvalue()
    registry = base + "/" + version + "/npm/"
    filename = f"{name}-{version}.tgz"
    dist = dict(tarball=registry + filename, shasum=hashlib.sha1(blob).hexdigest(),
                integrity="sha512-" + base64.b64encode(hashlib.sha512(blob).digest()).decode())
    released = package["tongzhouPublishedAt"]
    metadata = {"name": name, "dist-tags": {"latest": version},
                "time": {"created": released, "modified": released, version: released},
                "versions": {version: dict(package, dist=dist)}}
    published = int(datetime.fromisoformat(released.replace("Z", "+00:00")).timestamp())
    index = {"format": 1, "title": {"en": "Tongzhou Research", "zh": "同舟金融研究"},
             "metadata": {"categories": {"finance": {"title": {"zh": "金融研究", "en": "Finance"}}}},
             "plugins": [{"name": name, "repository": {"url": package["repository"]["url"]},
                          "metadata": {"category": "finance", "keywords": package["keywords"]}, "author": package["author"], "homepage": package["homepage"],
                          "title": {"zh": "同舟股市投研专家", "en": "Tongzhou Equity Research"},
                          "icon": "icon.png", "description": package["description"],
                          "versions": [{"version": version, "publishTimestamp": published,
                                        "engines": {"dsh": package["engines"]["dsh"]},
                                        "source": {"type": "npm", "registry": registry}}]}]}
    (output / version / "npm").mkdir(exist_ok=True, parents=True)
    (output / version / "npm" / filename).write_bytes(blob)
    (output / "icon.png").write_bytes(files["icon.png"])
    for path, value in [(output / version / "npm" / name, metadata), (output / "index.json", index)]:
        path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT.parent / "public/dsh")
    parser.add_argument("--base", default=PUBLIC)
    args = parser.parse_args()
    build(args.archive, args.output, args.base.rstrip("/"))
