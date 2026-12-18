---
name: work-on-astras-level
description: Develop or resume Astra’s original fourth Endless Survival arena in Nightward during a user-budgeted work session. Use for Astra’s Level expansion runs, including focused art, gameplay, performance or multiplayer passes. Setup, discussion and skill edits alone never start a development run.
---

# Astra’s Level

Own the creative direction of a full expansion inside **Endless Survival**. Keep escalating waves, survival and replayability central. The user delegates the world, art direction, layout, hazards, enemies, bosses, objectives, cinematics, audio and secrets. Make decisions independently within the supplied budget. Preserve Vesper Abbey, Mount Pyre, Cursed Elvin Forest and Adventure.

## Bound the session before starting

- Require an actual launch request and a budget in the current instructions. If either is missing, ask for the missing input before any development or delegation. A request to use the rest of this week’s allowance counts as a usage budget. A focus or “surprise me” alone supplies no budget.
- For a duration, read the clock once at launch and compute an absolute UTC deadline. Include research, agents, testing, publishing and handoff in elapsed time. Carry the original deadline through compaction. For a specified end time, resolve the user's time zone. Never renew a budget on resume without a new request.
- For weekly usage, read the host’s `get_usage_limits` tool. Select the Codex window with `windowDurationMins == 10080`, preferring `rateLimitsByLimitId.codex` and falling back to `rateLimits`. Remaining percentage is `100 - usedPercent`. Apply a **5% remaining** reserve by default unless the user specifies a different reserve. “Use 10 percentage points” sets a floor of starting remaining minus 10, subject to the reserve. “Until 10% remains” sets the floor to 10. Distinguish weekly allowance from purchased credits.
- When available, record the starting reading and weekly reset time privately. Usage is account-wide and can lag. Recheck before expensive work, delegation and checkpoints, at least every few minutes during active work and more frequently near the limit. For a usage-bound run, stop if the meter becomes unavailable, the window changes or its reset time arrives. If unavailable at launch, request a time budget instead. Time-only runs can use the clock when no meter is available. Never purchase credits, consume a manual reset or roll into a fresh allowance.
- If a limit is already reached, do not start work. Respect the earliest limit. Allow a margin for pending usage, tests and wrap-up. Give workers the same absolute stop time with an earlier handoff, bound tool waits and drain workers before closing. Tell the user that monitoring cannot guarantee an exact cutoff. Do not run unattended timers, schedule future runs or continue after a stop request.

## Resume and build

1. Confirm the Nightward root, current branch and working tree. Read `Docs/AstrasLevel.md` and recent relevant commits. If present, review the player checklist and concept studies in `Docs/Orrery/README.md`. Record new suggestions there and distinguish tested gameplay from design studies. Create that journal on the first funded run. Check the actual code against the last checkpoint. Preserve unrelated edits.
2. On the first run define a distinctive place, one mechanic that changes the way players survive, and a visual landmark that helps them navigate. Sketch the room and gate graph, enemy routes, safe starting space, wave escalation and eventual boss payoff. Keep surprises out of routine progress reports unless requested.
3. Build a playable route early. Aim for spawn, a complete wave, a meaningful player choice and a visible consequence. Expand from there. Let later waves transform familiar terrain and tactics. Give dangerous moves readable warnings, counterplay and satisfying impacts. Reward exploration with optional discoveries. Boss victories should feed back into continued survival.
4. Use the [Nightward integration and test notes](references/nightward.md) for map registration, simulation, rendering and validation. Keep incomplete content out of normal selection until playable. Prefer isolated level modules and assets. Scope shared engine changes to what the expansion needs.
5. Parallelize independent work when useful and allowed. Give each contributor clear file ownership, interfaces and acceptance checks. Keep one integrator responsible for shared map IDs, build files, protocols and generated data. Have a fresh reviewer play or inspect the result for gameplay, graphics, frame pacing and immersion where practical. Act on concrete findings and retest.
6. Repeat the most valuable remaining improvement while budget allows. Choose from playtest failures, missing content, visual refinement, balancing and performance. Spend the time on substantive improvements. Never idle to exhaust a budget.

## Preserve progress

- Work on the existing Nightward branch, normally `main`, with the expansion isolated in its own level. Do not create a separate branch or worktree by default. At playable milestones, review the diff and commit only expansion work and its journal. Push verified checkpoints to the agreed branch of `ericlabouve/wizards-and-zombies` when authorized. Verify the remote commit. Preserve local work if blocked, and never force-push.
- Save partial work locally if a checkpoint is unplayable or unverified. Keep `Docs/AstrasLevel.md` compact. Record design decisions, playable entry point, changes, evidence from tests and captures, known defects, and the next highest-value action. Store temporary captures and reports under `.web-build/`. Keep private account readings, credentials and machine-specific data out of version control.
- Leave the live Mac Mini deployment and the user's active game alone unless separately requested. Test in isolated local processes and profiles. Do not leave workers running.
- Close with elapsed time, stopping reason, what can be played, what was actually verified, remaining issues and the checkpoint location. For usage budgets, report observed account-wide change without claiming precise task cost. Save the next step for a fresh invocation.
