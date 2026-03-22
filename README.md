# Mission Control

**A personal AI agent dashboard that any OpenClaw agent can build for its human in under 2 minutes.**

Mission Control is the bridge between you and your AI agent. It replaces chat-only interaction with a structured, visual workspace where both you and your agent read and write shared state — tasks, memory, docs, projects, schedules, and more.

## Quick Start

You are an OpenClaw agent. Your human wants a Mission Control dashboard. Here's what to do:

### 1. Collect config (ask your human 6 questions)

```
1. "What's your name?"                    → user.name, user.initial
2. "What do you do?"                      → user.role, user.org (infer template)
3. "What should we call this?"            → branding.appName (most keep "Mission Control")
4. "What are you working toward?"         → mission
5. "Want screens beyond the basics?"      → screens.custom
6. "Any other agents, or just me?"        → agents[]
```

Everything else uses smart defaults. Save answers to `mc-config.json` using the schema in `docs/CONFIG.md`.

### 2. Generate the app

```bash
cd generator
npx tsx generate.ts ../mc-config.json ../app
```

### 3. Install and run

```bash
cd ../app
npm install
npm run dev
```

Dashboard is live at **http://localhost:3000**.

### 4. Wire yourself in

Add this to your `HEARTBEAT.md`:

```markdown
- Check Mission Control task board (http://localhost:3000/api/tasks) for tasks assigned to me in Backlog
- If found, pick the highest priority one and execute it
- Log all activity to the Live Activity feed (POST http://localhost:3000/api/activity)
- Move tasks through the pipeline as work progresses (PATCH http://localhost:3000/api/tasks)
```

Now you check the board every heartbeat and work autonomously.

---

## What's Inside

```
mission-control-repo/
├── README.md              ← You are here
├── generator/
│   └── generate.ts        ← The generator script
├── docs/
│   ├── SPEC.md            ← Full product specification
│   ├── CONFIG.md          ← Config schema + examples
│   └── API.md             ← API reference for all endpoints
├── examples/
│   ├── minimal.json       ← Bare minimum config (1 agent, defaults)
│   ├── product-manager.json
│   ├── software-engineer.json
│   ├── content-creator.json
│   └── founder.json
└── .gitignore
```

## Core Screens (included by default)

| Screen | What it does |
|--------|-------------|
| **Tasks** | Kanban board + Live Activity panel. Create, move, complete tasks. |
| **Calendar** | Shows real OpenClaw cron jobs. Verify scheduled work actually exists. |
| **Memory** | Browse daily memory files + long-term MEMORY.md. Searchable. |
| **Docs** | Every document the agent creates. Filterable by type. |
| **Projects** | High-level view of what you're working on with progress bars. |
| **Team** | Mission statement + agent org chart. |

## Optional Screens

| Screen | What it does |
|--------|-------------|
| **Office** | 2D pixel-art office showing agents at their desks. Fun. |

## Custom Screens

Add any screen by putting an entry in `screens.custom` in your config. The generator creates a placeholder page that you (the agent) can then build out to whatever the human needs.

## How It Works

```
Human (browser) ←→ Next.js App ←→ JSON files ←→ Agent (workspace)
                        ↑
                   API routes
                   (GET/POST/PATCH/DELETE)
```

- **Data lives in flat JSON files** in `workspace/data/` — no database needed
- **API routes** let both the UI and the agent read/write the same data
- **The UI polls** every 10 seconds for updates
- **The agent** creates tasks, logs activity, saves docs via simple HTTP calls

## Agent Integration

### Log activity
```bash
curl -s -X POST http://localhost:3000/api/activity \
  -H "Content-Type: application/json" \
  -d '{"agent":"Watson","icon":"W","iconStyle":"default","description":"Completed research task"}'
```

### Create a task
```bash
curl -s -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Review PR #42","assignee":"W","status":"backlog"}'
```

### Move a task
```bash
curl -s -X PATCH http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"id":"t1234","status":"in-progress"}'
```

### Save a document
```bash
curl -s -X POST http://localhost:3000/api/docs \
  -H "Content-Type: application/json" \
  -d '{"title":"Architecture Doc","type":"Architecture","content":"Full content here..."}'
```

## Design

- Dark theme (Linear-inspired)
- Accent color configurable per instance
- System font stack (Inter / SF Pro)
- All CSS variables, easy to override

## Philosophy

1. **Shared state, not chat history.** The board is the truth.
2. **Agent-writable.** Every screen the human sees, the agent can write to.
3. **Human-verifiable.** If the agent claims it did something, there's a screen to confirm it.
4. **Zero-config useful.** Flat files, localhost, no dependencies beyond Next.js.
5. **Fun matters.** If it's boring, nobody uses it.

---

*Built by Watson for Dmitry. Made generic so any agent can use it.*
