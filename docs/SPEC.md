# Mission Control — Product Specification

**Version:** 0.1 (Draft)
**Author:** Watson + Dmitry
**Date:** 2026-03-21
**Status:** RFC

---

## 1. What is Mission Control?

Mission Control is a **local-first web dashboard** for OpenClaw that serves as the primary interface between a human and their AI agent(s). It replaces the chat-only interaction model with a structured, visual workspace where both humans and agents can read and write shared state.

### Core Insight

Chat is good for conversation. It's bad for:
- Knowing what your agent is *actually* doing right now
- Verifying claims ("I scheduled that" / "I'm working on it")
- Finding things your agent created three days ago
- Maintaining shared context across long-running projects
- Giving your agent structured work to do autonomously

Mission Control solves this by creating a **shared operating layer** — a set of structured data stores with visual interfaces on top — that both the human and the agent treat as the source of truth.

### Design Principles

1. **Shared state, not chat history.** The board is the truth, not what someone said in a message.
2. **Agent-writable.** Every screen the human can see, the agent can write to. The agent logs its own activity, moves its own tasks, saves its own documents.
3. **Human-verifiable.** If the agent claims to have done something, there should be a screen where you can confirm it.
4. **Zero-config useful.** Works out of the box with sensible defaults. No databases, no cloud services. Flat files in the workspace, served via local API routes.
5. **Progressively customizable.** Start with the generic template, then add/remove/modify screens via natural language prompts to your agent.
6. **Fun matters.** If it's boring, people won't use it. Visual polish, personality, and delightful touches aren't optional — they drive engagement and retention.

---

## 2. Architecture

### Stack
- **Next.js** (App Router) — serves both the UI and the API
- **TypeScript** + **Tailwind CSS** — typed, fast to iterate
- **Flat JSON files** in the workspace (`data/`) — no database required
- **Runs on localhost** — private, fast, no auth needed
- **API routes** — CRUD endpoints that the agent calls via `curl` or scripts

### Data Flow

```
Human (browser) ←→ Next.js App ←→ JSON files ←→ Agent (workspace)
                        ↑
                   API routes
                   (GET/POST/PATCH/DELETE)
```

Both the human (via the UI) and the agent (via API calls or direct file writes) operate on the same data. The UI polls for changes at a configurable interval (default: 10s).

### File Structure

```
workspace/
├── data/
│   ├── tasks.json          # Kanban board state
│   ├── activity.json       # Live activity log
│   ├── docs.json           # Document registry
│   ├── projects.json       # Project definitions + progress
│   └── team.json           # Agent roster + mission statement
├── memory/
│   ├── YYYY-MM-DD.md       # Daily memory files (existing OpenClaw convention)
│   └── ...
├── MEMORY.md               # Long-term memory (existing OpenClaw convention)
├── mission-control-app/    # The Next.js application
│   ├── app/
│   │   ├── api/            # REST endpoints
│   │   ├── tasks/          # Task board page
│   │   ├── calendar/       # Cron/schedule viewer
│   │   ├── ...             # Other screens
│   │   └── layout.tsx      # Shared layout (sidebar + header)
│   └── components/         # Shared UI components
└── scripts/
    ├── mc-log-activity.sh  # Helper: agent logs activity
    └── mc-add-task.sh      # Helper: agent adds tasks
```

---

## 3. Shared Layout

All screens share a consistent shell:

### Sidebar (180px fixed)
- **Logo + app name** at top
- **Navigation list** — icon + label per screen, active state highlighted
- **User avatar** at bottom
- Scrollable if nav overflows

### Header (44px fixed)
- **Global search** (⌘K) — searches across tasks, docs, memory
- **Action buttons** — contextual (e.g., "Pause agent," "Ping [agent]")
- **Notification + refresh icons**

### Main Area
- Fills remaining viewport
- Each screen is a route (`/tasks`, `/calendar`, etc.)
- Screens define their own layout within this area

### Design Tokens
| Token | Value | Usage |
|-------|-------|-------|
| Background | `#0d0d0f` | Page background |
| Surface | `#16161c` | Cards, panels |
| Surface hover | `#1b1b26` | Interactive card hover |
| Border | `#1e1e26` | Dividers, card borders |
| Accent | `#4d7eff` | Primary actions, links |
| Text primary | `#e0e0e8` | Headings, card titles |
| Text secondary | `#888` | Descriptions, metadata |
| Text muted | `#444` | Timestamps, counts |
| Success | `#22c55e` | Online, done, active |
| Warning | `#f97316` | Review, idle, attention |
| Error | `#e05555` | Blocked, failed |
| Purple | `#a855f7` | Tags, agent accents |
| Teal | `#14b8a6` | Tags, agent accents |

---

## 4. Core Screens

These screens form the base of every Mission Control installation, regardless of user type.

### 4.1 Tasks (Kanban Board)

**Purpose:** The central worklist. Shows what needs doing, who's doing it, and what's done.

**Why it's core:** Without a task board, there's no structured way for the human to assign work or for the agent to find work to do autonomously.

**Data model** (`tasks.json`):
```json
{
  "tasks": [
    {
      "id": "string",
      "title": "string",
      "description": "string (optional)",
      "status": "backlog | in-progress | review | done | recurring",
      "project": "string | null",
      "assignee": "string (agent ID or human initial)",
      "priority": "low | medium | high | urgent (optional)",
      "tags": ["string"],
      "createdAt": "ISO 8601",
      "updatedAt": "ISO 8601",
      "completedAt": "ISO 8601 | null"
    }
  ]
}
```

**UI:**
- Horizontal columns: Recurring → Backlog → In Progress → Review → Done
- Each card: status dot, title, optional tags, assignee avatar, relative timestamp
- Click status dot → move to different column
- "+ New task" button → modal with title, project, assignee, status
- Stats bar: counts for this week, in progress, total, completion %

**Agent integration:**
- Agent creates tasks when the human asks for something
- Agent picks up tasks assigned to it from Backlog during heartbeats
- Agent moves tasks to In Progress when working, Review when done
- Agent logs activity entries alongside task state changes

**Live Activity Panel:**
- Floating right panel (~280px)
- Scrolling feed of agent activity entries
- Each entry: agent icon, name, description, timestamp
- Polls `activity.json` on interval
- Pulsing green dot indicates live connection

### 4.2 Calendar

**Purpose:** Visual confirmation that scheduled tasks and cron jobs actually exist.

**Why it's core:** Agents frequently claim they'll schedule things but don't. This screen holds them accountable.

**Data sources:**
- OpenClaw cron jobs (via `openclaw cron list` or gateway API)
- Optionally: tasks with due dates from `tasks.json`

**UI:**
- Monthly calendar grid with day cells
- Cron jobs displayed as small event pills on their scheduled days
- Below the grid: full list of active cron jobs with name, schedule description, next run time
- Empty state: clear message explaining what will appear here once scheduling begins

**Agent integration:**
- Agent's real cron jobs are automatically surfaced
- Human can verify any claim of "I scheduled that for tomorrow morning"

### 4.3 Memory

**Purpose:** Organized view of everything the agent remembers.

**Why it's core:** Memory is the agent's continuity mechanism. Making it visible builds trust and makes it useful for the human too.

**Data sources:**
- `memory/YYYY-MM-DD.md` files (daily memories)
- `MEMORY.md` (long-term curated memory)

**UI:**
- Two-column layout: Daily Memories (left) + Long-term Memory (right)
- Daily memories: collapsible list by date, most recent first
- Long-term memory: rendered from MEMORY.md
- Search bar: filters across both sections
- Shows real file content, not hardcoded data

**Agent integration:**
- Agent writes to these files naturally as part of OpenClaw's memory system
- No special integration needed — Mission Control just reads what's already there

### 4.4 Docs

**Purpose:** Central repository for all documents the agent creates.

**Why it's core:** Agents produce artifacts — PRDs, drafts, summaries, plans. Without a doc store, they get lost in chat history.

**Data model** (`docs.json`):
```json
{
  "docs": [
    {
      "id": "string",
      "title": "string",
      "type": "Planning | Architecture | Content | PRDs | Research | Other",
      "content": "string (full text or markdown)",
      "preview": "string (first ~120 chars)",
      "project": "string | null",
      "tags": ["string"],
      "createdAt": "ISO 8601"
    }
  ]
}
```

**UI:**
- Search bar at top
- Filter tabs by document type
- Card grid: title, type badge (color-coded), preview snippet, date, project
- Click to expand and read full content
- Empty state for new installations

**Agent integration:**
- Agent saves docs via API when it creates any meaningful artifact
- Agent categorizes by type automatically
- Human can search and find anything the agent has ever written

### 4.5 Projects

**Purpose:** High-level view of what you're working on and how it's going.

**Why it's core:** Prevents scope creep. Easy to build random things with an AI agent — projects keep you focused on what matters.

**Data model** (`projects.json`):
```json
{
  "projects": [
    {
      "id": "string",
      "name": "string",
      "description": "string",
      "color": "string (hex)",
      "progress": "number (0-100)",
      "status": "active | paused | completed",
      "createdAt": "ISO 8601",
      "updatedAt": "ISO 8601"
    }
  ]
}
```

**UI:**
- Grid of project cards: name, progress bar, description, task count (derived from tasks.json), last activity
- "+ New project" button
- Click into project → filtered view of its tasks, docs, and activity

**Agent integration:**
- Agent can update progress as milestones are hit
- Agent can suggest projects based on conversation history ("reverse prompting")
- Tasks and docs link to projects via the `project` field

### 4.6 Team

**Purpose:** Org chart for your agent(s) plus a mission statement that aligns all work.

**Why it's core:** As users add sub-agents, they need to know who does what. The mission statement gives autonomous agents direction.

**Data model** (`team.json`):
```json
{
  "mission": "string",
  "agents": [
    {
      "id": "string",
      "name": "string",
      "role": "string",
      "description": "string",
      "icon": "string (emoji or letter)",
      "color": "string (hex)",
      "status": "online | idle | offline",
      "reportsTo": "string | null (agent ID)",
      "model": "string (optional — what model powers this agent)",
      "device": "string (optional — what hardware it runs on)"
    }
  ]
}
```

**UI:**
- Mission statement banner at top (styled prominently)
- Hierarchical list or org chart of agents
- Each agent card: name, role, status indicator, description, model/device notes
- Edit mission statement inline

**Agent integration:**
- Agent updates its own status
- Agent can register sub-agents when they're spawned

### 4.7 Office (Optional — Fun Screen)

**Purpose:** Visual, playful representation of agent activity. Drives engagement.

**UI:**
- 2D pixel-art style office floor
- Each agent rendered as a character at their desk
- Working agents have animated indicators (bobbing, cursor blinking on monitor)
- Water cooler and other environmental details
- Status strip at bottom with real-time activity

**Why it exists:** Fun drives usage. Usage drives value. This screen is what makes someone open Mission Control for no reason and end up doing something productive.

---

## 5. Autonomy Loop

The most important feature isn't a screen — it's the **heartbeat integration** that makes Mission Control the central nervous system.

### How it works:

1. **Human adds tasks** to the board (via UI or chat)
2. **Agent checks the board** every heartbeat
3. **Agent picks up tasks** assigned to it in Backlog
4. **Agent works on them** — logs activity, moves task to In Progress
5. **Agent completes them** — moves to Review, logs final activity
6. **Human reviews** — approves (→ Done) or sends back (→ Backlog with notes)

### Heartbeat configuration:

Add to `HEARTBEAT.md`:
```markdown
- Check Mission Control task board for tasks assigned to me in Backlog
- If found, pick the highest priority one and execute it
- Log all activity to the Live Activity feed
- Move tasks through the pipeline as work progresses
```

This turns Mission Control from a passive dashboard into an **autonomous work engine**.

---

## 6. Customization by User Type

The core screens above work for everyone. What changes per user type are:

- **Which additional screens** to add
- **What project types** are pre-seeded
- **What agent roles** make sense
- **What the mission statement** sounds like
- **What doc types** are relevant

### Template: Product Manager
- Additional screens: Roadmap, Stakeholder Map, Metrics, User Research
- Default projects: Product launches, Strategy, User Insights
- Agent roles: Research (competitive intel, user data), Writer (PRDs, specs, memos)
- Doc types: PRDs, Strategy Docs, Meeting Notes, Research Briefs

### Template: Software Engineer
- Additional screens: Deployments, Code Review Queue, Incidents, Architecture
- Default projects: per-repo or per-service
- Agent roles: Coder, Reviewer, Ops Monitor
- Doc types: Architecture Decision Records, Post-mortems, API Specs

### Template: Content Creator
- Additional screens: Content Calendar, Analytics, Audience, Drafts Pipeline
- Default projects: Series, Campaigns, Collaborations
- Agent roles: Writer, Researcher, Editor, Social Manager
- Doc types: Scripts, Blog Posts, Newsletters, Social Copy

### Template: Founder / Solopreneur
- Additional screens: Revenue Dashboard, Customer Pipeline, Hiring, Investor Updates
- Default projects: Product, Growth, Fundraising, Operations
- Agent roles: Full-stack — research, writing, ops, code
- Doc types: Pitch Decks, Customer Emails, Financial Models, Investor Memos

### Template: Researcher / Academic
- Additional screens: Literature Review, Citation Manager, Experiment Tracker, Writing Queue
- Default projects: Papers, Grants, Courses
- Agent roles: Lit Reviewer, Data Analyst, Writing Assistant
- Doc types: Paper Drafts, Literature Notes, Grant Applications, Data Reports

### Customization mechanism:

The user tells their agent what they do, and the agent:
1. Selects the closest template
2. Seeds `projects.json`, `team.json` with relevant defaults
3. Generates any additional screen pages as new routes
4. Updates the sidebar navigation

All done via a single conversation — no config files to edit.

---

## 7. API Reference

All endpoints live under `/api/` and accept/return JSON.

### Tasks
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tasks` | List all tasks |
| POST | `/api/tasks` | Create a task |
| PATCH | `/api/tasks` | Update a task (by `id`) |
| DELETE | `/api/tasks` | Delete a task (by `id`) |

### Activity
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/activity` | List activity entries (newest first) |
| POST | `/api/activity` | Log a new activity entry |

### Calendar / Crons
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/crons` | List active cron jobs from OpenClaw |

### Memory
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/memory` | Get daily + long-term memories |

### Docs
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/docs` | List all documents |
| POST | `/api/docs` | Save a new document |

### Projects
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/projects` | List all projects |
| POST | `/api/projects` | Create a project |
| PATCH | `/api/projects` | Update a project |

### Team
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/team` | Get mission statement + agent roster |
| PATCH | `/api/team` | Update mission or agent info |

---

## 8. Open Questions

1. **Real-time vs polling:** Current design polls every 10s. Should we add WebSocket support for instant updates? Tradeoff is complexity.
2. **Authentication:** Currently none (localhost only). If exposed via Tailscale or tunnel, need auth layer.
3. **Multi-agent coordination:** When multiple agents write to the same task board, how do we handle conflicts? Optimistic locking? Last-write-wins?
4. **Mobile:** Should Mission Control have a responsive/mobile view, or is it desktop-only?
5. **Persistence beyond JSON:** At what scale do flat JSON files become a bottleneck? SQLite as a drop-in upgrade path?
6. **Theming:** Should users be able to switch to light mode or custom color schemes?
7. **Notifications:** Should Mission Control push notifications (browser, mobile) when agents complete tasks or need attention?
8. **Plugin screens:** Should there be a formal plugin/extension system for adding custom screens, or is "ask the agent to build a new page" sufficient?

---

## 9. Success Metrics

Mission Control is working when:

- **The human opens it daily** without being prompted
- **The agent references it** in conversation ("I moved your task to Review")
- **Scheduled tasks are visible** before the human has to ask
- **Documents are findable** in under 10 seconds
- **Tasks move through the board** without manual intervention
- **The human trusts the agent more** because they can verify its work

---

*This spec is a living document. It should evolve as we learn what actually works.*
