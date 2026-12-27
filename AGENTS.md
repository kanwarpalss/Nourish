# Nourish — notes for agents

> **Current state lives in [SPEC.md](SPEC.md), not here.** Start with **§6.1 Session
> state**, then §7 Known Issues. This file is conventions only — it deliberately does
> not keep its own running log, because two progress logs always disagree within a week.
> `.claude/CLAUDE.md` holds the enforceable project rules; read it before editing.

## What this is

A private, local-first nutrition app for one household. Next.js 16 + React 19 through
vinext/Vite, TypeScript, Tailwind. No cloud backend. Runs on KP's Mac Mini and is reached
over Tailscale. KP is not an engineer — explain in plain English and verify things
yourself rather than asking him to check.

## The one thing that will catch you out

**Nourish is served over plain HTTP on a private Tailscale IP, so the browser treats it as
an INSECURE context.** `localhost` is the single origin browsers exempt from that rule —
which means the dev server and the whole test suite run in a *more* permissive environment
than every real device.

A whole family of Web APIs silently does not exist on the real thing:
`crypto.randomUUID`, `crypto.subtle`, `navigator.clipboard`, `navigator.share`,
`navigator.mediaDevices`, `navigator.geolocation`, `navigator.storage`, the file-picker
APIs. On 2026-08-30 one call to `randomUUID` during render blanked the entire app on every
phone for weeks, while working perfectly in every test.

- Ids come from `app/ids.ts`. Never call `randomUUID`.
- `tests/insecure-context.test.ts` scans client source and will fail the build if any of
  these appear. Do not weaken it; add to its list if you find another.
- **Verifying on `localhost` proves almost nothing about this app.** To test as a real
  device does, bind the front door to `0.0.0.0` and open it at the machine's Tailscale IP,
  then confirm `isSecureContext === false` in the console before trusting the result.

## Testing

```bash
npm test    # build + 196 checks
npm run lint
```

`npm test` chains with `&&`, so a failure in the first file aborts the rest — read the
final pass/fail counts, never assume silence means green.

House rules that are actually enforced in review:

- **A test that passes against the old code is worse than no test.** Reintroduce the bug,
  watch the test fail, restore, watch it pass. Both `tests/insecure-context.test.ts` and
  the food-photo sweep test in `tests/log-photos.test.mjs` were built this way.
- Any change to matching, classification, or macro data ships with a test that fails
  against the previous behaviour.
- Reading code is not verifying behaviour. Drive the real app.

## Deploying

The Mac Mini runs the `launchd` service `com.kanwar.nourish` on **port 3902** — this
project is the exception to the usual pm2 rule. `npm run release` is the only sanctioned
deploy: it builds, snapshots, swaps, restarts, verifies the live page and every asset, and
rolls back automatically. `git push` alone is not a deploy.

Only the Mac Mini should run the service. KP's laptop is for editing; if you find a
`com.kanwar.nourish` LaunchAgent installed there, it is drift — it caused a duplicate
instance on 2026-08-29.

## Non-negotiables

Full list in `.claude/CLAUDE.md`. The ones most easily broken by accident:

- Port 3902 only, no fallback. 3903 is internal and never exposed.
- Never show a guessed macro as if it were known; every displayed value carries its
  provenance tier. A missing number beats a wrong one.
- Never claim something saved to the Mac Mini unless the write actually succeeded — and
  don't imply it visually either (an image preview left on screen after a failed upload is
  the same lie).
- The diary keeps every day; only today's slice is rewritten. `withDayLogs()` is the only
  sanctioned way to write a day.
- Restore merges and never deletes; sync must carry deletions. They are different
  functions on purpose.
- Nothing reads, writes or syncs a diary until that profile's own load has finished.
- Anything the desktop sidebar hosts must also be reachable on mobile, where it is hidden.

<!-- BEGIN:hq-continuity — generated block, do not hand-edit.
     Source: AI HQ/System/project-claude-template.md
     Propagate: python3 ~/"AI HQ/System/bin/sync-project-rules" -->

## Continuity — if your session dies mid-task

KP runs several agents (Claude, Codex, ChatGPT, Grok) and **credits expire
mid-task**. This section is here because you may be an agent that never reads
KP's global rulebook — do not assume someone else is handling continuity.

**Before you start**, check whether a previous session was cut off:

```bash
python3 ~/"AI HQ/System/bin/resume"          # add --json if you parse it
```

Exit 3 means nothing to resume. Otherwise it prints what the last agent was
doing, what it had landed, what failed, and what not to redo. **Report that to
KP.** A request to continue or hand off authorizes continuing after reconciling
with git. Otherwise surface the context without taking over an unrelated task.

**While you work**, leave a trail so the next agent can pick up from any
instant. Claude Code and Codex have shared lifecycle hooks, but **check that
your journal is advancing**. Hooks must be loaded/trusted; if they are absent,
write manually using a unique session id (agent + machine + chat/date):

```bash
FR=~/"AI HQ/System/flight-recorder.py"
python3 "$FR" --session "<your-session-id>" --cwd "$PWD" --prompt "<what KP asked>"
python3 "$FR" --session "<your-session-id>" --note "Edit ok path/to/file.ts"
python3 "$FR" --session "<your-session-id>" --note "Bash FAIL npm run build"
python3 "$FR" --session "<your-session-id>" --goal "<goal>" --done "<landed>" --next "<next step>" --tests "<command/outcome or not run>" --blockers "<none or blocker>" --avoid "<do not redo>"
python3 "$FR" --session "<your-session-id>" --close   # only on a clean finish
```

Checkpoint at the first plan, each meaningful milestone, before a risky or
long-running step, at most ~40 actions, and immediately on a limit warning.
Combine it with your next work call; do not send a message just for the note.
**Never close unfinished work.** App exit is not task completion. On entry,
`resume --list`, `--session <id>`, and `--exclude-session <id>` distinguish
parallel chats. Keep separate worktrees separate; never overwrite a peer's WIP.

**Durability:** open journals survive until explicitly completed; closed
journals may age out after 14 days. Journals are for handoff only.
Anything worth keeping goes in `SPEC.md` §9 at session end — git and SPEC.md
are the permanent record, the journal is not.

<!-- END:hq-continuity -->

<!-- BEGIN:hq-screens — generated block, do not hand-edit.
     Source: AI HQ/Screens.md
     Propagate: python3 ~/"AI HQ/System/bin/sync-project-rules" -->

## Screens — read before touching anything KP looks at

Page, app window, dashboard, chart or report: these eleven rules apply. Each one
is a correction KP had to repeat in 2026. This project's own rules win if they differ.

1. **Leave me in control.** Filter, sort and search sit together on every list. Date choices include 1D and a custom range. What KP can see, he can add, edit and delete.
2. **Answer my question first, fold the rest.** The first view says in plain words what I came to find out and what I can do next. The key number comes first and on the left, its change on the right, big movers visible without a click. A new view is linked from where I'd look for it.
3. **Never bland.** A real theme, tinted cards, colour that means something, a little play.
4. **Say each thing once.** No total, label or heading repeated on the same screen.
5. **Same kind of thing, same look.** One style per control across the whole app. Reuse the existing one before making another.
6. **Hover for the value, click for the story.** Every chart point, bar and row.
7. **Numbers and labels tell the truth.** Rupees in L and Cr with Indian commas, dollars in K, no needless decimals. Label, unit and period match the data beneath them.
8. **The phone is a real screen.** At 390 px wide nothing is cut off, nothing scrolls sideways, and buttons are easy to tap.
9. **Readable at a glance.** Nothing important in grey or in tiny type.
10. **Errors are one plain line with a button that fixes it,** and they clear once it is fixed.
11. **Remember where I was.** Tab, filters, dates and scroll survive a reload and the back button.

**Big change? Rough picture first. Small tweak? Just do it.**

- **Big** means a new screen, tab or section, a redesign, or moving or replacing the main parts
  of a page. Before writing any screen code, show KP one low-fidelity picture: plain boxes, the
  real headings, his real numbers where you have them, phone and laptop side by side. Say in one
  line what question the page answers, then ask one thing: build this? His yes covers the whole build.
- **Small** means everything else: wording, colour, size, spacing, a filter or sort, one control or
  column, a bug fix, or anything he described exactly. Never stop for a picture. **If unsure, it's small.**
- He already approved a picture or plan for it, or nobody is there to answer (a scheduled run)?
  Don't ask. In a scheduled run, leave the big change unbuilt and save the picture for him.

**Before you call a screen done:** run `python3 ~/"AI HQ/System/bin/screen-check" <url>`,
fix what it finds, then open the phone and laptop pictures it saves and judge them as KP
seeing the page cold. The script sees only rules 7, 8 and 9; most corrections are about the
others. Record what you saw: `screen-check --judge <url> --question "<what he opens it to
find out?>" --answer "<what the first view tells him>" --next "<what he can do from here>"`.
If the first view doesn't answer the question, fix the screen.

<!-- END:hq-screens -->
