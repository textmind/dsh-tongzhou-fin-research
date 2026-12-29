"""DSH-specific projections for reviewed shared Markdown."""
import re


def adapt(path: str, text: str) -> str:
    lines: list[str] = []
    for line in text.splitlines():
        if line.startswith("- In Codex and retained") or any(
            token in line for token in ("scheduled-research.md", "render_widget.mjs", "-runtime.md")
        ):
            continue
        if path.endswith("layer1-fin-data/references/market.md") and line.startswith("- 最近 N 个交易日 ->"):
            line += " 绘图需完整均线时按 layer2-research-visuals 额外取预热样本，仅展示最后 N 根。"
        elif "ui://tongzhou-fin-research/viewpoints" in line:
            line = "- Present authorized viewpoints as text with source links and timestamps."
        elif line.startswith("| Playbook |"):
            line = "| Playbook | Use the bundled report instructions | Use only verified evidence. |"
        elif line.startswith("| Skill |"):
            line = "| Skill | DSH manages OAuth. Load the relevant L1 before L2/L3. | Respect the user's data grants. |"
        elif line.startswith("| `layer2-research-visuals` |"):
            line = "| `layer2-research-visuals` | Daily candlesticks | Current authorized series | tongzhou_draw_kline then present | launch |"
        elif line.startswith("| 智能插入投研图表 |"):
            line = line.split("launch |")[0] + "launch | Use tongzhou_draw_kline and present for daily charts. Use tables for other series. |"
        elif path.endswith("layer2-stock-technical-brief/SKILL.md") and line.startswith("8. 如需图表"):
            line = "8. 绘图必须按 layer2-research-visuals 使用 tongzhou_draw_kline，再用 present 交付 SVG。不得抄录行情数组或编写脚本。"
        elif path.endswith("layer2-stock-technical-brief/SKILL.md") and line.startswith("2. 调用一次 `get_kline_series`"):
            line = "2. 仅调用一次 `get_kline_series`。优先按用户指定根数；仅画图默认 60 根，技术分析默认 120 根。按需请求 MA5/20/60，记录截止日，已有日线时不重复查询。"
        line = line.replace("the WorkBuddy Connector", "the DSH plugin").replace("WorkBuddy", "DSH")
        line = line.replace("; `fin-data-query` in retained direct-server clients", "")
        lines.append(line)
    if path == "skills/tongzhou-fin-research-expert/SKILL.md":
        lines.append("\n用户要求画日 K、蜡烛图或均线图时，优先加载 layer2-research-visuals，使用同舟日线和 tongzhou_draw_kline，再用 present 交付。无需完整报告。")
    result = "\n".join(lines) + "\n"
    if re.search(r"WorkBuddy|Codex|show_widget|ui://|render_widget|widget-.+-runtime", result, re.I):
        raise ValueError(f"Review host-specific instructions in {path}")
    return result
