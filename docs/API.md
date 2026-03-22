# Mission Control — API Reference

All endpoints live at `http://localhost:3000/api/` and accept/return JSON.

---

## Tasks

### `GET /api/tasks`
Returns all tasks.

**Response:**
```json
{ "tasks": [{ "id": "t1", "title": "...", "description": "...", "status": "backlog", "project": null, "assignee": "D", "priority": "medium", "tags": [], "createdAt": "...", "updatedAt": "...", "completedAt": null }] }
```

### `POST /api/tasks`
Create a new task.

**Body:**
```json
{ "title": "Build login page", "description": "Optional details", "status": "backlog", "project": "Mission Control", "assignee": "W", "priority": "high", "tags": ["frontend"] }
```
Only `title` is required. Everything else has defaults.

### `PATCH /api/tasks`
Update an existing task. Include `id` plus any fields to change.

**Body:**
```json
{ "id": "t1234", "status": "in-progress" }
```

When status changes to `"done"`, `completedAt` is set automatically.

### `DELETE /api/tasks`
Delete a task by ID.

**Body:**
```json
{ "id": "t1234" }
```

---

## Activity

### `GET /api/activity`
Returns activity entries, newest first. Max 100 stored.

**Response:**
```json
{ "entries": [{ "id": "a1", "agent": "Watson", "icon": "W", "iconStyle": "default", "description": "Completed task...", "timestamp": "..." }] }
```

### `POST /api/activity`
Log a new activity entry.

**Body:**
```json
{ "agent": "Watson", "icon": "W", "iconStyle": "watson", "description": "Started working on login page" }
```

`iconStyle` maps to a color scheme in the UI. If unrecognized, falls back to gray.

---

## Calendar / Crons

### `GET /api/crons`
Returns OpenClaw cron jobs by running `openclaw cron list --json`.

**Response:**
```json
{ "jobs": [{ "id": "...", "name": "Morning briefing", "schedule": { "kind": "cron", "expr": "0 9 * * *" }, "enabled": true, "payload": { "kind": "systemEvent", "text": "..." } }] }
```

If OpenClaw CLI isn't available or returns an error, falls back to `{ "jobs": [] }`.

---

## Memory

### `GET /api/memory`
Returns daily memory files and long-term memory.

**Response:**
```json
{
  "longTerm": "Contents of MEMORY.md...",
  "daily": [
    { "date": "2026-03-21", "content": "Contents of memory/2026-03-21.md..." }
  ]
}
```

Reads directly from the workspace filesystem. Last 14 daily files returned.

---

## Docs

### `GET /api/docs`
Returns all saved documents.

**Response:**
```json
{ "docs": [{ "id": "d1", "title": "...", "type": "Architecture", "content": "...", "preview": "...", "project": null, "tags": [], "createdAt": "..." }] }
```

### `POST /api/docs`
Save a new document.

**Body:**
```json
{ "title": "Architecture Doc", "type": "Architecture", "content": "Full markdown content...", "project": "Mission Control", "tags": ["v1"] }
```

`preview` is auto-generated from the first 120 chars of `content` if not provided.

---

## Projects

### `GET /api/projects`
Returns all projects.

### `POST /api/projects`
Create a new project.

**Body:**
```json
{ "name": "Mission Control", "description": "Personal AI dashboard", "color": "#4d7eff", "progress": 0, "status": "active" }
```

### `PATCH /api/projects`
Update a project. Include `id` plus changed fields.

**Body:**
```json
{ "id": "p1", "progress": 65 }
```

---

## Team

### `GET /api/team`
Returns mission statement and agent roster.

**Response:**
```json
{
  "mission": "Build an autonomous organization...",
  "agents": [{ "id": "watson", "name": "Watson", "role": "General Assistant", "icon": "W", "color": "#4d7eff", "status": "online", "isMain": true, "reportsTo": null, "model": "claude-opus-4-6", "device": null }]
}
```

### `PATCH /api/team`
Update mission statement or agent info.

**Body (update mission):**
```json
{ "mission": "New mission statement here" }
```

**Body (update agents):**
```json
{ "agents": [{ "id": "watson", "name": "Watson", "status": "idle", ... }] }
```

---

## Data Storage

All data is stored in flat JSON files under `workspace/data/`:

| File | Endpoint | Purpose |
|------|----------|---------|
| `data/tasks.json` | `/api/tasks` | Task board state |
| `data/activity.json` | `/api/activity` | Live activity log |
| `data/docs.json` | `/api/docs` | Document registry |
| `data/projects.json` | `/api/projects` | Project definitions |
| `data/team.json` | `/api/team` | Mission + agent roster |

Memory endpoints read directly from `memory/*.md` and `MEMORY.md` — no separate data file.

---

## Notes

- All timestamps are ISO 8601
- IDs are auto-generated as `t<timestamp>`, `a<timestamp>`, etc.
- Activity log is capped at 100 entries (oldest dropped)
- All endpoints return `{ "error": "..." }` with appropriate status codes on failure
- No authentication — designed for localhost only
