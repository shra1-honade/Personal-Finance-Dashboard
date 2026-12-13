# Context folder

The project's long-term memory. Claude reads these files at the start of every session (see `/CLAUDE.md`) and updates them as work proceeds.

| File | Holds | Changes when |
|---|---|---|
| `project.md` | Vision, scope, current status | Direction or scope shifts |
| `inspiration.md` | Claude-style finance features → our tailored version, with status | An idea is built, changed or dropped |
| `user-profile.md` | Owner's use case, preferences, goals (**no real figures**) | The owner tells us something new |
| `decisions.md` | Dated decision log | We pick between options |
| `progress.md` | Done / In progress / Next, plus open questions | Every working session |

Rules: keep it short, keep it current, and never put real financial data here (the repo is public).
