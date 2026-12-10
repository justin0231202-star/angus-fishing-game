# v41 — 2026/10/23

Production progression: manual catches grant the existing XP (including equipped premium bonuses), character levels unlock skill rank 1 for free, Token upgrades skill ranks to 5. Character XP cannot be bought. Existing profiles keep their XP, tokens, collection and equipment.

| Skill | Character levels for ranks 1–5 | Effects |
| --- | --- | --- |
| 穩定收線 | 5 / 10 / 15 / 20 / 25 | +2.5 to +12.5 percentage points of tension width; shared by engine and meter |
| 爆破魚鉤 | 10 / 15 / 20 / 25 / 30 | Nearest 3–7 fish, radius .245–.345, cooldown 45 seconds |
| 連鎖雷擊 | 20 / 25 / 30 / 35 / 40 | Nearest 3–7 fish anywhere in the room, cooldown 75 seconds |
| 使役分身 | 30 / 35 / 40 / 45 / 50 | Immediate catch then one per 5 seconds, duration 20–60 seconds, cooldown 120 seconds |
| 深海大絕 | 40 / 43 / 46 / 48 / 50 | Up to 14 fish, radius .355–.575, cooldown 195–135 seconds |

Upgrade costs: 5,000 / 15,000 / 40,000 / 100,000 Token. Skills only take available shared fish in the current habitat; protected fishing leases are respected. Skill rewards do not grant XP, storm charging, manual-catch unlocks, or quest progress. Helper pulses have server timestamps, are active only in their summoning realm, and cannot run past expiration. Up to 3 due ticks can settle per pulse after a brief delay. GM can use all skills at rank 5 but still observes cooldowns.

D1 migration 0019 appends player skill JSON fields and idempotent skill events. Transactions gate purchases by current rank, XP and balance, and casts by current rank, XP, realm and server cooldown. Fish are conditionally claimed in the same transaction as rewards. Repeat IDs return their original result. Client pending requests survive refresh; effects start locally, confirmed rewards alone remove fish. No per-frame database calls.

Reward cinematics reuse existing artwork: gold rings and coins, Rick arriving and fleeing with the chest, and destination previews inside a portal. A single animation queue releases listeners/RAF on finish or skip, handles reduced motion and hidden pages, and never writes rewards or changes pause state. Chest animation holds its closed phase until the server resolves the outcome; map travel is queued after the chest. Escape and the skip button finish once. Destinations remain persistent. No prize table is exposed before opening.

Validation: unit/in-memory D1 tests cover level gates, funds, maximum ranks, duplicate IDs, cooldowns, real fish ownership, no XP/charging, helper timing and expiry, all reward render branches, finite Canvas arguments, queue skipping and cleanup. Internal browser QA verified desktop/mobile layouts, an actual upgrade, live chain capture, helper, confirmed coins, map-chest transition order and no manual-pause overlay. Temporary QA controls and fixtures are excluded from the source package.
