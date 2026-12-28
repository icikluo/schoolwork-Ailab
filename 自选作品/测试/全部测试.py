"""一键执行原有 14 个标准库测试。运行目录任意；失败返回非零。"""
import os, subprocess, sys
from pathlib import Path
root = Path(__file__).resolve().parents[1]
tests = ["核对数据","核对动作","逻辑复算","检查语法","检查契约","核对养成","核对商店","校验schema","基准商店","边界测试","检查商店接入","核对会员","核对可视化","核对像素小窝"]
failed = []
for name in tests:
    args = [sys.executable, str(root / "测试" / (name + ".py"))]
    if name == "基准商店": args += ["--方案", "a"]
    print("\n=== " + name + " ===", flush=True)
    result = subprocess.run(args, cwd=root, env={**os.environ, "PYTHONUTF8":"1", "PYTHONIOENCODING":"utf-8"})
    if result.returncode: failed.append(name)
print(f"\n测试脚本：{len(tests)-len(failed)}/{len(tests)} 通过；失败：{failed or '无'}")
sys.exit(bool(failed))
