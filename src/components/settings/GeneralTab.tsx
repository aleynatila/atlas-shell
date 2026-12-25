import { invoke } from "@tauri-apps/api/core";
import { Download, FolderOpen, X } from "lucide-react";
import { useState } from "react";
import { showToast } from "../../lib/toast";
import {
  CUSTOM_THEME_ID_PREFIX,
  serializeTheme,
  THEMES,
  toCustomThemeTemplate,
} from "../../themes";
import type { SettingsProps } from "../Settings";

export function GeneralTab({
  sessions,
  credentials,
  tags,
  scripts,
  generalSettings,
  saveSessions,
  saveCredentials,
  saveTags,
  saveScripts,
  saveGeneral,
  importStatus,
  setImportStatus,
  customThemes,
  importTheme,
  removeTheme,
  setSettingsTab,
}: Pick<
  SettingsProps,
  | "sessions"
  | "credentials"
  | "tags"
  | "scripts"
  | "generalSettings"
  | "saveSessions"
  | "saveCredentials"
  | "saveTags"
  | "saveScripts"
  | "saveGeneral"
  | "importStatus"
  | "setImportStatus"
  | "customThemes"
  | "importTheme"
  | "removeTheme"
  | "setSettingsTab"
>) {
  // Saved explicitly via the Save button.
  const [generalDraft, setGeneralDraft] = useState({
    logPath: generalSettings.logPath,
  });
  const [generalSaved, setGeneralSaved] = useState(false);

  async function exportSettings() {
    const data = {
      sessions,
      credentials,
      tags,
      scripts,
      generalSettings,
      exportedAt: new Date().toISOString(),
    };
    const json = JSON.stringify(data, null, 2);
    const defaultName = `atlas-backup-${new Date().toISOString().slice(0, 10)}.json`;
    try {
      const saved = await invoke<string | null>("export_to_file", {
        content: json,
        defaultName,
      });
      if (saved) {
        setImportStatus(`✓ Exported to ${saved}`);
        setTimeout(() => setImportStatus(null), 5000);
      }
    } catch (e) {
      setImportStatus(`✗ Export failed: ${e}`);
      setTimeout(() => setImportStatus(null), 4000);
    }
  }

  async function importSettings() {
    try {
      const content = await invoke<string | null>("import_from_file");
      if (!content) return;
      const data = JSON.parse(content);
      if (Array.isArray(data.sessions)) saveSessions(data.sessions);
      if (Array.isArray(data.credentials)) saveCredentials(data.credentials);
      if (Array.isArray(data.tags)) saveTags(data.tags);
      if (Array.isArray(data.scripts)) saveScripts(data.scripts);
      if (data.generalSettings) saveGeneral(data.generalSettings);
      setImportStatus(`✓ Imported ${Array.isArray(data.sessions) ? data.sessions.length : 0} sessions`);
      setTimeout(() => setImportStatus(null), 4000);
    } catch {
      setImportStatus("✗ Import failed — invalid file");
      setTimeout(() => setImportStatus(null), 4000);
    }
  }

  return (
    <div>
      <h2 className="text-xs font-black uppercase tracking-[0.2em] text-hx-neon mb-4">
        General Settings
      </h2>
      <div className="bg-hx-panel border border-hx-border p-5 space-y-4 max-w-md">
        <div>
          <label className="block text-[10px] font-mono uppercase tracking-widest text-hx-neon/60 mb-1.5">
            Log Folder Path
          </label>
          <input
            type="text"
            placeholder="/var/log/atlas"
            value={generalDraft.logPath}
            onChange={(e) =>
              setGeneralDraft((d) => ({ ...d, logPath: e.target.value }))
            }
            className="hx-input w-full bg-hx-bg border border-hx-border px-3 py-2 text-xs font-mono"
          />
        </div>
        {/* Save button */}
        <div className="flex items-center gap-3 pt-1">
          <button
            onClick={() => {
              saveGeneral({
                ...generalSettings,
                logPath: generalDraft.logPath,
              });
              setGeneralSaved(true);
              setTimeout(() => setGeneralSaved(false), 2000);
            }}
            className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest hx-clip-btn transition-all"
            style={{
              background: generalSaved
                ? "linear-gradient(135deg,#00FF8822,#00FF880a)"
                : "linear-gradient(135deg,#00E5FF22,#00E5FF0a)",
              border: generalSaved
                ? "1px solid #00FF8855"
                : "1px solid #00E5FF55",
              color: generalSaved ? "#00FF88" : "#00E5FF",
            }}
          >
            {generalSaved ? "✓ Saved" : "Save Settings"}
          </button>
        </div>
        <p className="text-[10px] text-hx-dim font-mono">
          Font and appearance settings have moved to the{" "}
          <button
            onClick={() => setSettingsTab("appearance")}
            className="text-hx-neon hover:underline cursor-pointer"
          >
            Appearance
          </button>{" "}
          tab.
        </p>
        <div className="pt-2 border-t border-hx-border space-y-2">
          <div className="flex items-center justify-between gap-4">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-widest text-hx-neon/60">
                PuTTY Mode (Nano/Vim Scrollback)
              </label>
              <p className="text-[10px] text-hx-dim font-mono mt-1 leading-relaxed">
                Nano/vim çıkınca önceki terminal satırları silinsin mi?
                <span className="text-hx-muted">
                  {" "}
                  Kapalı = standart davranış (önerilen). Açık = PuTTY gibi
                  nano içeriği scrollback'te kalır ama ekran sıfırlanır.
                </span>
              </p>
            </div>
            <button
              onClick={() =>
                saveGeneral({
                  ...generalSettings,
                  disableAlternateScreen: !(
                    generalSettings.disableAlternateScreen ?? false
                  ),
                })
              }
              className={`relative w-8 h-4 rounded-full transition-colors shrink-0 ${(generalSettings.disableAlternateScreen ?? false) ? "bg-hx-neon/30" : "bg-hx-border"}`}
            >
              <div
                className={`absolute top-0.5 w-3 h-3 rounded-full transition-all ${(generalSettings.disableAlternateScreen ?? false) ? "left-4 bg-hx-neon" : "left-0.5 bg-hx-dim"}`}
                style={
                  (generalSettings.disableAlternateScreen ?? false)
                    ? { boxShadow: "0 0 6px var(--color-hx-neon)" }
                    : {}
                }
              />
            </button>
          </div>
        </div>
        {/* Theme picker */}
        <div className="pt-2 border-t border-hx-border space-y-2">
          <label className="block text-[10px] font-mono uppercase tracking-widest text-hx-neon/60">
            Theme
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[...THEMES, ...customThemes].map((t) => {
              const isActive =
                (generalSettings.theme ?? "light") === t.id;
              const isCustom = t.id.startsWith(CUSTOM_THEME_ID_PREFIX);
              return (
                <div key={t.id} className="relative group">
                  <button
                    onClick={() =>
                      saveGeneral({ ...generalSettings, theme: t.id })
                    }
                    className={`flex flex-col items-start gap-1 px-3 py-2.5 border transition-all text-left hx-clip-btn w-full ${
                      isActive
                        ? "border-hx-neon/70 bg-hx-neon/10"
                        : "border-hx-border hover:border-hx-neon/40 hover:bg-hx-neon/5"
                    }`}
                  >
                    <div className="flex gap-1 mb-0.5">
                      {[
                        t.vars["--color-hx-bg"],
                        t.vars["--color-hx-panel"],
                        t.vars["--color-hx-neon"],
                      ].map((c, i) => (
                        <span
                          key={i}
                          className="w-3 h-3 rounded-sm border border-white/10"
                          style={{ background: c }}
                        />
                      ))}
                    </div>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-widest ${isActive ? "text-hx-neon" : "text-hx-text"}`}
                    >
                      {t.label}
                      {isCustom && (
                        <span className="ml-1 text-hx-dim font-normal">
                          ·custom
                        </span>
                      )}
                    </span>
                    <span className="text-[9px] text-hx-dim font-mono">
                      {t.description}
                    </span>
                  </button>
                  {isCustom && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if ((generalSettings.theme ?? "light") === t.id) {
                          saveGeneral({
                            ...generalSettings,
                            theme: "light",
                          });
                        }
                        removeTheme(t.id);
                        showToast(`Removed theme "${t.label}"`, {
                          variant: "info",
                        });
                      }}
                      title="Remove custom theme"
                      className="absolute top-1 right-1 p-0.5 text-hx-dim hover:text-hx-danger opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X size={10} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Theme import / export */}
          <div className="flex gap-2 pt-1">
            <label
              className="flex-1 py-1.5 text-[9px] font-bold uppercase tracking-widest hx-clip-btn flex items-center justify-center gap-1.5 cursor-pointer transition-all"
              style={{
                background: "linear-gradient(135deg,#BD00FF22,#BD00FF0a)",
                border: "1px solid #BD00FF55",
                color: "#BD00FF",
              }}
            >
              <FolderOpen size={10} />
              Import Theme
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (file.size > 64 * 1024) {
                    showToast("Theme file too large", {
                      variant: "error",
                      detail: "Theme JSON must be < 64 KB.",
                    });
                    return;
                  }
                  try {
                    const text = await file.text();
                    const parsed = JSON.parse(text);
                    const result = importTheme(parsed);
                    if (result.ok) {
                      saveGeneral({
                        ...generalSettings,
                        theme: result.theme.id,
                      });
                      showToast(
                        `Imported theme "${result.theme.label}"`,
                        { variant: "success" },
                      );
                    } else {
                      showToast("Theme import failed", {
                        variant: "error",
                        detail: result.error,
                      });
                    }
                  } catch (err) {
                    showToast("Theme import failed", {
                      variant: "error",
                      detail:
                        err instanceof Error
                          ? err.message
                          : "Invalid JSON.",
                    });
                  }
                }}
              />
            </label>
            <button
              onClick={() => {
                const activeId = generalSettings.theme ?? "light";
                const current =
                  THEMES.find((t) => t.id === activeId) ??
                  customThemes.find((t) => t.id === activeId) ??
                  THEMES[0]!;
                const template = current.id.startsWith(
                  CUSTOM_THEME_ID_PREFIX,
                )
                  ? current
                  : toCustomThemeTemplate(current);
                const json = serializeTheme(template);
                const blob = new Blob([json], {
                  type: "application/json",
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `${template.id}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              }}
              className="flex-1 py-1.5 text-[9px] font-bold uppercase tracking-widest hx-clip-btn flex items-center justify-center gap-1.5 transition-all"
              style={{
                background: "linear-gradient(135deg,#00E5FF22,#00E5FF0a)",
                border: "1px solid #00E5FF55",
                color: "#00E5FF",
              }}
            >
              <Download size={10} />
              Export Theme
            </button>
          </div>
          <p className="text-[9px] text-hx-dim font-mono leading-relaxed">
            Theme JSON must use a <code>custom-*</code> id and include all
            <code> --color-hx-*</code> values. See README for the schema.
          </p>
        </div>
        {/* Import / Export */}
        <div className="pt-3 border-t border-hx-border space-y-2">
          <p className="text-[10px] font-mono uppercase tracking-widest text-hx-neon/60">
            Data Backup
          </p>
          <div className="flex gap-2">
            <button
              onClick={exportSettings}
              className="flex-1 py-2 text-[10px] font-bold uppercase tracking-widest hx-clip-btn flex items-center justify-center gap-1.5 transition-all"
              style={{
                background: "linear-gradient(135deg,#00E5FF22,#00E5FF0a)",
                border: "1px solid #00E5FF55",
                color: "#00E5FF",
              }}
            >
              <Download size={10} />
              Export
            </button>
            <button
              onClick={() => importSettings()}
              className="flex-1 py-2 text-[10px] font-bold uppercase tracking-widest hx-clip-btn flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              style={{
                background: "linear-gradient(135deg,#BD00FF22,#BD00FF0a)",
                border: "1px solid #BD00FF55",
                color: "#BD00FF",
              }}
            >
              <FolderOpen size={10} />
              Import
            </button>
          </div>
          {importStatus && (
            <p
              className={`text-[10px] font-mono ${importStatus.startsWith("✓") ? "text-hx-success" : "text-hx-danger"}`}
            >
              {importStatus}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
