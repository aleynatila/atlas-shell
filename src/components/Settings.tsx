import { getVersion as getAppVersion } from "@tauri-apps/api/app";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { normalizeVersion } from "../lib/version";
import type { ThemeDef } from "../themes";
import type {
  Credential,
  GeneralSettings,
  Script,
  SessionEntry,
  Tag,
} from "../types";
import { EditSessionSidebar } from "./EditSessionSidebar";
import { AboutTab } from "./settings/AboutTab";
import { AppearanceTab } from "./settings/AppearanceTab";
import { CredentialsTab } from "./settings/CredentialsTab";
import { GeneralTab } from "./settings/GeneralTab";
import { ScriptsTab } from "./settings/ScriptsTab";
import { SessionsTab } from "./settings/SessionsTab";
import { TagsTab } from "./settings/TagsTab";
import { UpdatesTab } from "./settings/UpdatesTab";

export interface SettingsProps {
  sessions: SessionEntry[];
  credentials: Credential[];
  tags: Tag[];
  scripts: Script[];
  generalSettings: GeneralSettings;
  saveSessions: (list: SessionEntry[]) => void;
  saveCredentials: (list: Credential[]) => void;
  saveTags: (list: Tag[]) => void;
  saveScripts: (list: Script[]) => void;
  saveGeneral: (s: GeneralSettings) => void;
  editingSession: SessionEntry | null;
  setEditingSession: (s: SessionEntry | null) => void;
  editForm: {
    label: string;
    host: string;
    port: number;
    user: string;
    pass: string;
    keyPath: string;
    group: string;
    credentialId: string;
  };
  setEditForm: React.Dispatch<
    React.SetStateAction<{
      label: string;
      host: string;
      port: number;
      user: string;
      pass: string;
      keyPath: string;
      group: string;
      credentialId: string;
    }>
  >;
  editSelectedColor: string;
  setEditSelectedColor: (c: string) => void;
  updateSession: () => void;
  openTab: (entry: SessionEntry, autoConnect?: boolean) => void;
  prefillNewSession: (host: string) => void;
  importStatus: string | null;
  setImportStatus: (s: string | null) => void;
  darkMode: boolean;
  closeAllTerminals: () => void;
  customThemes: ThemeDef[];
  importTheme: (
    raw: unknown,
  ) => { ok: true; theme: ThemeDef } | { ok: false; error: string };
  removeTheme: (id: string) => void;
  settingsTab:
    | "sessions"
    | "credentials"
    | "tags"
    | "scripts"
    | "general"
    | "updates"
    | "about"
    | "appearance";
  setSettingsTab: React.Dispatch<
    React.SetStateAction<
      | "sessions"
      | "credentials"
      | "tags"
      | "scripts"
      | "general"
      | "updates"
      | "about"
      | "appearance"
    >
  >;
}

export function Settings(props: SettingsProps) {
  const { settingsTab, setSettingsTab, editingSession } = props;
  const [settingsSearch, setSettingsSearch] = useState("");

  // Tabs with a form stay mounted (hidden) once opened, so switching tabs does
  // not throw away what was typed.
  const openedTabs = useRef(new Set<SettingsProps["settingsTab"]>());
  openedTabs.current.add(settingsTab);
  const keepMounted = (tab: SettingsProps["settingsTab"], node: ReactNode) =>
    openedTabs.current.has(tab) && (
      <div style={{ display: settingsTab === tab ? undefined : "none" }}>
        {node}
      </div>
    );

  // Dynamic app version
  const [appVersion, setAppVersion] = useState("…");
  useEffect(() => {
    let mounted = true;
    getAppVersion()
      .then((v) => {
        if (mounted) setAppVersion(normalizeVersion(v));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/* Left nav */}
      <div className="w-44 bg-hx-panel border-r border-hx-border flex flex-col gap-1 p-3 shrink-0">
        {(
          [
            "sessions",
            "credentials",
            "tags",
            "scripts",
            "appearance",
            "general",
            "updates",
            "about",
          ] as const
        ).map((tab) => (
          <button
            key={tab}
            onClick={() => {
              setSettingsTab(tab);
              setSettingsSearch("");
            }}
            className={`text-left px-3 py-2 text-xs font-mono uppercase tracking-widest transition-colors rounded-sm ${
              settingsTab === tab
                ? "text-hx-neon bg-hx-neon/10"
                : "text-hx-muted hover:text-hx-text hover:bg-hx-neon/5"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Right content */}
      <div className="flex-1 min-h-0 overflow-y-auto p-6">
        {/* Settings search */}
        <div className="mb-4">
          <input
            type="text"
            placeholder="Search settings..."
            value={settingsSearch}
            onChange={(e) => setSettingsSearch(e.target.value)}
            className="hx-input bg-hx-bg border border-hx-border px-3 py-1.5 text-xs w-full font-mono"
          />
        </div>

        {settingsTab === "sessions" && (
          <SessionsTab {...props} settingsSearch={settingsSearch} />
        )}
        {keepMounted(
          "credentials",
          <CredentialsTab
            credentials={props.credentials}
            saveCredentials={props.saveCredentials}
          />,
        )}
        {keepMounted(
          "tags",
          <TagsTab
            tags={props.tags}
            saveTags={props.saveTags}
            darkMode={props.darkMode}
          />,
        )}
        {keepMounted(
          "scripts",
          <ScriptsTab scripts={props.scripts} saveScripts={props.saveScripts} />,
        )}
        {keepMounted(
          "appearance",
          <AppearanceTab
            generalSettings={props.generalSettings}
            saveGeneral={props.saveGeneral}
            closeAllTerminals={props.closeAllTerminals}
            appVersion={appVersion}
          />,
        )}
        {keepMounted("general", <GeneralTab {...props} />)}
        {settingsTab === "updates" && (
          <UpdatesTab
            generalSettings={props.generalSettings}
            saveGeneral={props.saveGeneral}
          />
        )}
        {settingsTab === "about" && <AboutTab appVersion={appVersion} />}
      </div>

      {/* ── Edit Sidebar (settings page) ── */}
      {editingSession && settingsTab === "sessions" && (
        <EditSessionSidebar
          editingSession={editingSession}
          setEditingSession={props.setEditingSession}
          editForm={props.editForm}
          setEditForm={props.setEditForm}
          editSelectedColor={props.editSelectedColor}
          setEditSelectedColor={props.setEditSelectedColor}
          updateSession={props.updateSession}
          credentials={props.credentials}
          darkMode={props.darkMode}
        />
      )}
    </div>
  );
}
