import { getVersion as getAppVersion } from "@tauri-apps/api/app";
import { relaunch } from "@tauri-apps/plugin-process";
import { open as shellOpen } from "@tauri-apps/plugin-shell";
import { check as checkUpdate, type Update } from "@tauri-apps/plugin-updater";
import { Download, ExternalLink, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { compareVersions, normalizeVersion } from "../../lib/version";
import type { GeneralSettings } from "../../types";

const RELEASES_URL = "https://github.com/aleynatila/atlas-shell/releases";

interface UpdateInfo {
  version: string;
  name: string;
  body: string;
  publishedAt: string;
  htmlUrl: string;
  downloadUrl: string | null;
}

export function UpdatesTab({
  generalSettings,
  saveGeneral,
}: {
  generalSettings: GeneralSettings;
  saveGeneral: (s: GeneralSettings) => void;
}) {
  const [checking, setChecking] = useState(false);
  const [latestRelease, setLatestRelease] = useState<UpdateInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Cached Update object from checkForUpdates — reused for install so we
  // don't call checkUpdate() twice (second call can fail on flaky networks).
  const pendingUpdateRef = useRef<Update | null>(null);
  const [installing, setInstalling] = useState(false);
  const [installStatus, setInstallStatus] = useState<string | null>(null);
  const [currentVersion, setCurrentVersion] = useState("…");
  const [confirmInstall, setConfirmInstall] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState<boolean | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(() => {
    try {
      return localStorage.getItem("atlas_last_update_check");
    } catch {
      return null;
    }
  });

  const updatePermissionAsked = generalSettings.updatePermissionAsked ?? false;
  const autoCheck = generalSettings.autoCheckUpdates ?? false;
  const hasTauriRuntime =
    typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

  useEffect(() => {
    let mounted = true;
    getAppVersion()
      .then((version) => {
        if (mounted && version) setCurrentVersion(normalizeVersion(version));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const openExternalUrl = useCallback(async (url: string) => {
    try {
      await shellOpen(url);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }, []);

  const downloadAndInstall = useCallback(async () => {
    if (!latestRelease || !hasTauriRuntime) {
      setError(
        "Signed updater is only available inside the Tauri desktop app.",
      );
      return;
    }
    setInstalling(true);
    setInstallStatus("Downloading signed update package...");
    setError(null);
    try {
      // Reuse the Update object cached during checkForUpdates to avoid a
      // second network round-trip that can fail independently and silently
      // report "no update available" even though one was found moments ago.
      let update = pendingUpdateRef.current;
      if (!update) {
        update = await checkUpdate();
      }
      if (!update) {
        setError("No update available. Please check for updates first.");
        setInstalling(false);
        return;
      }
      await update.downloadAndInstall((event: { event: string }) => {
        if (event.event === "Started") {
          setInstallStatus("Downloading signed update package...");
        } else if (event.event === "Finished") {
          setInstallStatus("Update installed. Restarting Atlas...");
        }
      });
      setConfirmInstall(false);
      setUpdateAvailable(false);
      setLatestRelease((current) =>
        current
          ? { ...current, version: currentVersion, name: `v${currentVersion}` }
          : current,
      );
      setInstallStatus("Update installed. Restarting Atlas...");
      await relaunch();
    } catch (err) {
      setError(`Update failed: ${String(err)}`);
      setInstallStatus(null);
    } finally {
      setInstalling(false);
    }
  }, [currentVersion, hasTauriRuntime, latestRelease]);

  const checkForUpdates = useCallback(async () => {
    if (!hasTauriRuntime) {
      setError(
        "Update checks are only available inside the packaged Atlas desktop app.",
      );
      setLatestRelease(null);
      setUpdateAvailable(null);
      return;
    }

    setChecking(true);
    setError(null);
    setInstallStatus(null);
    try {
      // Use the Tauri updater plugin (routes through Rust, no CORS/WebView restrictions).
      // check() returns null when no update is available (current === latest).
      const update = await checkUpdate();
      // Cache for downloadAndInstall so it doesn't need a second network call.
      pendingUpdateRef.current = update ?? null;
      let info: UpdateInfo;
      let effectiveShouldUpdate: boolean;

      if (update) {
        // A newer version is available
        effectiveShouldUpdate = true;
        info = {
          version: normalizeVersion(update.version),
          name: `v${normalizeVersion(update.version)}`,
          body: update.body || "",
          publishedAt: normalizePublishedAt(update.date),
          htmlUrl: RELEASES_URL,
          downloadUrl: null,
        };
      } else {
        // Already on latest version
        effectiveShouldUpdate = false;
        info = {
          version: currentVersion,
          name: `v${currentVersion}`,
          body: "",
          publishedAt: "",
          htmlUrl: RELEASES_URL,
          downloadUrl: null,
        };
      }

      setUpdateAvailable(effectiveShouldUpdate);
      setLatestRelease(info);

      const now = new Date().toISOString();
      setLastChecked(now);
      try {
        localStorage.setItem("atlas_last_update_check", now);
        localStorage.setItem("atlas_latest_release", JSON.stringify(info));
        localStorage.setItem(
          "atlas_update_available",
          JSON.stringify(effectiveShouldUpdate),
        );
      } catch {}
    } catch (err) {
      setUpdateAvailable(null);
      setError(`Update check failed: ${String(err)}`);
    } finally {
      setChecking(false);
    }
  }, [currentVersion, hasTauriRuntime]);

  // Auto-check on mount if enabled
  useEffect(() => {
    if (!updatePermissionAsked || !autoCheck) return;
    // Only auto-check once per 6 hours
    const last = localStorage.getItem("atlas_last_update_check");
    if (last) {
      const elapsed = Date.now() - new Date(last).getTime();
      if (elapsed < 6 * 60 * 60 * 1000) {
        try {
          const cached = localStorage.getItem("atlas_latest_release");
          const cachedAvailability = localStorage.getItem(
            "atlas_update_available",
          );
          if (cached) setLatestRelease(JSON.parse(cached));
          if (cachedAvailability)
            setUpdateAvailable(JSON.parse(cachedAvailability));
        } catch {}
        return;
      }
    }
    void checkForUpdates();
  }, [autoCheck, checkForUpdates, updatePermissionAsked]);

  // Cache latest release for auto-check throttle
  useEffect(() => {
    if (latestRelease && updateAvailable !== null) {
      try {
        localStorage.setItem(
          "atlas_latest_release",
          JSON.stringify(latestRelease),
        );
        localStorage.setItem(
          "atlas_update_available",
          JSON.stringify(updateAvailable),
        );
      } catch {}
    }
  }, [latestRelease, updateAvailable]);

  const versionComparison = latestRelease
    ? compareVersions(latestRelease.version, currentVersion)
    : null;
  const isNewer =
    !!latestRelease && versionComparison !== null && versionComparison > 0;
  const isUpToDate =
    !!latestRelease && versionComparison !== null && versionComparison <= 0;
  const releaseDateLabel = latestRelease?.publishedAt
    ? formatPublishedAt(latestRelease.publishedAt)
    : null;

  return (
    <div>
      <h2 className="text-xs font-black uppercase tracking-[0.2em] text-hx-neon mb-4">
        Updates
      </h2>
      <div className="bg-hx-panel border border-hx-border p-5 space-y-4 max-w-md">
        {/* Current version */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-widest text-hx-neon/60 mb-1">
              Current Version
            </p>
            <span className="text-sm font-bold text-hx-text font-mono">
              v{currentVersion}
            </span>
          </div>
          {isUpToDate && (
            <div className="flex items-center gap-1.5">
              <div
                className="w-2 h-2 rotate-45 bg-hx-success"
                style={{ boxShadow: "0 0 6px var(--color-hx-success)" }}
              />
              <span className="text-[10px] text-hx-success font-mono font-bold">
                Up to date
              </span>
            </div>
          )}
          {isNewer && (
            <div className="flex items-center gap-1.5">
              <div
                className="w-2 h-2 rotate-45 bg-hx-warning"
                style={{ boxShadow: "0 0 6px var(--color-hx-warning)" }}
              />
              <span className="text-[10px] text-hx-warning font-mono font-bold">
                Update available
              </span>
            </div>
          )}
          {!latestRelease && !checking && (
            <div
              className="w-2 h-2 rotate-45 bg-hx-dim"
              style={{ opacity: 0.5 }}
            />
          )}
        </div>

        {/* Latest version */}
        <div className="border-t border-hx-border pt-3">
          <p className="text-[10px] font-mono uppercase tracking-widest text-hx-neon/60 mb-1">
            Latest Version
          </p>
          {checking ? (
            <div className="flex items-center gap-2">
              <RefreshCw size={12} className="text-hx-neon animate-spin" />
              <span className="text-xs text-hx-muted font-mono">
                Checking...
              </span>
            </div>
          ) : latestRelease ? (
            <div>
              <span
                className={`text-sm font-bold font-mono ${isNewer ? "text-hx-warning" : "text-hx-success"}`}
                data-latest-version={latestRelease.version}
              >
                v{latestRelease.version}
              </span>
              {latestRelease.name &&
                latestRelease.name !== `v${latestRelease.version}` && (
                  <span className="text-[10px] text-hx-muted font-mono ml-2">
                    — {latestRelease.name}
                  </span>
                )}
              {releaseDateLabel && (
                <p className="text-[10px] text-hx-dim font-mono mt-0.5">
                  Released {releaseDateLabel}
                </p>
              )}
            </div>
          ) : error ? (
            <p className="text-[10px] text-hx-danger font-mono">{error}</p>
          ) : (
            <span className="text-sm text-hx-muted font-mono">—</span>
          )}
        </div>

        {/* Release notes (if newer) */}
        {isNewer && latestRelease?.body && (
          <div className="border-t border-hx-border pt-3">
            <p className="text-[10px] font-mono uppercase tracking-widest text-hx-neon/60 mb-1.5">
              What's New
            </p>
            <div className="text-[11px] text-hx-muted font-mono leading-relaxed whitespace-pre-wrap max-h-40 overflow-y-auto pr-1">
              {latestRelease.body.length > 500
                ? latestRelease.body.slice(0, 500) + "..."
                : latestRelease.body}
            </div>
          </div>
        )}

        {/* Update permission */}
        {!updatePermissionAsked && (
          <div className="border-t border-hx-border pt-3 space-y-3">
            <p className="text-[10px] font-mono uppercase tracking-widest text-hx-neon/60">
              Automatic Update Checks
            </p>
            <p className="text-[10px] text-hx-muted font-mono leading-relaxed">
              Allow Atlas to check the signed Atlas update feed automatically.
              Atlas will not install anything silently; it only checks for new
              versions and asks before downloading and applying a signed update.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() =>
                  saveGeneral({
                    ...generalSettings,
                    updatePermissionAsked: true,
                    autoCheckUpdates: true,
                  })
                }
                className="flex-1 py-2 text-[10px] font-bold uppercase tracking-widest hx-clip-btn transition-all"
                style={{
                  background: "linear-gradient(135deg,#00E5FF22,#00E5FF0a)",
                  border: "1px solid #00E5FF55",
                  color: "#00E5FF",
                }}
              >
                Allow
              </button>
              <button
                onClick={() =>
                  saveGeneral({
                    ...generalSettings,
                    updatePermissionAsked: true,
                    autoCheckUpdates: false,
                  })
                }
                className="flex-1 py-2 text-[10px] font-bold uppercase tracking-widest hx-clip-btn transition-all"
                style={{
                  background: "linear-gradient(135deg,#33415544,#1e293b44)",
                  border: "1px solid #475569",
                  color: "#cbd5e1",
                }}
              >
                Not Now
              </button>
            </div>
          </div>
        )}

        {/* Auto-check toggle */}
        <div className="border-t border-hx-border pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-widest text-hx-neon/60">
              Auto-check for updates
            </span>
            <button
              disabled={!updatePermissionAsked}
              onClick={() =>
                saveGeneral({
                  ...generalSettings,
                  autoCheckUpdates: !autoCheck,
                })
              }
              className={`relative w-8 h-4 rounded-full transition-colors ${autoCheck ? "bg-hx-neon/30" : "bg-hx-border"} ${!updatePermissionAsked ? "opacity-40 cursor-not-allowed" : ""}`}
            >
              <div
                className={`absolute top-0.5 w-3 h-3 rounded-full transition-all ${autoCheck ? "left-4 bg-hx-neon" : "left-0.5 bg-hx-dim"}`}
                style={
                  autoCheck ? { boxShadow: "0 0 6px var(--color-hx-neon)" } : {}
                }
              />
            </button>
          </div>
          {lastChecked && (
            <p className="text-[10px] text-hx-dim font-mono mt-1">
              Last checked: {new Date(lastChecked).toLocaleString()}
            </p>
          )}
          {!updatePermissionAsked && (
            <p className="text-[10px] text-hx-dim font-mono mt-1">
              Enable permission above to allow background update checks.
            </p>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex gap-2">
          <button
            onClick={checkForUpdates}
            disabled={checking || installing}
            className={`flex-1 py-2.5 text-[10px] font-bold uppercase tracking-widest hx-clip-btn transition-all flex items-center justify-center gap-1.5 ${checking ? "opacity-40 cursor-wait" : ""}`}
            style={{
              background: "linear-gradient(135deg,#00E5FF22,#00E5FF0a)",
              border: "1px solid #00E5FF55",
              color: "#00E5FF",
            }}
          >
            <RefreshCw size={10} className={checking ? "animate-spin" : ""} />
            {checking ? "Checking..." : "◆ Check for Updates"}
          </button>

          {isNewer && latestRelease && (
            <button
              onClick={() => setConfirmInstall(true)}
              disabled={installing}
              className={`flex-1 py-2.5 text-[10px] font-bold uppercase tracking-widest hx-clip-btn transition-all flex items-center justify-center gap-1.5 ${installing ? "opacity-60 cursor-wait" : ""}`}
              style={{
                background: "linear-gradient(135deg,#00FF8822,#00FF880a)",
                border: "1px solid #00FF8855",
                color: "#00FF88",
              }}
            >
              {installing ? (
                <>
                  <RefreshCw size={10} className="animate-spin" />
                  {installStatus ?? "Updating..."}
                </>
              ) : (
                <>
                  <Download size={10} />◆ Install v{latestRelease.version}
                </>
              )}
            </button>
          )}
        </div>

        {confirmInstall && latestRelease && (
          <div className="border border-hx-border bg-hx-bg px-3 py-3 space-y-3">
            <p className="text-[10px] text-hx-warning font-mono">
              Atlas will download and verify the signed v{latestRelease.version}
              update package, then restart the app to finish applying it.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => void downloadAndInstall()}
                disabled={installing}
                className="flex-1 py-2 text-[10px] font-bold uppercase tracking-widest hx-clip-btn transition-all"
                style={{
                  background: "linear-gradient(135deg,#00FF8822,#00FF880a)",
                  border: "1px solid #00FF8855",
                  color: "#00FF88",
                }}
              >
                Confirm Install
              </button>
              <button
                onClick={() => setConfirmInstall(false)}
                className="flex-1 py-2 text-[10px] font-bold uppercase tracking-widest hx-clip-btn transition-all"
                style={{
                  background: "linear-gradient(135deg,#33415544,#1e293b44)",
                  border: "1px solid #475569",
                  color: "#cbd5e1",
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Status messages */}
        {installStatus && !error && (
          <p className="text-[10px] text-hx-success font-mono">
            {installStatus}
          </p>
        )}
        {error && (
          <p className="text-[10px] text-hx-danger font-mono">{error}</p>
        )}

        {/* GitHub link */}
        <button
          onClick={() => void openExternalUrl(RELEASES_URL)}
          className="w-full flex items-center justify-center gap-1.5 text-[10px] text-hx-muted font-mono hover:text-hx-neon transition-colors cursor-pointer"
        >
          <ExternalLink size={9} />
          View all releases on GitHub
        </button>
      </div>
    </div>
  );
}

function normalizePublishedAt(
  ...candidates: Array<string | undefined>
): string {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const normalized = candidate.trim();
    if (!normalized) continue;
    if (!Number.isNaN(Date.parse(normalized))) {
      return normalized;
    }
  }
  return "";
}

function formatPublishedAt(value: string): string | null {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return null;
  return new Date(parsed).toLocaleDateString();
}
