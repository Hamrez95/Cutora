# reel-jobs-and-models specification

## Purpose
Durable execution history and bounded explicit model use.

## Requirements

### Requirement: Durable state
Worker jobs SHALL persist batch status, retain completed work and flag uncertain interrupted work for review.

#### Scenario: Durable state
- **WHEN** a batch restarts or is paused/cancelled at a safe boundary
- **THEN** avoid repeating completed work and distinguish paused/cancelled/needs_review

### Requirement: Model consent
Local/manual processing SHALL remain possible; cloud requests require explicit scoped consent and no hidden fallback.

#### Scenario: Model consent
- **WHEN** account, network, quota or consent fails
- **THEN** provide clear state and local/manual option, not paid or hidden cloud fallback

### Requirement: Attempt ledger
The application SHALL distinguish local and ChatGPT attempts, preserve unknown legacy usage and enforce recorded caps with reservation before requests.

#### Scenario: Attempt ledger
- **WHEN** two jobs compete for a last available reservation
- **THEN** prevent exceeding configured cap; never describe attempt counts as billed calls, tokens or monetary cost

### Requirement: Safe model output
Model suggestions SHALL be validated as data against allowed source, time and render rules; model text MUST NOT execute arbitrary commands.

#### Scenario: Safe model output
- **WHEN** a model produces out-of-bounds or malformed plan
- **THEN** reject plan with recoverable error

## Baseline evidence and limitations
Sources: reel-factory.ts, chatgpt-plan.ts, shared/reel-usage.ts, scripts/reel-factory/test_chatgpt.py, reel-factory-history.test.ts. Per-video/project ledger and worker tests recorded after #26; live sign-in/eligibility and complete crash recovery remain separate; review concurrency before declaring RF05 done.
