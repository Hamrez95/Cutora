# Local Graphify — development context without a cloud provider

Cutora already contains a pinned local Graphify bootstrap: [scripts/dev/graphify_local.py](../../scripts/dev/graphify_local.py), using official [Graphify](https://github.com/Graphify-Labs/graphify) Python package `graphifyy==0.9.131`. This is a development tool, not an app runtime dependency. It creates a project-local virtual environment on first use and builds a deterministic AST graph. No global agent hooks, cloud, semantic/document extraction or model requests are needed. Do not install a second global version or add automatic full repository scans.

## First use (Windows or Linux)
From the repository root, using the existing Python development installation:

```powershell
python scripts/dev/graphify_local.py
python scripts/dev/graphify_local.py explain make_plan
python scripts/dev/graphify_local.py path make_plan select_plan
```

The wrapper installs its pinned dependency if missing. The first dependency installation requires network access to the package registry; extraction and explain/path then run locally. It limits extraction to Git-tracked TS/TSX, JS/JSX, MJS/CJS and Python in src, scripts and tests, rejects symlinks/out-of-root files, and does not index private media, historical docs, OpenSpec archives or local machine state. The graph and venv (`graphify-out/`, `.tools/graphify/`) are ignored by Git and must not be committed.

## Workflow with OpenSpec
1. Read context/status and only the relevant active change, requirements and task.
2. For a known symbol or single file use git grep and targeted source inspection. For a cross-module dependency question use Graphify explain/path first; then confirm conclusions in source.
3. Reuse an up-to-date local graph; regenerate when relevant tracked code changes. Do not dump graph.json or repeatedly index on every task; never treat AST edges as proof of dynamic runtime behavior. If Graphify is unavailable, use targeted local search and continue.
4. Choose the lightest suitable model for up to three tasks; use small fixtures and focused tests, escalate only with evidence. Track app editing-model attempts separately from development allowance. Do not infer token, money or percentage savings from graph size.

## Verification — 2026-12-28
- Main baseline PR #67, `1d6ef02`, Linux, Python 3.12, pinned package 0.9.131.
- PASS fresh isolated install, AST extraction of 148 tracked files, 1,307 nodes and 3,606 edges.
- PASS explain make_plan: identified worker.py line 165, prepare callers and select_plan dependency; PASS path make_plan select_plan: one extracted calls edge. Repeated extraction produced same graph counts with partial AST cache reuse (36/148). Twelve files yielded no symbols; graph is not exhaustive.
- No application/model request or private media used. Actual development-token reduction not measured; native Windows install/query needs Astra verification.
