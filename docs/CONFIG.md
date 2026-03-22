# Mission Control — Configuration Schema

Every Mission Control instance is generated from a single config file. This defines every variable that changes between users.

---

## Config File: `mc-config.json`

```json
{
  "meta": {
    "version": "1.0",
    "generatedAt": "ISO 8601",
    "generatedBy": "agent name"
  },

  "user": {
    "name": "string — display name",
    "initial": "string — single letter for avatar (e.g. 'D')",
    "timezone": "string — IANA timezone (e.g. 'America/Los_Angeles')",
    "role": "string — job title or description (e.g. 'Sr. Product Manager')",
    "org": "string | null — company or team (e.g. 'Meta')"
  },

  "branding": {
    "appName": "string — sidebar title (default: 'Mission Control')",
    "logo": "grid | custom — logo style (default: 'grid')",
    "accentColor": "string — hex color for primary accent (default: '#4d7eff')"
  },

  "mission": "string | null — mission statement for Team screen banner",

  "agents": [
    {
      "id": "string — unique identifier",
      "name": "string — display name",
      "role": "string — specialty (e.g. 'Engineering', 'Research')",
      "description": "string — what this agent does",
      "icon": "string — emoji or single letter",
      "color": "string — hex accent color",
      "isMain": "boolean — true for the primary agent",
      "model": "string | null — model powering this agent",
      "device": "string | null — hardware it runs on"
    }
  ],

  "screens": {
    "core": [
      "tasks",
      "calendar",
      "memory",
      "docs",
      "projects",
      "team"
    ],
    "optional": [
      "office"
    ],
    "custom": [
      {
        "id": "string — route slug (e.g. 'roadmap')",
        "label": "string — sidebar label",
        "icon": "string — sidebar icon name or SVG key",
        "description": "string — what this screen shows",
        "template": "string | null — base template to generate from (e.g. 'kanban', 'grid', 'list', 'calendar', 'placeholder')"
      }
    ]
  },

  "taskBoard": {
    "columns": [
      {
        "id": "string — status key (e.g. 'backlog')",
        "label": "string — display name",
        "dotColor": "string — hex color",
        "order": "number"
      }
    ],
    "defaultAssignee": "string — default assignee for new tasks",
    "enableRecurring": "boolean — show Recurring column"
  },

  "projects": [
    {
      "name": "string",
      "description": "string",
      "color": "string — hex",
      "status": "active | paused | completed"
    }
  ],

  "docTypes": [
    {
      "name": "string — type label (e.g. 'PRDs')",
      "color": "string — text hex",
      "bg": "string — background hex"
    }
  ],

  "heartbeat": {
    "checkTaskBoard": "boolean — auto-pick up backlog tasks",
    "logActivity": "boolean — write to activity feed during work",
    "customChecks": [
      "string — additional heartbeat instructions"
    ]
  },

  "theme": {
    "mode": "dark | light",
    "overrides": {
      "bg": "string | null",
      "surface": "string | null",
      "accent": "string | null",
      "textPrimary": "string | null"
    }
  }
}
```

---

## What Each Section Controls

| Section | What it builds |
|---------|---------------|
| `user` | Avatar initial, timezone for calendar, role displayed on Team screen |
| `branding` | Sidebar title, logo, accent color throughout the UI |
| `mission` | Team screen banner — if null, shows "Set your mission" prompt |
| `agents` | Team screen roster, activity feed icons, assignee options in task modal |
| `screens.core` | Which of the 7 core screens to include (all by default) |
| `screens.optional` | Fun/optional screens (Office) — included only if listed |
| `screens.custom` | Additional screens generated as new routes + sidebar entries |
| `taskBoard` | Kanban column structure, default assignee, recurring column toggle |
| `projects` | Pre-seeded projects on first run |
| `docTypes` | Filter tabs and badge colors on the Docs screen |
| `heartbeat` | What gets written to HEARTBEAT.md for autonomous operation |
| `theme` | Dark/light mode, color overrides |

---

## Example Configs

### Minimal (new user, just Watson)

```json
{
  "meta": { "version": "1.0" },
  "user": { "name": "Dmitry", "initial": "D", "timezone": "America/Los_Angeles", "role": "Sr. Product Manager", "org": "Meta" },
  "branding": { "appName": "Mission Control", "logo": "grid", "accentColor": "#4d7eff" },
  "mission": null,
  "agents": [
    { "id": "watson", "name": "Watson", "role": "General Assistant", "description": "Primary AI agent", "icon": "W", "color": "#4d7eff", "isMain": true, "model": "claude-opus-4-6", "device": null }
  ],
  "screens": { "core": ["tasks", "calendar", "memory", "docs", "projects", "team"], "optional": [], "custom": [] },
  "taskBoard": {
    "columns": [
      { "id": "backlog", "label": "Backlog", "dotColor": "#444455", "order": 1 },
      { "id": "in-progress", "label": "In Progress", "dotColor": "#4d7eff", "order": 2 },
      { "id": "review", "label": "Review", "dotColor": "#f97316", "order": 3 },
      { "id": "done", "label": "Done", "dotColor": "#22c55e", "order": 4 }
    ],
    "defaultAssignee": "D",
    "enableRecurring": false
  },
  "projects": [],
  "docTypes": [
    { "name": "Planning", "color": "#a855f7", "bg": "#1a1030" },
    { "name": "Architecture", "color": "#4d7eff", "bg": "#0d1a3a" },
    { "name": "Content", "color": "#22c55e", "bg": "#091e12" },
    { "name": "PRDs", "color": "#f97316", "bg": "#2a1205" },
    { "name": "Research", "color": "#14b8a6", "bg": "#091c1e" },
    { "name": "Other", "color": "#888", "bg": "#1a1a22" }
  ],
  "heartbeat": { "checkTaskBoard": true, "logActivity": true, "customChecks": [] },
  "theme": { "mode": "dark", "overrides": {} }
}
```

### Product Manager (expanded)

```json
{
  "user": { "name": "Sarah", "initial": "S", "timezone": "America/New_York", "role": "Product Manager", "org": "Stripe" },
  "mission": "Ship products that make internet commerce more accessible for every business on the planet",
  "agents": [
    { "id": "ada", "name": "Ada", "role": "PM Assistant", "icon": "A", "color": "#4d7eff", "isMain": true },
    { "id": "scout", "name": "Scout", "role": "Competitive Research", "icon": "🧭", "color": "#a855f7", "isMain": false },
    { "id": "quill", "name": "Quill", "role": "Document Writer", "icon": "✒️", "color": "#14b8a6", "isMain": false }
  ],
  "screens": {
    "core": ["tasks", "calendar", "memory", "docs", "projects", "team"],
    "optional": ["office"],
    "custom": [
      { "id": "roadmap", "label": "Roadmap", "icon": "map", "description": "Timeline view of feature milestones and launch dates", "template": "calendar" },
      { "id": "stakeholders", "label": "Stakeholders", "icon": "users", "description": "Key people, their interests, and communication cadence", "template": "grid" },
      { "id": "metrics", "label": "Metrics", "icon": "chart", "description": "KPIs, OKR tracking, and metric definitions", "template": "grid" },
      { "id": "research", "label": "User Research", "icon": "search", "description": "Interview notes, insights, and synthesis", "template": "list" }
    ]
  },
  "docTypes": [
    { "name": "PRDs", "color": "#4d7eff", "bg": "#0d1a3a" },
    { "name": "Strategy", "color": "#a855f7", "bg": "#1a1030" },
    { "name": "Meeting Notes", "color": "#22c55e", "bg": "#091e12" },
    { "name": "Research Brief", "color": "#14b8a6", "bg": "#091c1e" },
    { "name": "Memo", "color": "#f97316", "bg": "#2a1205" }
  ]
}
```

### Software Engineer

```json
{
  "user": { "name": "Jake", "initial": "J", "timezone": "Europe/London", "role": "Senior SWE", "org": "Vercel" },
  "mission": "Build reliable, fast systems and ship every week",
  "agents": [
    { "id": "jarvis", "name": "Jarvis", "role": "Coding Assistant", "icon": "J", "color": "#22c55e", "isMain": true },
    { "id": "sentinel", "name": "Sentinel", "role": "Ops Monitor", "icon": "🛡️", "color": "#e05555", "isMain": false }
  ],
  "screens": {
    "core": ["tasks", "calendar", "memory", "docs", "projects", "team"],
    "optional": [],
    "custom": [
      { "id": "deploys", "label": "Deploys", "icon": "rocket", "description": "Deployment history, rollback status, and release notes", "template": "list" },
      { "id": "reviews", "label": "Code Reviews", "icon": "git", "description": "Open PRs, review requests, and merge queue", "template": "kanban" },
      { "id": "incidents", "label": "Incidents", "icon": "alert", "description": "Active incidents, severity, and post-mortem status", "template": "list" }
    ]
  },
  "docTypes": [
    { "name": "ADR", "color": "#4d7eff", "bg": "#0d1a3a" },
    { "name": "Post-mortem", "color": "#e05555", "bg": "#2a0e0e" },
    { "name": "API Spec", "color": "#22c55e", "bg": "#091e12" },
    { "name": "RFC", "color": "#a855f7", "bg": "#1a1030" }
  ]
}
```

### Content Creator

```json
{
  "user": { "name": "Mia", "initial": "M", "timezone": "America/Chicago", "role": "YouTuber & Writer", "org": null },
  "mission": "Build the most helpful AI content library on the internet",
  "agents": [
    { "id": "muse", "name": "Muse", "role": "Creative Partner", "icon": "🎨", "color": "#f472b6", "isMain": true },
    { "id": "lens", "name": "Lens", "role": "Research & Trends", "icon": "🔍", "color": "#a855f7", "isMain": false }
  ],
  "screens": {
    "core": ["tasks", "calendar", "memory", "docs", "projects", "team"],
    "optional": ["office"],
    "custom": [
      { "id": "content-calendar", "label": "Content Calendar", "icon": "calendar-edit", "description": "Publishing schedule across YouTube, newsletter, and social", "template": "calendar" },
      { "id": "drafts", "label": "Drafts", "icon": "pen", "description": "Work-in-progress content pipeline", "template": "kanban" },
      { "id": "analytics", "label": "Analytics", "icon": "chart", "description": "View counts, subscriber growth, engagement metrics", "template": "grid" }
    ]
  },
  "docTypes": [
    { "name": "Script", "color": "#f472b6", "bg": "#2a0e1e" },
    { "name": "Blog Post", "color": "#22c55e", "bg": "#091e12" },
    { "name": "Newsletter", "color": "#4d7eff", "bg": "#0d1a3a" },
    { "name": "Social Copy", "color": "#f97316", "bg": "#2a1205" }
  ]
}
```

---

## Build Process

Given a `mc-config.json`, the agent:

1. **Scaffolds the Next.js app** (or updates an existing one)
2. **Generates `layout.tsx`** — sidebar nav built from `screens.core` + `screens.optional` + `screens.custom`
3. **Generates `Header.tsx`** — search, action buttons, agent names from `agents[]`
4. **Builds core screen pages** — only those listed in `screens.core`
5. **Builds optional screens** — only those listed in `screens.optional`
6. **Generates custom screen pages** — from `screens.custom[]`, using the specified `template` as a starting point
7. **Seeds data files** — `data/tasks.json` (empty), `data/activity.json` (empty), `data/projects.json` (from `projects[]`), `data/team.json` (from `mission` + `agents[]`), `data/docs.json` (empty)
8. **Applies theme** — writes CSS variables from `theme`
9. **Configures heartbeat** — writes to `HEARTBEAT.md` based on `heartbeat` config
10. **Starts the dev server** on localhost:3000

Total build time target: **under 2 minutes** from config to running app.

---

## Config Collection Flow

The agent collects config through conversation:

1. "What's your name?" → `user.name`, `user.initial`
2. "What do you do?" → `user.role`, `user.org`, infers template
3. "What should we call this?" → `branding.appName` (most keep default)
4. "What are you working toward?" → `mission`
5. "Want additional screens beyond the basics?" → `screens.custom`
6. "Any other agents, or just me?" → `agents[]`

Everything else uses smart defaults from the inferred template. The user can override anything later by asking.

---

*This config schema is the contract between the conversation and the build.*
