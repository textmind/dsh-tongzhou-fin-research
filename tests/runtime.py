"""Boot the built tarball in an empty local DSH Web profile. No model or login needed."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
PROBE = """
import { writeFileSync } from 'node:fs'
export const inject = ['agents','agentPresets','tools','skills','mcpManager','connectorAccounts']
export function apply(ctx) {
  setTimeout(async () => {
    const {agent} = await ctx.agents.create({
      sessionId:crypto.randomUUID(),
      meta: {cwd:process.cwd(), agentPreset:'standard'},
      setup:async scope => { await ctx.agentPresets.mount(scope,'standard') }
    })
    const skills = (await ctx.skills.list()).filter(x => x.provider === 'tongzhou')
    const names = ctx.tools.getAll(agent).map(t => t.name)
    const server = ctx.mcpManager.list().find(x => x.name === 'tongzhou-fin-research')
    const ac = new AbortController()
    for await (const view of ctx.connectorAccounts.watch(ac.signal)) {
      const account = view.accounts.some(x => x.key === 'mcp:tongzhou-fin-research')
      writeFileSync('check.part',JSON.stringify([skills.length, names.includes('tongzhou_draw_kline'),
        names.includes('present'), server?.configured, account]))
      process.getBuiltinModule('node:fs').renameSync('check.part','check.json')
      ac.abort()
      break
    }
  },1500)
}
"""


def check(cli: str, work: Path) -> None:
    env = {**os.environ, "HOME": str(work), "DSH_HOME": str(work / ".dsh"),
           "XDG_CONFIG_HOME": str(work / "config"), "XDG_CACHE_HOME": str(work / "cache")}
    subprocess.run([cli, "web", "--dump-config"], env=env, cwd=work, check=True, stdout=subprocess.DEVNULL)
    profile = work / ".dsh/profiles/web"
    manifest = profile / "package.json"
    settings = json.loads(manifest.read_text())
    pkg = json.loads((ROOT / "dsh/plugin/package.json").read_text())
    name, version = pkg["name"], pkg["version"]
    modules = profile / "node_modules"
    probe = modules / "tongzhou-smoke"
    probe.mkdir(parents=True)
    (probe / "package.json").write_text(json.dumps({"name": probe.name, "type": "module",
        "version": "1.0.0", "main": "./index.js", "engines": pkg["engines"]}))
    (probe / "index.js").write_text(PROBE)
    archive = ROOT / "public/dsh" / version / "npm" / f"{name}-{version}.tgz"
    with tarfile.open(archive) as tgz:
        if not all(m.isfile() and m.name.startswith("package/") for m in tgz):
            raise ValueError("Invalid archive")
        tgz.extractall(modules, filter="data")
    (modules / "package").rename(modules / name)
    settings["dependencies"][name] = version
    settings["dsh"]["profile"]["bundles"].append(name)
    manifest.write_text(json.dumps(settings))
    patch = work / "probe.yml"
    patch.write_text("- insert:\n    - id: tongzhou-smoke\n      name: tongzhou-smoke\n")
    result = work / "check.json"
    with (work / "boot.log").open("w") as log:
        process = subprocess.Popen([cli, "web", "--patch", str(patch), "--no-open", "--port", "0"],
                                   env=env, cwd=work, stdout=log, stderr=subprocess.STDOUT)
        try:
            for _ in range(200):
                if result.exists() or process.poll() is not None:
                    break
                time.sleep(0.1)
            if not result.exists():
                raise RuntimeError(f"DSH smoke probe failed (exit={process.poll()})")
            observed = json.loads(result.read_text())
            if observed != [27, True, True, True, True]:
                raise RuntimeError(f"DSH runtime mismatch: {observed}")
            print("Verified 27 skills, K-line tool, present, MCP registration and OAuth account")
        finally:
            process.terminate()
            try:
                process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("cli", type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as directory:
        check(str(args.cli.absolute()), Path(directory))
