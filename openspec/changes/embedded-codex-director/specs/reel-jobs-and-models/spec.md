## ADDED Requirements

### Requirement: Bounded director inference accounting
The application SHALL reserve model attempts under configured project budgets, distinguish actual provider requests/tokens from recorded attempts or unknown usage, bound context and tool loops, and preserve model/account and grant identity in caches.

#### Scenario: A director turn hits a limit
- **WHEN** a model turn reaches configured attempt budget or provider rejects usage
- **THEN** stop additional remote requests, retain committed work and expose observed usage and explicit local/manual or reauthorization options instead of silent retry or fallback.

### Requirement: Local first director revisions
The director SHALL route deterministic media, render, caption style, positioning and packaging work through safe local operations with reuse of verified source analysis and plan. After initial assistant acceptance, staged local-engine improvements SHALL preserve the supervised workflow and be measured against the same creator-quality and usage baseline before becoming default.

#### Scenario: User changes subtitle appearance and cover layout
- **WHEN** approved source selection and transcript are unchanged
- **THEN** update local recipe and preview without unnecessary new remote editing-model inference, preserving original media, cuts and audio.

#### Scenario: Promoting a local capability
- **WHEN** a stage substitutes a local planner, ASR or deterministic composer for a previously remote decision
- **THEN** compare same-input quality, creator corrections, elapsed time, actual recorded model usage and source preservation, keep fallback/rollback available and report measurements without fabricated cost savings.
