# Project Board design and roadmap

## Design

Orca Items remain the source of truth. The board is a project monitor: scan, filter, then return to the conversation with the relevant context. The compact right sidebar is for quick checks; the main editor is for scanning whole projects. The release reads from a selected local Bot without requiring a particular Bot name or workspace path.

## What to borrow from Multica

| Workflow | Multica | Project Board direction |
| --- | --- | --- |
| Scan a project | Project overview, filtered issues, activity, and completion breakdown | Show active, needs-attention, and completed counts; add project recents and meaningful progress when all items have loaded |
| See who is actually working | Issue assignee and real Agent run are separate | Keep item state and observed worker state separate; never treat “In progress” as proof a worker is running |
| Return to context | The issue owns the discussion and execution log | Use Orca's existing Bot chat when a supported exact-session navigation API is available; keep a separate detail action |
| Review a result | Review has its own lifecycle; run completed is not issue done | Show the original outcome, open native deliverables, and keep review in the original Item or Bot chat |

Sources: [Multica Projects](https://multica.ai/docs/projects), [Issues](https://multica.ai/docs/issues), [Runs](https://multica.ai/docs/tasks). Comparison is based on public documentation and the current Orca plugin, not a timed comparison of the two products.

## Priorities

1. **Exact Chat navigation.** When Orca offers an appropriate public method, resolve the Item's original Bot and chat by stable identifiers. Open the existing chat without sending a prompt or launching an agent. For a missing or ambiguous target, show the Item and its session locator. Keep a distinct Details action. Test identical titles, closed tabs, unsupported versions, and return to the original board filter.
2. **More useful project summaries.** Add recent activity, due/overdue, and a completed-over-in-scope count. A canceled Item is outside scope; partial snapshots get no percent. Keep overview compact.
3. **Native left entry.** Orca 1.4.283 renders a fixed set of left app-navigation destinations; plugin panels use the right activity bar. Request a public, opt-in main-editor launcher contribution so the existing Orca rail can provide an explicit entry. The alternative today is a project workspace with a `.projectboard` tab.
4. **Faster review and handoff.** Preserve filters when returning, and link deliverables back to their native Item/Chat context before adding optional editing or richer layouts.

Host reference: [Orca plugin Host API](https://github.com/stablyai/orca/blob/v1.4.283/docs/reference/plugin-host-api.md), [native Item Chat control](https://github.com/stablyai/orca/blob/v1.4.283/src/renderer/src/components/bots/items/BotItemView.tsx), [left AppRail destinations](https://github.com/stablyai/orca/blob/v1.4.283/src/renderer/src/components/app-rail/app-rail-destinations.ts).
