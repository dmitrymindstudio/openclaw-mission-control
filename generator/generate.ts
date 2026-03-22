#!/usr/bin/env npx tsx
/**
 * Mission Control Generator
 *
 * Usage: npx tsx generate.ts <config.json> [output-dir]
 *
 * Reads mc-config.json → produces a full Next.js app ready to `npm install && npm run dev`
 */

import fs from "fs";
import path from "path";

// ── Types ─────────────────────────────────────────

interface MCConfig {
  meta?: { version?: string; generatedAt?: string; generatedBy?: string };
  user: { name: string; initial: string; timezone?: string; role?: string; org?: string | null };
  branding?: { appName?: string; logo?: string; accentColor?: string };
  mission?: string | null;
  agents: {
    id: string; name: string; role: string; description?: string;
    icon: string; color: string; isMain?: boolean;
    model?: string | null; device?: string | null;
  }[];
  screens: {
    core: string[];
    optional?: string[];
    custom?: { id: string; label: string; icon?: string; description: string; template?: string | null }[];
  };
  taskBoard?: {
    columns?: { id: string; label: string; dotColor: string; order: number }[];
    defaultAssignee?: string;
    enableRecurring?: boolean;
  };
  projects?: { name: string; description: string; color: string; status?: string }[];
  docTypes?: { name: string; color: string; bg: string }[];
  heartbeat?: { checkTaskBoard?: boolean; logActivity?: boolean; customChecks?: string[] };
  theme?: { mode?: string; overrides?: Record<string, string | null> };
}

// ── Defaults ──────────────────────────────────────

const DEFAULT_COLUMNS = [
  { id: "backlog", label: "Backlog", dotColor: "#444455", order: 1 },
  { id: "in-progress", label: "In Progress", dotColor: "#4d7eff", order: 2 },
  { id: "review", label: "Review", dotColor: "#f97316", order: 3 },
  { id: "done", label: "Done", dotColor: "#22c55e", order: 4 },
];

const DEFAULT_DOC_TYPES = [
  { name: "Planning", color: "#a855f7", bg: "#1a1030" },
  { name: "Architecture", color: "#4d7eff", bg: "#0d1a3a" },
  { name: "Content", color: "#22c55e", bg: "#091e12" },
  { name: "PRDs", color: "#f97316", bg: "#2a1205" },
  { name: "Research", color: "#14b8a6", bg: "#091c1e" },
  { name: "Other", color: "#888", bg: "#1a1a22" },
];

// ── Icon map for sidebar ──────────────────────────

const SCREEN_ICONS: Record<string, string> = {
  tasks: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M2 4h12M2 8h8M2 12h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg>`,
  agents: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.3"/><path d="M8 5v3l2 2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg>`,
  calendar: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="12" height="11" rx="1.5" stroke="currentColor" strokeWidth="1.3"/><path d="M2 6.5h12M5.5 2v2.5M10.5 2v2.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg>`,
  memory: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><ellipse cx="8" cy="6" rx="4" ry="3" stroke="currentColor" strokeWidth="1.3"/><path d="M4 9c0 1.657 1.79 3 4 3s4-1.343 4-3" stroke="currentColor" strokeWidth="1.3"/></svg>`,
  docs: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><path d="M4 2h8a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1z" stroke="currentColor" strokeWidth="1.3"/><path d="M5.5 6h5M5.5 9h3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg>`,
  projects: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><rect x="2" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/><rect x="9" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/><rect x="2" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/><rect x="9" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3"/></svg>`,
  team: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><circle cx="5.5" cy="5" r="2" stroke="currentColor" strokeWidth="1.2"/><circle cx="10.5" cy="5" r="2" stroke="currentColor" strokeWidth="1.2"/><path d="M1.5 13.5c0-2 1.8-3.5 4-3.5s4 1.5 4 3.5M9.5 13.5c0-2 1-3.5 3-3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>`,
  office: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><rect x="2" y="7" width="12" height="7" rx="1" stroke="currentColor" strokeWidth="1.3"/><path d="M5 7V5.5a3 3 0 016 0V7" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/></svg>`,
  // Fallbacks for custom screens
  default: `<svg width="13" height="13" viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.3"/><path d="M8 5v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><circle cx="8" cy="11" r=".8" fill="currentColor"/></svg>`,
};

// ── Read config ───────────────────────────────────

const configPath = process.argv[2];
const outputDir = process.argv[3] || "./mission-control-app";

if (!configPath) {
  console.error("Usage: npx tsx generate.ts <mc-config.json> [output-dir]");
  process.exit(1);
}

const config: MCConfig = JSON.parse(fs.readFileSync(configPath, "utf-8"));

const appName = config.branding?.appName || "Mission Control";
const accent = config.branding?.accentColor || "#4d7eff";
const userInitial = config.user.initial;
const columns = config.taskBoard?.columns || DEFAULT_COLUMNS;
const enableRecurring = config.taskBoard?.enableRecurring ?? false;
const defaultAssignee = config.taskBoard?.defaultAssignee || config.user.initial;
const docTypes = config.docTypes || DEFAULT_DOC_TYPES;
const allScreens = [
  ...config.screens.core,
  ...(config.screens.optional || []),
  ...(config.screens.custom || []).map(s => s.id),
];

// ── Helpers ───────────────────────────────────────

function write(relPath: string, content: string) {
  const full = path.join(outputDir, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

function json(data: unknown) {
  return JSON.stringify(data, null, 2);
}

function esc(s: string) {
  return s.replace(/`/g, "\\`").replace(/\$/g, "\\$");
}

// ── Generate ──────────────────────────────────────

console.log(`⚡ Generating ${appName} in ${outputDir}`);

// ─── package.json ─────────────────────────────────
write("package.json", json({
  name: "mission-control-app",
  version: "0.1.0",
  private: true,
  scripts: {
    dev: "next dev",
    build: "next build",
    start: "next start",
  },
  dependencies: {
    next: "^16.0.0",
    react: "^19.0.0",
    "react-dom": "^19.0.0",
  },
  devDependencies: {
    "@types/node": "^22.0.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    typescript: "^5.0.0",
    "@tailwindcss/postcss": "^4.0.0",
    tailwindcss: "^4.0.0",
  },
}));

// ─── tsconfig.json ────────────────────────────────
write("tsconfig.json", json({
  compilerOptions: {
    target: "ES2017",
    lib: ["dom", "dom.iterable", "esnext"],
    allowJs: true,
    skipLibCheck: true,
    strict: true,
    noEmit: true,
    esModuleInterop: true,
    module: "esnext",
    moduleResolution: "bundler",
    resolveJsonModule: true,
    isolatedModules: true,
    jsx: "preserve",
    incremental: true,
    plugins: [{ name: "next" }],
    paths: { "@/*": ["./*"] },
  },
  include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  exclude: ["node_modules"],
}));

// ─── next.config.ts ───────────────────────────────
write("next.config.ts", `import type { NextConfig } from "next";
const nextConfig: NextConfig = {};
export default nextConfig;
`);

// ─── postcss.config.mjs ──────────────────────────
write("postcss.config.mjs", `/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};
export default config;
`);

// ─── globals.css ──────────────────────────────────
const bg = config.theme?.overrides?.bg || "#0d0d0f";
const surface = config.theme?.overrides?.surface || "#16161c";
const textPrimary = config.theme?.overrides?.textPrimary || "#e0e0e8";

write("app/globals.css", `@import "tailwindcss";

:root {
  --bg: ${bg};
  --surface: ${surface};
  --surface-hover: #1b1b26;
  --surface-active: #1c1c28;
  --border: #1e1e26;
  --border-subtle: #20202c;
  --accent: ${accent};
  --accent-hover: ${lighten(accent)};
  --text-primary: ${textPrimary};
  --text-secondary: #888;
  --text-muted: #444;
  --text-dim: #333;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
  background: var(--bg);
  color: var(--text-primary);
  font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
  height: 100vh;
  overflow: hidden;
}

::-webkit-scrollbar { width: 4px; height: 4px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: #2a2a36; border-radius: 3px; }

@keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0.2; } }
@keyframes bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
@keyframes cursor-blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
`);

function lighten(hex: string): string {
  const r = Math.min(255, parseInt(hex.slice(1, 3), 16) + 16);
  const g = Math.min(255, parseInt(hex.slice(3, 5), 16) + 16);
  const b = Math.min(255, parseInt(hex.slice(5, 7), 16) + 16);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

// ─── layout.tsx ───────────────────────────────────
write("app/layout.tsx", `import type { Metadata } from "next";
import "./globals.css";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "${esc(appName)}",
  description: "${esc(appName)} — Your AI agent command center",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ background: "var(--bg)", height: "100vh", overflow: "hidden", display: "flex", flexDirection: "column" }}>
        <Header />
        <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
          <Sidebar />
          <main style={{ flex: 1, overflow: "hidden", position: "relative" }}>
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
`);

// ─── page.tsx (redirect) ──────────────────────────
const defaultRoute = config.screens.core[0] || "tasks";
write("app/page.tsx", `import { redirect } from "next/navigation";
export default function Home() { redirect("/${defaultRoute}"); }
`);

// ─── Header component ─────────────────────────────
const mainAgent = config.agents.find(a => a.isMain) || config.agents[0];
write("components/Header.tsx", `"use client";
export default function Header() {
  return (
    <header style={{
      height: 44, background: "var(--bg)", borderBottom: "1px solid var(--border)",
      display: "flex", alignItems: "center", padding: "0 14px", gap: 8,
      flexShrink: 0, zIndex: 20,
    }}>
      <div style={{
        display: "flex", alignItems: "center", gap: 7,
        background: "var(--surface)", border: "1px solid #26262e", borderRadius: 7,
        padding: "0 10px", height: 28, fontSize: 12, color: "#555",
        cursor: "pointer", flex: 1, maxWidth: 260,
      }}>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none">
          <circle cx="7" cy="7" r="5.5" stroke="#666" strokeWidth="1.5"/>
          <path d="M11 11L14 14" stroke="#666" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
        <span>Search…</span>
        <span style={{ marginLeft: "auto", background: "#222228", borderRadius: 4, padding: "1px 5px", fontSize: 10, color: "#444", border: "1px solid #2e2e38" }}>⌘K</span>
      </div>
      <div style={{ flex: 1 }} />
      <button style={{
        display: "flex", alignItems: "center", gap: 6,
        background: "var(--surface)", border: "1px solid #26262e", borderRadius: 7,
        padding: "0 11px", height: 28, fontSize: 12, color: "#aaa", cursor: "pointer",
      }}>
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
          <rect x="3" y="2" width="3.5" height="12" rx="1" fill="#aaa"/>
          <rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="#aaa"/>
        </svg>
        Pause
      </button>
      <button style={{
        display: "flex", alignItems: "center", gap: 6,
        background: "${accent}15", border: "1px solid ${accent}40", borderRadius: 7,
        padding: "0 11px", height: 28, fontSize: 12, color: "${accent}", cursor: "pointer",
      }}>
        Ping ${esc(mainAgent?.name || "Agent")}
      </button>
      <div style={{ width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 7, cursor: "pointer", color: "#555" }}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
          <path d="M8 1.5A4.5 4.5 0 003.5 6v3L2 11h12l-1.5-2V6A4.5 4.5 0 008 1.5z" stroke="currentColor" strokeWidth="1.3"/>
          <path d="M6.5 11.5a1.5 1.5 0 003 0" stroke="currentColor" strokeWidth="1.3"/>
        </svg>
      </div>
      <div style={{ width: 28, height: 28, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 7, cursor: "pointer", color: "#555" }}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
          <path d="M13.5 8A5.5 5.5 0 112.5 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
          <path d="M13.5 4.5V8H10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </div>
    </header>
  );
}
`);

// ─── Sidebar component ────────────────────────────

// Build nav items from config
interface NavItem { label: string; href: string; icon: string }
const navItems: NavItem[] = [];

const screenLabels: Record<string, string> = {
  tasks: "Tasks", agents: "Agents", calendar: "Calendar", memory: "Memory",
  docs: "Docs", projects: "Projects", team: "Team", office: "Office",
};

for (const s of config.screens.core) {
  navItems.push({ label: screenLabels[s] || s, href: `/${s}`, icon: SCREEN_ICONS[s] || SCREEN_ICONS.default });
}
for (const s of config.screens.optional || []) {
  navItems.push({ label: screenLabels[s] || s, href: `/${s}`, icon: SCREEN_ICONS[s] || SCREEN_ICONS.default });
}
for (const s of config.screens.custom || []) {
  navItems.push({ label: s.label, href: `/${s.id}`, icon: SCREEN_ICONS[s.icon || ""] || SCREEN_ICONS.default });
}

write("components/Sidebar.tsx", `"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = ${json(navItems.map(n => ({ label: n.label, href: n.href })))};

const icons: Record<string, React.ReactNode> = {
${navItems.map(n => `  "${n.href}": ${n.icon},`).join("\n")}
};

export default function Sidebar() {
  const pathname = usePathname();
  return (
    <aside style={{
      width: 180, flexShrink: 0, background: "var(--bg)",
      borderRight: "1px solid #1a1a22", display: "flex",
      flexDirection: "column", overflowY: "auto",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 9, padding: "14px 14px 10px", fontSize: 13, fontWeight: 600, color: "#e8e8f0", letterSpacing: "-0.01em", flexShrink: 0 }}>
        <div style={{
          width: 22, height: 22, background: "${accent}", borderRadius: 5,
          display: "grid", gridTemplateColumns: "1fr 1fr", gridTemplateRows: "1fr 1fr",
          gap: 3, padding: 4, flexShrink: 0,
        }}>
          {[0,1,2,3].map(i => <div key={i} style={{ background: "rgba(255,255,255,0.85)", borderRadius: 1 }} />)}
        </div>
        ${esc(appName)}
      </div>
      <nav style={{ padding: "2px 8px", flex: 1 }}>
        {navItems.map(({ label, href }) => {
          const active = pathname === href || (pathname === "/" && href === "/${defaultRoute}");
          return (
            <Link key={href} href={href} style={{ textDecoration: "none" }}>
              <div style={{
                display: "flex", alignItems: "center", gap: 8,
                padding: "5px 8px", borderRadius: 6, fontSize: 13,
                color: active ? "#e0e0f0" : "#666",
                background: active ? "var(--surface-active)" : "transparent",
                cursor: "pointer", userSelect: "none",
                transition: "background 0.1s, color 0.1s",
              }}
              onMouseEnter={e => { if (!active) { (e.currentTarget as HTMLElement).style.background = "#141418"; (e.currentTarget as HTMLElement).style.color = "#ccc"; }}}
              onMouseLeave={e => { if (!active) { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = "#666"; }}}
              >
                <span style={{ width: 15, height: 15, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, opacity: active ? 1 : 0.65 }}>
                  {icons[href]}
                </span>
                {label}
              </div>
            </Link>
          );
        })}
      </nav>
      <div style={{ padding: "10px 14px", borderTop: "1px solid #1a1a22", flexShrink: 0 }}>
        <div style={{
          width: 28, height: 28, borderRadius: "50%", background: "#162040",
          color: "${accent}", display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 11, fontWeight: 700, cursor: "pointer",
        }}>${userInitial}</div>
      </div>
    </aside>
  );
}
`);

// ─── PlaceholderPage component ────────────────────
write("components/PlaceholderPage.tsx", `export default function PlaceholderPage({ title, desc, icon }: { title: string; desc: string; icon: string }) {
  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 40, textAlign: "center" }}>
      <div style={{ fontSize: 40, marginBottom: 16 }}>{icon}</div>
      <div style={{ fontSize: 16, fontWeight: 600, color: "var(--text-primary)", marginBottom: 8 }}>{title}</div>
      <div style={{ fontSize: 13, color: "#555", maxWidth: 360, lineHeight: 1.6, marginBottom: 20 }}>{desc}</div>
      <div style={{ background: "var(--surface)", border: "1px solid #26262e", borderRadius: 8, padding: "6px 16px", fontSize: 12, color: "#444" }}>Coming soon</div>
    </div>
  );
}
`);

// ─── API routes ───────────────────────────────────

// We need WORKSPACE_PATH to point to the workspace root (parent of data/)
const workspacePath = "process.env.WORKSPACE_PATH || " + json(path.resolve(outputDir, ".."));

// Tasks API
write("app/api/tasks/route.ts", `import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const DATA_FILE = path.join(${workspacePath}, "data/tasks.json");

function read() { return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8")); }
function save(d: unknown) { fs.writeFileSync(DATA_FILE, JSON.stringify(d, null, 2)); }

export async function GET() {
  try { return NextResponse.json(read()); }
  catch { return NextResponse.json({ error: "Failed to read tasks" }, { status: 500 }); }
}
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = read();
    const task = { id: "t" + Date.now(), title: body.title, description: body.description || "", status: body.status || "backlog", project: body.project || null, assignee: body.assignee || "${defaultAssignee}", priority: body.priority || "medium", tags: body.tags || [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), completedAt: null };
    data.tasks.push(task);
    save(data);
    return NextResponse.json(task, { status: 201 });
  } catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const data = read();
    const idx = data.tasks.findIndex((t: { id: string }) => t.id === body.id);
    if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
    data.tasks[idx] = { ...data.tasks[idx], ...body, updatedAt: new Date().toISOString() };
    if (body.status === "done") data.tasks[idx].completedAt = new Date().toISOString();
    save(data);
    return NextResponse.json(data.tasks[idx]);
  } catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
export async function DELETE(req: NextRequest) {
  try {
    const { id } = await req.json();
    const data = read();
    data.tasks = data.tasks.filter((t: { id: string }) => t.id !== id);
    save(data);
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
`);

// Activity API
write("app/api/activity/route.ts", `import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const DATA_FILE = path.join(${workspacePath}, "data/activity.json");

function read() { return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8")); }
function save(d: unknown) { fs.writeFileSync(DATA_FILE, JSON.stringify(d, null, 2)); }

export async function GET() {
  try { return NextResponse.json(read()); }
  catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = read();
    const entry = { id: "a" + Date.now(), agent: body.agent, icon: body.icon, iconStyle: body.iconStyle || "default", description: body.description, timestamp: new Date().toISOString() };
    data.entries.unshift(entry);
    if (data.entries.length > 100) data.entries = data.entries.slice(0, 100);
    save(data);
    return NextResponse.json(entry, { status: 201 });
  } catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
`);

// Memory API
write("app/api/memory/route.ts", `import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const WORKSPACE = ${workspacePath};

export async function GET() {
  try {
    let longTerm = "";
    const memPath = path.join(WORKSPACE, "MEMORY.md");
    if (fs.existsSync(memPath)) longTerm = fs.readFileSync(memPath, "utf-8");
    const memDir = path.join(WORKSPACE, "memory");
    const daily: { date: string; content: string }[] = [];
    if (fs.existsSync(memDir)) {
      const files = fs.readdirSync(memDir).filter(f => f.match(/^\\d{4}-\\d{2}-\\d{2}\\.md$/)).sort().reverse().slice(0, 14);
      for (const file of files) {
        daily.push({ date: file.replace(".md", ""), content: fs.readFileSync(path.join(memDir, file), "utf-8") });
      }
    }
    return NextResponse.json({ longTerm, daily });
  } catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
`);

// Docs API
write("app/api/docs/route.ts", `import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const DATA_FILE = path.join(${workspacePath}, "data/docs.json");

function read() { if (!fs.existsSync(DATA_FILE)) return { docs: [] }; return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8")); }
function save(d: unknown) { fs.writeFileSync(DATA_FILE, JSON.stringify(d, null, 2)); }

export async function GET() {
  try { return NextResponse.json(read()); }
  catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = read();
    const doc = { id: "d" + Date.now(), title: body.title, type: body.type || "Other", content: body.content || "", preview: body.preview || (body.content || "").slice(0, 120), project: body.project || null, tags: body.tags || [], createdAt: new Date().toISOString() };
    data.docs.unshift(doc);
    save(data);
    return NextResponse.json(doc, { status: 201 });
  } catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
`);

// Projects API
write("app/api/projects/route.ts", `import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const DATA_FILE = path.join(${workspacePath}, "data/projects.json");

function read() { if (!fs.existsSync(DATA_FILE)) return { projects: [] }; return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8")); }
function save(d: unknown) { fs.writeFileSync(DATA_FILE, JSON.stringify(d, null, 2)); }

export async function GET() {
  try { return NextResponse.json(read()); }
  catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const data = read();
    const proj = { id: "p" + Date.now(), name: body.name, description: body.description || "", color: body.color || "${accent}", progress: body.progress || 0, status: body.status || "active", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    data.projects.push(proj);
    save(data);
    return NextResponse.json(proj, { status: 201 });
  } catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const data = read();
    const idx = data.projects.findIndex((p: { id: string }) => p.id === body.id);
    if (idx === -1) return NextResponse.json({ error: "Not found" }, { status: 404 });
    data.projects[idx] = { ...data.projects[idx], ...body, updatedAt: new Date().toISOString() };
    save(data);
    return NextResponse.json(data.projects[idx]);
  } catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
`);

// Team API
write("app/api/team/route.ts", `import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const DATA_FILE = path.join(${workspacePath}, "data/team.json");

function read() { return JSON.parse(fs.readFileSync(DATA_FILE, "utf-8")); }
function save(d: unknown) { fs.writeFileSync(DATA_FILE, JSON.stringify(d, null, 2)); }

export async function GET() {
  try { return NextResponse.json(read()); }
  catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const data = read();
    if (body.mission !== undefined) data.mission = body.mission;
    if (body.agents) data.agents = body.agents;
    save(data);
    return NextResponse.json(data);
  } catch { return NextResponse.json({ error: "Failed" }, { status: 500 }); }
}
`);

// Crons API
write("app/api/crons/route.ts", `import { NextResponse } from "next/server";
import { execSync } from "child_process";

export async function GET() {
  try {
    const raw = execSync("openclaw cron list --json 2>/dev/null || echo '{\\"jobs\\":[]}'", { encoding: "utf-8", timeout: 5000 });
    return NextResponse.json(JSON.parse(raw));
  } catch { return NextResponse.json({ jobs: [] }); }
}
`);

// ─── Seed data files ──────────────────────────────
const dataDir = path.join(outputDir, "..", "data");
fs.mkdirSync(dataDir, { recursive: true });

// Only seed if files don't exist (don't overwrite user data)
function seedIfMissing(file: string, data: unknown) {
  const full = path.join(dataDir, file);
  if (!fs.existsSync(full)) {
    fs.writeFileSync(full, JSON.stringify(data, null, 2));
    console.log(`  📄 Seeded ${file}`);
  } else {
    console.log(`  ⏭️  ${file} already exists, skipping`);
  }
}

seedIfMissing("tasks.json", { tasks: [] });
seedIfMissing("activity.json", { entries: [] });
seedIfMissing("docs.json", { docs: [] });
seedIfMissing("projects.json", {
  projects: (config.projects || []).map((p, i) => ({
    id: `p${i + 1}`,
    name: p.name,
    description: p.description,
    color: p.color,
    progress: 0,
    status: p.status || "active",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  })),
});
seedIfMissing("team.json", {
  mission: config.mission || null,
  agents: config.agents.map(a => ({
    id: a.id,
    name: a.name,
    role: a.role,
    description: a.description || "",
    icon: a.icon,
    color: a.color,
    status: "online",
    isMain: a.isMain || false,
    reportsTo: a.isMain ? null : config.agents.find(x => x.isMain)?.id || null,
    model: a.model || null,
    device: a.device || null,
  })),
});

// ─── Generate screen pages ────────────────────────

// Helper: generate agent icon styles lookup for task/activity pages
const agentIconStyles = config.agents.map(a => ({
  id: a.id,
  name: a.name,
  icon: a.icon,
  color: a.color,
  bg: hexToDarkBg(a.color),
}));

function hexToDarkBg(hex: string): string {
  const r = Math.floor(parseInt(hex.slice(1, 3), 16) * 0.15);
  const g = Math.floor(parseInt(hex.slice(3, 5), 16) * 0.15);
  const b = Math.floor(parseInt(hex.slice(5, 7), 16) * 0.15);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

// Assignee list for task modal
const assigneeOptions = [
  { id: config.user.initial, label: `${config.user.name} (${config.user.initial})` },
  ...config.agents.map(a => ({ id: a.icon.length === 1 ? a.icon : a.id[0].toUpperCase(), label: `${a.name} (${a.icon})` })),
];

// Write each core screen
if (config.screens.core.includes("tasks")) {
  generateTasksPage();
}
if (config.screens.core.includes("calendar")) {
  generateCalendarPage();
}
if (config.screens.core.includes("memory")) {
  generateMemoryPage();
}
if (config.screens.core.includes("docs")) {
  generateDocsPage();
}
if (config.screens.core.includes("projects")) {
  generateProjectsPage();
}
if (config.screens.core.includes("team")) {
  generateTeamPage();
}
if ((config.screens.optional || []).includes("office")) {
  generateOfficePage();
}

// Generate custom screens as placeholders
for (const s of config.screens.custom || []) {
  write(`app/${s.id}/page.tsx`, `import PlaceholderPage from "@/components/PlaceholderPage";
export default function Page() {
  return <PlaceholderPage title="${esc(s.label)}" desc="${esc(s.description)}" icon="🔧" />;
}
`);
  console.log(`  🔧 Generated placeholder: /${s.id}`);
}

// ─── Heartbeat config ─────────────────────────────
if (config.heartbeat) {
  const lines: string[] = ["# HEARTBEAT.md — Mission Control Integration", ""];
  if (config.heartbeat.checkTaskBoard) {
    lines.push("- Check Mission Control task board (http://localhost:3000/api/tasks) for tasks assigned to me in Backlog");
    lines.push("- If found, pick the highest priority one and execute it");
  }
  if (config.heartbeat.logActivity) {
    lines.push("- Log all activity to the Live Activity feed (POST http://localhost:3000/api/activity)");
    lines.push("- Move tasks through the pipeline as work progresses (PATCH http://localhost:3000/api/tasks)");
  }
  for (const check of config.heartbeat.customChecks || []) {
    lines.push(`- ${check}`);
  }
  const hbPath = path.join(outputDir, "..", "HEARTBEAT.md");
  fs.writeFileSync(hbPath, lines.join("\n") + "\n");
  console.log("  📋 Updated HEARTBEAT.md");
}

// ─── Helper scripts ───────────────────────────────
const scriptsDir = path.join(outputDir, "..", "scripts");
fs.mkdirSync(scriptsDir, { recursive: true });

fs.writeFileSync(path.join(scriptsDir, "mc-log-activity.sh"), `#!/bin/bash
# Usage: mc-log-activity.sh "AgentName" "Icon" "iconStyle" "Description"
AGENT="\${1:-Watson}" ICON="\${2:-W}" STYLE="\${3:-default}" DESC="\${4:-Did something}"
curl -s -X POST http://localhost:3000/api/activity -H "Content-Type: application/json" -d "{\\"agent\\":\\"\$AGENT\\",\\"icon\\":\\"\$ICON\\",\\"iconStyle\\":\\"\$STYLE\\",\\"description\\":\\"\$DESC\\"}" > /dev/null
`);

fs.writeFileSync(path.join(scriptsDir, "mc-add-task.sh"), `#!/bin/bash
# Usage: mc-add-task.sh "Title" "project" "assignee" "status"
TITLE="\${1:-New task}" PROJECT="\${2:-}" ASSIGNEE="\${3:-${defaultAssignee}}" STATUS="\${4:-backlog}"
curl -s -X POST http://localhost:3000/api/tasks -H "Content-Type: application/json" -d "{\\"title\\":\\"\$TITLE\\",\\"project\\":\\"\$PROJECT\\",\\"assignee\\":\\"\$ASSIGNEE\\",\\"status\\":\\"\$STATUS\\"}" > /dev/null
`);

fs.chmodSync(path.join(scriptsDir, "mc-log-activity.sh"), "755");
fs.chmodSync(path.join(scriptsDir, "mc-add-task.sh"), "755");
console.log("  🛠️  Generated helper scripts");

console.log(`\n✅ ${appName} generated in ${outputDir}`);
console.log(`\nNext steps:`);
console.log(`  cd ${outputDir}`);
console.log(`  npm install`);
console.log(`  npm run dev`);

// ─── Page generators ──────────────────────────────

function generateTasksPage() {
  const colDefs = enableRecurring
    ? [{ id: "recurring", label: "Recurring", dotColor: accent, order: 0 }, ...columns]
    : columns;

  write("app/tasks/page.tsx", `"use client";
import { useState, useEffect, useCallback } from "react";

type Status = ${colDefs.map(c => `"${c.id}"`).join(" | ")};
interface Task { id: string; title: string; description: string; status: Status; project: string | null; assignee: string; priority: string; tags: string[]; createdAt: string; updatedAt: string; completedAt: string | null; }
interface ActivityEntry { id: string; agent: string; icon: string; iconStyle: string; description: string; timestamp: string; }

const COLUMNS = ${json(colDefs.sort((a, b) => a.order - b.order))};
const AGENT_STYLES: Record<string, { bg: string; color: string }> = { ${agentIconStyles.map(a => `"${a.id}": { bg: "${a.bg}", color: "${a.color}" }`).join(", ")}, default: { bg: "#1a1a22", color: "#888" } };
const ASSIGNEES = ${json(assigneeOptions)};

function relTime(ts: string) {
  const s = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return m + "m ago";
  const h = Math.floor(m / 60);
  if (h < 24) return h + "h ago";
  return Math.floor(h / 24) + "d ago";
}

function Tag({ label }: { label: string }) {
  return <span style={{ fontSize: 10, fontWeight: 500, padding: "2px 7px", borderRadius: 4, background: "#1a1a22", color: "#888", whiteSpace: "nowrap" }}>{label}</span>;
}

function Avatar({ id }: { id: string }) {
  return (
    <div style={{ width: 20, height: 20, borderRadius: "50%", background: "#162040", color: "${accent}", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, flexShrink: 0, marginLeft: "auto" }}>
      {id}
    </div>
  );
}

function Card({ task, dotColor, onMove }: { task: Task; dotColor: string; onMove: (id: string, status: Status) => void }) {
  const [hovered, setHovered] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => { setHovered(false); setMenuOpen(false); }}
      style={{ background: hovered ? "var(--surface-hover)" : "var(--surface)", border: "1px solid " + (hovered ? "#2c2c3e" : "var(--border-subtle)"), borderRadius: 8, padding: "9px 11px", cursor: "pointer", transition: "background 0.12s", position: "relative" }}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
        <div onClick={() => setMenuOpen(!menuOpen)} style={{ width: 6, height: 6, borderRadius: "50%", background: dotColor, marginTop: 4, flexShrink: 0, cursor: "pointer" }} title="Move" />
        <div style={{ fontSize: 12.5, fontWeight: 500, color: "#d8d8e8", lineHeight: 1.4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>{task.title}</div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 7 }}>
        {task.project && <Tag label={task.project} />}
        <Avatar id={task.assignee} />
        <span style={{ fontSize: 10, color: "var(--text-muted)", whiteSpace: "nowrap" }}>{relTime(task.updatedAt)}</span>
      </div>
      {menuOpen && (
        <div style={{ position: "absolute", top: 28, left: 8, background: "#1a1a24", border: "1px solid #2a2a36", borderRadius: 7, zIndex: 50, padding: "4px 0", minWidth: 130, boxShadow: "0 4px 20px rgba(0,0,0,0.5)" }}>
          {COLUMNS.filter(c => c.id !== task.status).map(c => (
            <div key={c.id} onClick={() => { onMove(task.id, c.id as Status); setMenuOpen(false); }}
              style={{ padding: "6px 12px", fontSize: 12, color: "#aaa", cursor: "pointer" }}
              onMouseEnter={e => (e.currentTarget.style.background = "#222230")}
              onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
              → {c.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NewTaskModal({ onClose, onSave, defaultStatus }: { onClose: () => void; onSave: (t: Partial<Task>) => void; defaultStatus: string }) {
  const [title, setTitle] = useState("");
  const [project, setProject] = useState("");
  const [assignee, setAssignee] = useState("${defaultAssignee}");
  const [status, setStatus] = useState(defaultStatus);
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center" }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ background: "var(--surface)", border: "1px solid #2a2a36", borderRadius: 10, padding: 24, width: 420, boxShadow: "0 8px 40px rgba(0,0,0,0.7)" }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", marginBottom: 16 }}>New Task</div>
        <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Task title…" autoFocus style={{ width: "100%", background: "#111118", border: "1px solid #2a2a36", borderRadius: 6, padding: "8px 12px", fontSize: 13, color: "var(--text-primary)", outline: "none", marginBottom: 10 }} />
        <input value={project} onChange={e => setProject(e.target.value)} placeholder="Project (optional)" style={{ width: "100%", background: "#111118", border: "1px solid #2a2a36", borderRadius: 6, padding: "8px 12px", fontSize: 13, color: "var(--text-primary)", outline: "none", marginBottom: 10 }} />
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <select value={assignee} onChange={e => setAssignee(e.target.value)} style={{ flex: 1, background: "#111118", border: "1px solid #2a2a36", borderRadius: 6, padding: "7px 10px", fontSize: 12, color: "#aaa" }}>
            {ASSIGNEES.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
          <select value={status} onChange={e => setStatus(e.target.value)} style={{ flex: 1, background: "#111118", border: "1px solid #2a2a36", borderRadius: 6, padding: "7px 10px", fontSize: 12, color: "#aaa" }}>
            {COLUMNS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button onClick={onClose} style={{ background: "none", border: "1px solid #26262e", borderRadius: 6, padding: "6px 14px", fontSize: 12, color: "#666", cursor: "pointer" }}>Cancel</button>
          <button onClick={() => { if (title.trim()) { onSave({ title, project: project || null, assignee, status: status as Status }); onClose(); }}} style={{ background: "${accent}", border: "none", borderRadius: 6, padding: "6px 14px", fontSize: 12, color: "#fff", cursor: "pointer", fontWeight: 500 }}>Create</button>
        </div>
      </div>
    </div>
  );
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newStatus, setNewStatus] = useState("backlog");

  const fetchAll = useCallback(async () => {
    const [t, a] = await Promise.all([fetch("/api/tasks"), fetch("/api/activity")]);
    const td = await t.json(); const ad = await a.json();
    setTasks(td.tasks || []); setActivity(ad.entries || []); setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); const i = setInterval(fetchAll, 10000); return () => clearInterval(i); }, [fetchAll]);

  const moveTask = async (id: string, status: Status) => {
    await fetch("/api/tasks", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
    fetchAll();
  };
  const createTask = async (data: Partial<Task>) => {
    await fetch("/api/tasks", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    fetchAll();
  };

  const col = (id: string) => tasks.filter(t => t.status === id);
  const doneCount = col("done").length;
  const stats = { inProgress: col("in-progress").length, total: tasks.length, completion: tasks.length > 0 ? Math.round(doneCount / tasks.length * 100) : 0 };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      {showModal && <NewTaskModal onClose={() => setShowModal(false)} onSave={createTask} defaultStatus={newStatus} />}
      <div style={{ padding: "16px 20px 0", flexShrink: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: "#f0f0f8", marginBottom: 10 }}>Tasks</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {["🔵 " + stats.inProgress + " In progress", "📋 " + stats.total + " Total", "✅ " + stats.completion + "% Completion"].map(p => (
            <div key={p} style={{ background: "var(--surface)", border: "1px solid #22222c", borderRadius: 100, padding: "3px 11px", fontSize: 11.5, color: "#888" }}>{p}</div>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "10px 20px", flexShrink: 0, borderBottom: "1px solid var(--border)" }}>
        <button onClick={() => { setNewStatus("backlog"); setShowModal(true); }} style={{ display: "flex", alignItems: "center", gap: 5, background: "${accent}", color: "#fff", border: "none", borderRadius: 6, padding: "0 12px", height: 28, fontSize: 12, fontWeight: 500, cursor: "pointer" }}>
          <span style={{ fontSize: 15, lineHeight: 1 }}>+</span> New task
        </button>
        {loading && <span style={{ fontSize: 11, color: "#444" }}>Loading…</span>}
      </div>
      <div style={{ flex: 1, overflowX: "auto", overflowY: "hidden", padding: "14px 20px 12px", display: "flex", gap: 10 }}>
        {COLUMNS.map(c => (
          <div key={c.id} style={{ flexShrink: 0, width: 252, display: "flex", flexDirection: "column", maxHeight: "100%" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 2px 8px", flexShrink: 0 }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: c.dotColor }} />
              <span style={{ fontSize: 11, fontWeight: 600, color: "#666", textTransform: "uppercase", letterSpacing: "0.06em", flex: 1 }}>{c.label}</span>
              {col(c.id).length > 0 && <span style={{ fontSize: 11, color: "#444" }}>{col(c.id).length}</span>}
              <button onClick={() => { setNewStatus(c.id); setShowModal(true); }} style={{ width: 18, height: 18, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 4, fontSize: 15, color: "#3a3a4e", cursor: "pointer", border: "none", background: "none" }}>+</button>
            </div>
            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 5 }}>
              {col(c.id).length === 0
                ? <div style={{ padding: "18px 10px", textAlign: "center", color: "#333", fontSize: 12, border: "1px dashed #1e1e28", borderRadius: 8 }}>No tasks</div>
                : col(c.id).map(t => <Card key={t.id} task={t} dotColor={c.dotColor} onMove={moveTask} />)}
            </div>
          </div>
        ))}
        <div style={{ minWidth: 295, flexShrink: 0 }} />
      </div>
      {/* Live Activity */}
      <div style={{ position: "absolute", right: 16, top: 14, bottom: 12, width: 275, background: "#111118", border: "1px solid #1e1e2a", borderRadius: 10, display: "flex", flexDirection: "column", overflow: "hidden", zIndex: 10, boxShadow: "0 4px 30px rgba(0,0,0,0.5)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, padding: "11px 13px", borderBottom: "1px solid #1a1a24", fontSize: 11, fontWeight: 600, color: "#666", textTransform: "uppercase", letterSpacing: "0.07em", flexShrink: 0 }}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#22c55e", animation: "blink 2s ease-in-out infinite" }} />
          Live Activity
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "4px 0" }}>
          {activity.length === 0 && <div style={{ padding: "20px 14px", fontSize: 12, color: "#333", textAlign: "center" }}>No activity yet</div>}
          {activity.map(e => {
            const s = AGENT_STYLES[e.iconStyle] || AGENT_STYLES.default;
            return (
              <div key={e.id} style={{ display: "flex", gap: 9, padding: "9px 13px", borderBottom: "1px solid #161620" }}>
                <div style={{ width: 28, height: 28, borderRadius: 7, background: s.bg, color: s.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: e.icon.length === 1 ? 12 : 14, fontWeight: 700, flexShrink: 0 }}>{e.icon}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#ccc", marginBottom: 3 }}>{e.agent}</div>
                  <div style={{ fontSize: 11, color: "#555", lineHeight: 1.45 }}>{e.description}</div>
                  <div style={{ fontSize: 10, color: "#363644", marginTop: 4 }}>{relTime(e.timestamp)}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
`);
  console.log("  ✅ Generated /tasks");
}

function generateCalendarPage() {
  write("app/calendar/page.tsx", `"use client";
import { useEffect, useState } from "react";

interface CronJob { id: string; name?: string; schedule?: { kind: string; expr?: string; everyMs?: number; at?: string }; enabled: boolean; payload?: { kind: string; text?: string; message?: string }; }

const days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

function buildGrid(y: number, m: number) {
  const first = new Date(y, m, 1).getDay();
  const count = new Date(y, m + 1, 0).getDate();
  const cells: (number|null)[] = Array(first).fill(null);
  for (let d = 1; d <= count; d++) cells.push(d);
  while (cells.length % 7) cells.push(null);
  return cells;
}

function desc(j: CronJob) {
  const s = j.schedule;
  if (!s) return "Unknown";
  if (s.kind === "cron") return "Cron: " + s.expr;
  if (s.kind === "every" && s.everyMs) { const m = s.everyMs/60000; return m < 60 ? "Every " + m + "m" : "Every " + (m/60) + "h"; }
  if (s.kind === "at") return "Once at " + (s.at ? new Date(s.at).toLocaleString() : "?");
  return JSON.stringify(s);
}
function name(j: CronJob) { return j.name || j.payload?.text?.slice(0,50) || j.payload?.message?.slice(0,50) || j.id; }

export default function CalendarPage() {
  const [jobs, setJobs] = useState<CronJob[]>([]);
  const [loading, setLoading] = useState(true);
  const now = new Date();
  const [vY, setVY] = useState(now.getFullYear());
  const [vM, setVM] = useState(now.getMonth());
  const today = now.getDate();

  useEffect(() => { fetch("/api/crons").then(r => r.json()).then(d => { setJobs(d.jobs || []); setLoading(false); }).catch(() => setLoading(false)); }, []);

  const grid = buildGrid(vY, vM);
  const monthName = new Date(vY, vM, 1).toLocaleString("default", { month: "long", year: "numeric" });
  const prev = () => { if (vM === 0) { setVY(y=>y-1); setVM(11); } else setVM(m=>m-1); };
  const next = () => { if (vM === 11) { setVY(y=>y+1); setVM(0); } else setVM(m=>m+1); };

  return (
    <div style={{ height: "100%", overflowY: "auto", padding: "20px 24px" }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: "#f0f0f8", marginBottom: 4 }}>Calendar</div>
      <div style={{ fontSize: 12, color: "#555", marginBottom: 16 }}>Live cron jobs and scheduled tasks</div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
        <button onClick={prev} style={{ background: "none", border: "1px solid #26262e", borderRadius: 6, color: "#888", padding: "3px 10px", cursor: "pointer", fontSize: 12 }}>‹</button>
        <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>{monthName}</span>
        <button onClick={next} style={{ background: "none", border: "1px solid #26262e", borderRadius: 6, color: "#888", padding: "3px 10px", cursor: "pointer", fontSize: 12 }}>›</button>
      </div>
      <div style={{ background: "var(--surface)", border: "1px solid var(--border-subtle)", borderRadius: 10, overflow: "hidden", marginBottom: 24 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderBottom: "1px solid var(--border)" }}>
          {days.map(d => <div key={d} style={{ padding: "8px 0", textAlign: "center", fontSize: 11, fontWeight: 600, color: "#444", textTransform: "uppercase" }}>{d}</div>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)" }}>
          {grid.map((day, i) => {
            const isToday = day === today && vM === now.getMonth() && vY === now.getFullYear();
            return <div key={i} style={{ minHeight: 64, padding: "7px 9px", borderRight: i%7!==6?"1px solid #1a1a22":"none", borderBottom: i<grid.length-7?"1px solid #1a1a22":"none", background: isToday?"#0d1a3a":"transparent" }}>
              {day && <div style={{ fontSize: 12, fontWeight: isToday?700:400, color: isToday?"${accent}":"#555" }}>{day}</div>}
            </div>;
          })}
        </div>
      </div>
      <div style={{ fontSize: 11, fontWeight: 600, color: "#555", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 10 }}>
        Active Cron Jobs {!loading && "(" + jobs.filter(j=>j.enabled).length + ")"}
      </div>
      {loading && <div style={{ color: "#444", fontSize: 13 }}>Loading…</div>}
      {!loading && jobs.length === 0 && (
        <div style={{ background: "var(--surface)", border: "1px dashed #26262e", borderRadius: 8, padding: 28, textAlign: "center" }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>📅</div>
          <div style={{ fontSize: 13, color: "#555", marginBottom: 12 }}>No scheduled tasks yet.</div>
          <div style={{ fontSize: 11, color: "#3a3a4e" }}>Ask your agent to schedule something and it will appear here.</div>
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {jobs.filter(j=>j.enabled).map(j => (
          <div key={j.id} style={{ background: "var(--surface)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: "12px 14px", display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#22c55e" }} />
            <div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 500, color: "#d8d8e8" }}>{name(j)}</div><div style={{ fontSize: 11, color: "#555", marginTop: 2 }}>{desc(j)}</div></div>
            <div style={{ fontSize: 10, color: "#3a3a4e", background: "#111118", border: "1px solid var(--border)", borderRadius: 4, padding: "3px 8px" }}>{j.schedule?.kind}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
`);
  console.log("  ✅ Generated /calendar");
}

function generateMemoryPage() {
  write("app/memory/page.tsx", `"use client";
import { useEffect, useState } from "react";

interface DailyEntry { date: string; content: string; }
interface MemoryData { longTerm: string; daily: DailyEntry[]; }

function relLabel(date: string) {
  const today = new Date().toISOString().slice(0,10);
  const yesterday = new Date(Date.now()-86400000).toISOString().slice(0,10);
  if (date === today) return "Today";
  if (date === yesterday) return "Yesterday";
  return date;
}

export default function MemoryPage() {
  const [data, setData] = useState<MemoryData|null>(null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string[]>([]);

  useEffect(() => {
    fetch("/api/memory").then(r=>r.json()).then(d => {
      setData(d);
      if (d.daily?.length > 0) setOpen([d.daily[0].date]);
    });
  }, []);

  const toggle = (d: string) => setOpen(p => p.includes(d) ? p.filter(x=>x!==d) : [...p, d]);
  const filtered = data?.daily.filter(d => !search || d.content.toLowerCase().includes(search.toLowerCase()) || d.date.includes(search)) || [];
  const ltLines = (data?.longTerm||"").split("\\n").filter(l => l.trim() && !l.startsWith("#")).filter(l => !search || l.toLowerCase().includes(search.toLowerCase()));

  return (
    <div style={{ height: "100%", overflowY: "auto", padding: "20px 24px" }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: "#f0f0f8", marginBottom: 4 }}>Memory</div>
      <div style={{ fontSize: 12, color: "#555", marginBottom: 16 }}>Everything your agent remembers</div>
      <div style={{ display: "flex", alignItems: "center", gap: 7, background: "var(--surface)", border: "1px solid #26262e", borderRadius: 7, padding: "0 12px", height: 32, marginBottom: 20 }}>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><circle cx="7" cy="7" r="5.5" stroke="#555" strokeWidth="1.5"/><path d="M11 11L14 14" stroke="#555" strokeWidth="1.5" strokeLinecap="round"/></svg>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search memories…" style={{ background: "none", border: "none", outline: "none", fontSize: 12, color: "#ccc", flex: 1 }} />
      </div>
      {!data && <div style={{ color: "#444", fontSize: 13 }}>Loading…</div>}
      {data && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, alignItems: "start" }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#555", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 10 }}>Daily Memories ({filtered.length})</div>
            {filtered.length === 0 && <div style={{ background: "var(--surface)", border: "1px dashed #26262e", borderRadius: 8, padding: 20, textAlign: "center", fontSize: 12, color: "#444" }}>No memory files found yet.</div>}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {filtered.map(d => (
                <div key={d.date} style={{ background: "var(--surface)", border: "1px solid var(--border-subtle)", borderRadius: 8, overflow: "hidden" }}>
                  <div onClick={()=>toggle(d.date)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", cursor: "pointer", fontSize: 13 }}>
                    <span style={{ fontWeight: 500, color: "#d8d8e8" }}>{relLabel(d.date)}</span>
                    <span style={{ fontSize: 11, color: "#444" }}>{open.includes(d.date)?"▲":"▼"}</span>
                  </div>
                  {open.includes(d.date) && <div style={{ borderTop: "1px solid #1a1a22", padding: "10px 14px" }}>
                    {d.content.trim() ? <pre style={{ fontSize: 12, color: "#777", lineHeight: 1.65, whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{d.content}</pre> : <div style={{ fontSize: 12, color: "#444" }}>Empty.</div>}
                  </div>}
                </div>
              ))}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: "#555", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 10 }}>Long-term Memory</div>
            <div style={{ background: "var(--surface)", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: "14px 16px" }}>
              {ltLines.length === 0 ? <div style={{ fontSize: 12, color: "#444" }}>MEMORY.md is empty. Your agent will populate it over time.</div>
                : ltLines.map((l,i) => <div key={i} style={{ fontSize: 12, color: "#888", lineHeight: 1.7, display: "flex", gap: 8 }}><span style={{ color: "#333" }}>•</span><span>{l.replace(/^[-*]\\s*/,"")}</span></div>)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
`);
  console.log("  ✅ Generated /memory");
}

function generateDocsPage() {
  write("app/docs/page.tsx", `"use client";
import { useState, useEffect } from "react";

interface Doc { id: string; title: string; type: string; content: string; preview: string; project: string|null; createdAt: string; }

const TYPE_COLORS: Record<string, { text: string; bg: string }> = ${json(Object.fromEntries(docTypes.map(d => [d.name, { text: d.color, bg: d.bg }])))};
const FILTERS = ["All", ${docTypes.map(d => `"${d.name}"`).join(", ")}];

function relTime(ts: string) {
  const d = Math.floor((Date.now()-new Date(ts).getTime())/86400000);
  if (d===0) return "Today"; if (d===1) return "Yesterday"; if (d<7) return d+"d ago"; return Math.floor(d/7)+"w ago";
}

export default function DocsPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState("All");
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<string|null>(null);

  useEffect(() => { fetch("/api/docs").then(r=>r.json()).then(d => { setDocs(d.docs||[]); setLoading(false); }); }, []);

  const filtered = docs.filter(d => (active==="All"||d.type===active) && (!search||d.title.toLowerCase().includes(search.toLowerCase())||d.preview.toLowerCase().includes(search.toLowerCase())));

  return (
    <div style={{ height: "100%", overflowY: "auto", padding: "20px 24px" }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: "#f0f0f8", marginBottom: 4 }}>Docs</div>
      <div style={{ fontSize: 12, color: "#555", marginBottom: 16 }}>All documents your agent has created</div>
      <div style={{ display: "flex", alignItems: "center", gap: 7, background: "var(--surface)", border: "1px solid #26262e", borderRadius: 7, padding: "0 12px", height: 32, marginBottom: 14 }}>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><circle cx="7" cy="7" r="5.5" stroke="#555" strokeWidth="1.5"/><path d="M11 11L14 14" stroke="#555" strokeWidth="1.5" strokeLinecap="round"/></svg>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search documents…" style={{ background: "none", border: "none", outline: "none", fontSize: 12, color: "#ccc", flex: 1 }} />
      </div>
      <div style={{ display: "flex", gap: 6, marginBottom: 18, flexWrap: "wrap" }}>
        {FILTERS.map(f => <button key={f} onClick={()=>setActive(f)} style={{ background: active===f?"var(--surface-active)":"var(--surface)", border: "1px solid "+(active===f?"#2c2c3e":"#26262e"), borderRadius: 6, padding: "4px 12px", fontSize: 12, color: active===f?"var(--text-primary)":"#666", cursor: "pointer" }}>{f}</button>)}
      </div>
      {loading && <div style={{ color: "#444", fontSize: 13 }}>Loading…</div>}
      {!loading && filtered.length===0 && <div style={{ background: "var(--surface)", border: "1px dashed #26262e", borderRadius: 8, padding: 28, textAlign: "center" }}><div style={{ fontSize: 24, marginBottom: 8 }}>📄</div><div style={{ fontSize: 13, color: "#555" }}>No documents yet.</div></div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}>
        {filtered.map(doc => {
          const c = TYPE_COLORS[doc.type] || { text: "#888", bg: "#1a1a22" };
          const open = expanded === doc.id;
          return (
            <div key={doc.id} onClick={()=>setExpanded(open?null:doc.id)} style={{ background: "var(--surface)", border: "1px solid "+(open?"#2c2c3e":"var(--border-subtle)"), borderRadius: 10, padding: "16px 18px", cursor: "pointer", transition: "border-color 0.12s" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 8 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", flex: 1, paddingRight: 8 }}>{doc.title}</div>
                <span style={{ fontSize: 10, fontWeight: 500, padding: "2px 7px", borderRadius: 4, background: c.bg, color: c.text, flexShrink: 0 }}>{doc.type}</span>
              </div>
              <div style={{ fontSize: 12, color: "#555", lineHeight: 1.55, marginBottom: 10 }}>{open?doc.content:doc.preview}</div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: 11, color: "#3a3a4e" }}>{relTime(doc.createdAt)}</span>
                <span style={{ fontSize: 11, color: "${accent}" }}>{open?"Collapse ↑":"Read →"}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
`);
  console.log("  ✅ Generated /docs");
}

function generateProjectsPage() {
  write("app/projects/page.tsx", `"use client";
import { useState, useEffect } from "react";

interface Project { id: string; name: string; description: string; color: string; progress: number; status: string; createdAt: string; updatedAt: string; }

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetch("/api/projects").then(r=>r.json()).then(d => { setProjects(d.projects||[]); setLoading(false); }); }, []);

  return (
    <div style={{ height: "100%", overflowY: "auto", padding: "20px 24px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 15, fontWeight: 600, color: "#f0f0f8" }}>Projects</div>
          <div style={{ fontSize: 12, color: "#555", marginTop: 2 }}>Your major ongoing initiatives</div>
        </div>
        <button style={{ display: "flex", alignItems: "center", gap: 5, background: "${accent}", color: "#fff", border: "none", borderRadius: 6, padding: "0 12px", height: 28, fontSize: 12, fontWeight: 500, cursor: "pointer" }}>+ New project</button>
      </div>
      {loading && <div style={{ color: "#444", fontSize: 13 }}>Loading…</div>}
      {!loading && projects.length === 0 && (
        <div style={{ background: "var(--surface)", border: "1px dashed #26262e", borderRadius: 8, padding: 28, textAlign: "center" }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>📁</div>
          <div style={{ fontSize: 13, color: "#555" }}>No projects yet. Tell your agent about what you're working on.</div>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
        {projects.map(p => (
          <div key={p.id} style={{ background: "var(--surface)", border: "1px solid var(--border-subtle)", borderRadius: 10, padding: "16px 18px", cursor: "pointer" }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", marginBottom: 4 }}>{p.name}</div>
            <div style={{ fontSize: 12, color: "#555", lineHeight: 1.5, marginBottom: 12 }}>{p.description}</div>
            <div style={{ height: 4, background: "#222228", borderRadius: 2, marginBottom: 8, overflow: "hidden" }}>
              <div style={{ height: "100%", width: p.progress + "%", background: p.color, borderRadius: 2 }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontSize: 11, color: p.color, fontWeight: 600 }}>{p.progress}%</span>
              <span style={{ fontSize: 11, color: "#444" }}>{p.status}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
`);
  console.log("  ✅ Generated /projects");
}

function generateTeamPage() {
  write("app/team/page.tsx", `"use client";
import { useEffect, useState } from "react";

interface Agent { id: string; name: string; role: string; description: string; icon: string; color: string; status: string; isMain: boolean; reportsTo: string|null; model: string|null; device: string|null; }
interface TeamData { mission: string|null; agents: Agent[]; }

export default function TeamPage() {
  const [data, setData] = useState<TeamData|null>(null);
  useEffect(() => { fetch("/api/team").then(r=>r.json()).then(setData); }, []);

  if (!data) return <div style={{ padding: 20, color: "#444" }}>Loading…</div>;

  const main = data.agents.find(a => a.isMain);
  const reports = data.agents.filter(a => !a.isMain);

  return (
    <div style={{ height: "100%", overflowY: "auto", padding: "20px 24px" }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: "#f0f0f8", marginBottom: 16 }}>Team</div>
      {/* Mission */}
      <div style={{ background: "${accent}15", border: "1px solid ${accent}40", borderRadius: 10, padding: "16px 20px", marginBottom: 24 }}>
        <div style={{ fontSize: 10, fontWeight: 600, color: "${accent}", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 8 }}>🎯 Mission Statement</div>
        {data.mission
          ? <div style={{ fontSize: 14, color: "#c0d0ff", lineHeight: 1.6, fontStyle: "italic" }}>"{data.mission}"</div>
          : <div style={{ fontSize: 13, color: "#555" }}>No mission set yet. Tell your agent what you're working toward.</div>
        }
      </div>
      <div style={{ fontSize: 11, fontWeight: 600, color: "#555", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 12 }}>Org Structure</div>
      {main && <AgentCard a={main} size="lg" />}
      {reports.length > 0 && (
        <div style={{ paddingLeft: 24, borderLeft: "2px solid var(--border)", marginLeft: 20, display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
          {reports.map(r => <AgentCard key={r.id} a={r} size="md" />)}
        </div>
      )}
    </div>
  );
}

function AgentCard({ a, size }: { a: { name: string; role: string; description: string; icon: string; color: string; status: string; model?: string|null; device?: string|null }; size: "lg"|"md" }) {
  const statusColor = a.status === "online" ? "#22c55e" : a.status === "idle" ? "#f97316" : "#555";
  return (
    <div style={{ background: "var(--surface)", border: "1px solid var(--border-subtle)", borderRadius: 10, padding: size==="lg"?"20px":"14px 16px", display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ width: size==="lg"?46:36, height: size==="lg"?46:36, borderRadius: 10, background: a.color+"20", color: a.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size==="lg"?20:16, fontWeight: 700 }}>{a.icon}</div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: size==="lg"?14:13, fontWeight: 600, color: "var(--text-primary)" }}>{a.name}</div>
        <div style={{ fontSize: 11, color: "#555" }}>{a.role}</div>
        {a.description && <div style={{ fontSize: 11, color: "#444", marginTop: 2 }}>{a.description}</div>}
        {(a.model || a.device) && <div style={{ fontSize: 10, color: "#333", marginTop: 2 }}>{[a.model, a.device].filter(Boolean).join(" · ")}</div>}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
        <div style={{ width: 6, height: 6, borderRadius: "50%", background: statusColor }} />
        <span style={{ fontSize: 10, color: statusColor }}>{a.status}</span>
      </div>
    </div>
  );
}
`);
  console.log("  ✅ Generated /team");
}

function generateOfficePage() {
  const agentsForOffice = config.agents.slice(0, 4); // max 4 in office view
  write("app/office/page.tsx", `"use client";
import { useEffect, useState } from "react";

const agents = ${json(agentsForOffice.map((a, i) => ({
    name: a.name, role: a.role, color: a.color, bg: hexToDarkBg(a.color),
    char: a.icon, status: i === 0 ? "working" : "idle",
    x: 120 + (i % 2) * 260, y: 120 + Math.floor(i / 2) * 140,
    deskX: 110 + (i % 2) * 260, deskY: 110 + Math.floor(i / 2) * 140,
  })))};

export default function OfficePage() {
  const [tick, setTick] = useState(0);
  useEffect(() => { const i = setInterval(() => setTick(t=>t+1), 800); return () => clearInterval(i); }, []);

  return (
    <div style={{ height: "100%", overflowY: "auto", padding: "20px 24px" }}>
      <div style={{ fontSize: 15, fontWeight: 600, color: "#f0f0f8", marginBottom: 4 }}>Office</div>
      <div style={{ fontSize: 12, color: "#555", marginBottom: 16 }}>Live visualization of your agent team</div>
      <div style={{ background: "#111118", border: "1px solid #1e1e2a", borderRadius: 12, overflow: "hidden", position: "relative", height: 400 }}>
        <div style={{ position: "absolute", inset: 0, backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 39px, #16161c 39px, #16161c 40px), repeating-linear-gradient(90deg, transparent, transparent 39px, #16161c 39px, #16161c 40px)", opacity: 0.4 }} />
        <div style={{ position: "absolute", top: 10, left: 14, fontSize: 10, fontWeight: 600, color: "#333", textTransform: "uppercase", letterSpacing: "0.1em" }}>${esc(appName)} HQ</div>
        {agents.map((a: { name: string; deskX: number; deskY: number; status: string; color: string }) => (
          <div key={a.name+"-desk"} style={{ position: "absolute", left: a.deskX-20, top: a.deskY-10, width: 70, height: 50, background: "#1a1a22", border: "1px solid #2a2a36", borderRadius: 6 }}>
            <div style={{ position: "absolute", top: 4, left: 8, width: 30, height: 20, background: "#111", border: "1px solid #333", borderRadius: 3, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {a.status==="working" && <div style={{ fontSize: 6, color: a.color, animation: "cursor-blink 0.8s infinite", fontFamily: "monospace" }}>█</div>}
            </div>
            <div style={{ position: "absolute", top: 4, right: 5, fontSize: 7, color: "#444", fontWeight: 600 }}>{a.name}</div>
          </div>
        ))}
        <div style={{ position: "absolute", right: 30, bottom: 60 }}>
          <div style={{ width: 20, height: 36, background: "#1a2a3a", border: "1px solid #1e3a50", borderRadius: "50% 50% 4px 4px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 12, height: 20, background: "#0d2040", borderRadius: "50% 50% 2px 2px", opacity: 0.7 }} />
          </div>
          <div style={{ fontSize: 8, color: "#334", textAlign: "center", marginTop: 3 }}>H₂O</div>
        </div>
        {agents.map((a: { name: string; char: string; color: string; bg: string; x: number; y: number; role: string; status: string }, i: number) => (
          <div key={a.name} style={{ position: "absolute", left: a.x, top: a.y + (a.status==="working"&&tick%2===i%2?-3:0), transition: "top 0.3s ease", display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ width: 32, height: 32, borderRadius: 8, background: a.bg, color: a.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 700, border: "2px solid "+a.color+"33", boxShadow: "0 0 12px "+a.color+"22" }}>{a.char}</div>
            <div style={{ fontSize: 9, color: "#888", marginTop: 3, fontWeight: 600 }}>{a.name}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 4 }}>
              <div style={{ width: 5, height: 5, borderRadius: "50%", background: a.status==="working"?"#22c55e":"#f97316" }} />
              <span style={{ fontSize: 9, color: a.status==="working"?"#22c55e":"#f97316", textTransform: "capitalize" }}>{a.status}</span>
            </div>
          </div>
        ))}
        <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "var(--bg)", borderTop: "1px solid #1a1a22", padding: "6px 14px", display: "flex", gap: 12, alignItems: "center" }}>
          <span style={{ fontSize: 10, color: "#333" }}>LIVE</span>
          <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#22c55e", animation: "blink 1.5s infinite" }} />
          {agents.map((a: { name: string; status: string }) => <span key={a.name} style={{ fontSize: 10, color: "#555", whiteSpace: "nowrap" }}>{a.name} → {a.status==="working"?"Working":"Idle"}</span>)}
        </div>
      </div>
    </div>
  );
}
`);
  console.log("  ✅ Generated /office");
}
