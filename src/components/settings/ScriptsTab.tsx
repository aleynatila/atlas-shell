import {
  ChevronRight,
  Edit2,
  FolderOpen,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { memo, useCallback, useState, type ReactNode } from "react";
import type { Script } from "../../types";

const EMPTY_FORM = { name: "", content: "", group: "" };

const ScriptRow = memo(function ScriptRow({
  s,
  active,
  onSelect,
  onRemove,
}: {
  s: Script;
  active: boolean;
  onSelect: (s: Script) => void;
  onRemove: (s: Script) => void;
}) {
  return (
    <div
      className={`group flex items-center gap-2 px-3 py-2 border-b border-hx-border/30 transition-colors cursor-pointer ${
        active
          ? "bg-hx-neon/8 border-l-2 border-l-hx-neon"
          : "hover:bg-hx-neon/5"
      }`}
      onClick={() => onSelect(s)}
    >
      <span className="text-[10px] text-hx-dim/50 font-mono shrink-0">
        ›
      </span>
      <div className="flex-1 min-w-0">
        <span className="text-[11px] font-mono text-hx-text truncate block">
          {s.name}
        </span>
        <span className="text-[10px] text-hx-dim font-mono truncate block">
          {s.content.split("\n")[0]}
        </span>
      </div>
      <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onSelect(s);
          }}
          className="p-1 text-hx-dim hover:text-hx-neon transition-colors"
          title="Edit"
        >
          <Edit2 size={11} />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove(s);
          }}
          className="p-1 text-hx-dim hover:text-hx-danger transition-colors"
          title="Delete"
        >
          <Trash2 size={11} />
        </button>
      </div>
    </div>
  );
});

function FolderSection({
  label,
  count,
  open,
  onToggle,
  children,
}: {
  label: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div>
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-hx-neon/5 transition-colors border-b border-hx-border/30"
      >
        <ChevronRight
          size={10}
          className={`text-hx-dim transition-transform duration-150 shrink-0 ${open ? "rotate-90" : ""}`}
        />
        <FolderOpen
          size={12}
          className={`shrink-0 transition-colors ${open ? "text-hx-neon/70" : "text-hx-muted"}`}
        />
        <span
          className={`text-[11px] font-mono flex-1 text-left truncate ${open ? "text-hx-text" : "text-hx-muted"}`}
        >
          {label}
        </span>
        <span className="text-[10px] font-mono text-hx-dim/60 shrink-0 bg-hx-bg px-1.5 py-0.5 rounded">
          {count}
        </span>
      </button>
      {open && (
        <div className="border-l border-hx-neon/10 ml-5">
          {children}
        </div>
      )}
    </div>
  );
}

export const ScriptsTab = memo(function ScriptsTab({
  scripts,
  saveScripts,
}: {
  scripts: Script[];
  saveScripts: (list: Script[]) => void;
}) {
  const [scriptForm, setScriptForm] = useState(EMPTY_FORM);
  const [editingScript, setEditingScript] = useState<Script | null>(null);
  const [scriptSearch, setScriptSearch] = useState("");
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(
    () => new Set(),
  );

  function addScript() {
    if (!scriptForm.name || !scriptForm.content) return;
    const s: Script = {
      id: crypto.randomUUID(),
      name: scriptForm.name,
      content: scriptForm.content,
      group: scriptForm.group || undefined,
    };
    saveScripts([s, ...scripts]);
    setScriptForm({ name: "", content: "", group: "" });
  }
  function updateScript() {
    if (!editingScript) return;
    saveScripts(
      scripts.map((s) =>
        s.id === editingScript.id
          ? {
              ...editingScript,
              ...scriptForm,
              group: scriptForm.group || undefined,
            }
          : s,
      ),
    );
    setEditingScript(null);
    setScriptForm({ name: "", content: "", group: "" });
  }

  const allGroups = [
    ...new Set(
      scripts.filter((s) => s.group).map((s) => s.group as string),
    ),
  ].sort();
  const q = scriptSearch.trim().toLowerCase();
  const ungrouped = scripts.filter((s) => !s.group);

  const isOpen = (key: string) => !collapsedFolders.has(key);
  const toggleFolder = (key: string) => {
    setCollapsedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Stable while typing in the form, so the memoized rows don't re-render.
  const selectScript = useCallback((s: Script) => {
    setEditingScript(s);
    setScriptForm({ name: s.name, content: s.content, group: s.group || "" });
  }, []);
  const clearScript = useCallback(() => {
    setEditingScript(null);
    setScriptForm(EMPTY_FORM);
  }, []);
  const editingId = editingScript?.id;
  const removeScript = useCallback(
    (s: Script) => {
      saveScripts(scripts.filter((x) => x.id !== s.id));
      if (editingId === s.id) clearScript();
    },
    [scripts, saveScripts, editingId, clearScript],
  );
  const renderRow = (s: Script) => (
    <ScriptRow
      key={s.id}
      s={s}
      active={editingId === s.id}
      onSelect={selectScript}
      onRemove={removeScript}
    />
  );

  // Flat search results
  const searchResults = q
    ? scripts.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.content.toLowerCase().includes(q) ||
          (s.group ?? "").toLowerCase().includes(q),
      )
    : null;

  return (
    <div
      className="flex gap-5 min-h-0"
      style={{ height: "calc(100vh - 180px)" }}
    >
      {/* ── Left column: folder tree ── */}
      <div
        className="flex flex-col gap-3 min-h-0"
        style={{ width: "38%" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between flex-none">
          <h2 className="text-xs font-black uppercase tracking-[0.2em] text-hx-neon">
            Scripts
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-hx-dim font-mono">
              {scripts.length} total
            </span>
            <button
              onClick={clearScript}
              className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono text-hx-neon/70 border border-hx-neon/20 hover:bg-hx-neon/10 hover:text-hx-neon transition-colors"
              title="New script"
            >
              <Plus size={10} />
              New
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative flex-none">
          <input
            type="text"
            placeholder="Search scripts..."
            value={scriptSearch}
            onChange={(e) => setScriptSearch(e.target.value)}
            className="hx-input w-full bg-hx-bg border border-hx-border px-3 py-1.5 text-xs font-mono"
          />
          {scriptSearch && (
            <button
              onClick={() => setScriptSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-hx-dim hover:text-hx-text"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Tree */}
        <div
          className="flex-1 min-h-0 overflow-y-auto border border-hx-border bg-hx-bg"
          style={{
            scrollbarWidth: "thin",
            scrollbarColor: "var(--color-hx-border) transparent",
          }}
        >
          {/* Empty state */}
          {scripts.length === 0 && (
            <div className="flex flex-col items-center justify-center h-40 gap-3 text-center px-4">
              <Play size={22} className="text-hx-border" />
              <div>
                <p className="text-xs text-hx-muted font-mono">
                  No scripts yet
                </p>
                <p className="text-[10px] text-hx-dim font-mono mt-1">
                  Fill the form → click Add Script
                </p>
              </div>
            </div>
          )}

          {/* Search: flat results */}
          {searchResults &&
            (searchResults.length === 0 ? (
              <p className="text-[10px] text-hx-dim font-mono px-3 py-4 text-center">
                No matching scripts
              </p>
            ) : (
              <div>
                {searchResults.map(renderRow)}
              </div>
            ))}

          {/* Normal: accordion folder tree */}
          {!searchResults && scripts.length > 0 && (
            <div>
              {ungrouped.length > 0 && (
                <FolderSection
                  label="General"
                  count={ungrouped.length}
                  open={isOpen("__general__")}
                  onToggle={() => toggleFolder("__general__")}
                >
                  {ungrouped.map(renderRow)}
                </FolderSection>
              )}
              {allGroups.map((group) => {
                const inGroup = scripts.filter((s) => s.group === group);
                return (
                  <FolderSection
                    key={group}
                    label={group}
                    count={inGroup.length}
                    open={isOpen(group)}
                    onToggle={() => toggleFolder(group)}
                  >
                    {inGroup.map(renderRow)}
                  </FolderSection>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Right column: form ── */}
      <div className="flex-1 min-h-0">
        <div className="bg-hx-panel border border-hx-border p-5 flex flex-col gap-4 h-full">
          {/* Form header */}
          <div className="flex items-center justify-between flex-none">
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-hx-neon">
              {editingScript ? "Edit Script" : "New Script"}
            </p>
            {editingScript && (
              <button
                onClick={clearScript}
                className="text-hx-dim hover:text-hx-text transition-colors"
                title="Cancel edit"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Name */}
          <div className="flex-none">
            <label className="block text-[11px] font-mono text-hx-muted mb-1.5">
              Name
            </label>
            <input
              type="text"
              placeholder="update-system"
              value={scriptForm.name}
              onChange={(e) =>
                setScriptForm((f) => ({ ...f, name: e.target.value }))
              }
              className="hx-input w-full bg-hx-bg border border-hx-border px-3 py-2 text-xs"
            />
          </div>

          {/* Folder / Group */}
          <div className="flex-none">
            <label className="block text-[11px] font-mono text-hx-muted mb-1.5">
              Folder / Group{" "}
              <span className="text-hx-dim">(optional)</span>
            </label>
            <input
              type="text"
              list="script-groups"
              placeholder="production"
              value={scriptForm.group}
              onChange={(e) =>
                setScriptForm((f) => ({
                  ...f,
                  group: e.target.value,
                }))
              }
              className="hx-input w-full bg-hx-bg border border-hx-border px-3 py-2 text-xs"
            />
            <datalist id="script-groups">
              {allGroups.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
            {allGroups.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {allGroups.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() =>
                      setScriptForm((f) => ({
                        ...f,
                        group: f.group === g ? "" : g,
                      }))
                    }
                    className={`px-2 py-0.5 text-[10px] font-mono border transition-colors ${
                      scriptForm.group === g
                        ? "bg-hx-neon/15 text-hx-neon border-hx-neon/30"
                        : "bg-hx-bg text-hx-dim border-hx-border hover:text-hx-text hover:border-hx-border/80"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Commands */}
          <div className="flex-1 flex flex-col min-h-0">
            <label className="block text-[11px] font-mono text-hx-muted mb-1.5 flex-none">
              Commands
            </label>
            <textarea
              placeholder={
                "apt update && apt upgrade -y\nsystemctl restart nginx"
              }
              value={scriptForm.content}
              onChange={(e) =>
                setScriptForm((f) => ({
                  ...f,
                  content: e.target.value,
                }))
              }
              className="hx-input flex-1 min-h-0 w-full bg-hx-bg border border-hx-border px-3 py-2 text-xs font-mono resize-none"
            />
          </div>

          {/* Action button */}
          <div className="flex-none flex justify-end">
            <button
              onClick={editingScript ? updateScript : addScript}
              disabled={!scriptForm.name || !scriptForm.content}
              className="hx-clip-btn px-6 py-2 text-[11px] font-bold uppercase tracking-widest transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              style={{
                background:
                  "linear-gradient(135deg,#00E5FF33,#00E5FF15)",
                border: "1px solid #00E5FF66",
                color: "#00E5FF",
                boxShadow: "0 0 12px rgba(0,229,255,0.1)",
              }}
            >
              {editingScript ? "◆ Update" : "◆ Add Script"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});
