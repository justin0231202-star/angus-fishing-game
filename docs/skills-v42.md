# v42 · 奴役 · 2026/10/23

The existing `helper` skill ID and all stored ranks are retained. The public name is now 奴役.
At fishing level 30 the first rank unlocks for free. Ranks 1–5 last 20 / 30 / 40 / 50 / 60 seconds; the cooldown remains 120 seconds. Skill upgrade prices and level gates are unchanged.

The inline target picker lists other online players and offline bots in the same realm with their equipped avatar. Selection never opens a modal or pauses the engine. The server checks target identity, realm, current online/bot state and the caster's active room presence. Self and GM targets are excluded. An exclusive target row and the existing event gate prevent duplicate claims, rewards and cooldown consumption. An invalid selection consumes no cooldown.

A valid cast immediately catches one free fish nearest the target's actual boat; subsequent pulses catch one per five seconds. Delayed requests catch up at most three ticks while the contract is still active. The caster receives the normal fish Token value. The selected player retains their own controls and normal fishing rewards. Skill catches do not grant XP, storm charge, quest progress or manual-catch encyclopedia unlocks.

Both boats display the synchronized purple chain and target countdown. The caster sees the accumulated Token, and an online target sees the caster's name, remaining duration and a start/end notification. Other same-map viewers receive the effect and capture animation through the existing room heartbeat. An active offline bot remains visible if background residents rotate. GM casters remain anonymous to other viewers.

The contract ends at expiry, when either online participant leaves the realm or loses room presence, or when a selected bot's owner comes online. A stale leave beacon cannot terminate a newer room session. Old v41 self-clones are not rendered; existing progression remains intact.

Storage: append-only migration `0020_next_banshee.sql`, indexed `skill_bindings` table and skill-event context for replay-safe target identity. No production player data reset or backfill.

Validation: storage tests cover online and bot targeting, target-specific capture position, unchanged victim balance, rank preservation, exclusive acquisition under a stale preflight, idempotent rewards, invalid targets, timers and departure. Client tests cover incoming notifications, animation deduplication and countdown rendering on the real target. Browser QA covers target cards, cast, continuing payouts and responsive/victim display.
