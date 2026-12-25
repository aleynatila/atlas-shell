import { Play, Plus, Server, Trash2 } from "lucide-react";
import { NEON_COLORS } from "../../types";
import type { SettingsProps } from "../Settings";

export function SessionsTab({
  sessions,
  saveSessions,
  editingSession,
  setEditingSession,
  setEditForm,
  setEditSelectedColor,
  openTab,
  prefillNewSession,
  importStatus,
  settingsSearch,
}: Pick<
  SettingsProps,
  | "sessions"
  | "saveSessions"
  | "editingSession"
  | "setEditingSession"
  | "setEditForm"
  | "setEditSelectedColor"
  | "openTab"
  | "prefillNewSession"
  | "importStatus"
> & { settingsSearch: string }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-hx-neon">
          Sessions
        </h2>
        <div className="flex items-center gap-2">
          {importStatus && (
            <span
              className={`text-[10px] font-mono ${importStatus.startsWith("✓") ? "text-hx-success" : "text-hx-danger"}`}
            >
              {importStatus}
            </span>
          )}
        </div>
      </div>
      <div className="space-y-2">
        {sessions.length === 0 && (
          <p className="text-hx-dim text-xs font-mono">
            No sessions saved.
          </p>
        )}
        {(() => {
          const filtered = sessions.filter((s) => {
            const q = settingsSearch.toLowerCase();
            return (
              !q ||
              s.label.toLowerCase().includes(q) ||
              s.host.toLowerCase().includes(q) ||
              (s.user || "").toLowerCase().includes(q)
            );
          });
          if (
            sessions.length > 0 &&
            filtered.length === 0 &&
            settingsSearch
          ) {
            return (
              <div className="flex flex-col items-center justify-center py-14 gap-4">
                <div className="relative p-2">
                  <div
                    className="w-10 h-10 border border-hx-neon/20 rotate-45 flex items-center justify-center"
                    style={{ boxShadow: "0 0 12px rgba(0,229,255,0.04)" }}
                  >
                    <Server
                      size={14}
                      className="text-hx-dim -rotate-45"
                    />
                  </div>
                  <div className="absolute inset-0 border border-hx-neon/08 rotate-45" />
                </div>
                <p className="text-hx-muted text-xs font-mono">
                  No session found for{" "}
                  <span className="text-hx-text font-bold">
                    "{settingsSearch}"
                  </span>
                </p>
                <button
                  onClick={() => prefillNewSession(settingsSearch)}
                  className="hx-clip-btn flex items-center gap-2 px-3 py-1.5 text-[11px] font-bold uppercase tracking-widest text-hx-neon border border-hx-neon/40 hover:border-hx-neon/80 hover:bg-hx-neon/10 transition-all"
                  style={{ boxShadow: "0 0 10px rgba(0,229,255,0.08)" }}
                >
                  <Plus size={11} />
                  Create session for "{settingsSearch}"
                </button>
              </div>
            );
          }
          return filtered.map((s) => (
            <div
              key={s.id}
              className={`flex items-center gap-3 p-3 bg-hx-panel border transition-colors cursor-pointer ${
                editingSession?.id === s.id
                  ? "border-hx-neon/50"
                  : "border-hx-border hover:border-hx-border/80"
              }`}
              onClick={() => {
                setEditForm({
                  label: s.label,
                  host: s.host,
                  port: s.port,
                  user: s.user,
                  pass: s.pass || "",
                  keyPath: s.keyPath || "",
                  group: s.group || "",
                  credentialId: s.credentialId || "",
                });
                setEditSelectedColor(s.color || NEON_COLORS[0]!);
                setEditingSession(s);
              }}
              onDoubleClick={() => openTab(s, true)}
            >
              <div
                className="w-1.5 h-1.5 rotate-45 shrink-0"
                style={{ background: s.color || "#00E5FF" }}
              />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-mono text-hx-text truncate">
                  {s.label}
                </div>
                <div className="text-[10px] text-hx-muted font-mono">
                  {s.user ? `${s.user}@` : ""}
                  {s.host}:{s.port}
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openTab(s, true);
                }}
                className="p-1 text-hx-dim hover:text-hx-neon transition-colors"
                title="Connect"
              >
                <Play size={11} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  saveSessions(sessions.filter((x) => x.id !== s.id));
                  if (editingSession?.id === s.id)
                    setEditingSession(null);
                }}
                className="p-1 text-hx-dim hover:text-hx-danger transition-colors"
              >
                <Trash2 size={11} />
              </button>
            </div>
          ));
        })()}
      </div>
    </div>
  );
}
