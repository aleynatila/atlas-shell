import { open as shellOpen } from "@tauri-apps/plugin-shell";
import { Info } from "lucide-react";

export function AboutTab({ appVersion }: { appVersion: string }) {
  return (
    <div>
      <h2 className="text-xs font-black uppercase tracking-[0.2em] text-hx-neon mb-4">
        About
      </h2>
      <div className="bg-hx-panel border border-hx-border p-6 space-y-5 max-w-md">
        <div className="flex items-center gap-3">
          <div
            className="w-3 h-3 rotate-45 bg-hx-neon shrink-0"
            style={{ boxShadow: "0 0 12px #00E5FF" }}
          />
          <span className="text-lg font-black tracking-[0.25em] uppercase text-hx-neon">
            Atlas
          </span>
          <span className="text-xs text-hx-dim font-mono bg-hx-bg border border-hx-border px-2 py-0.5 rounded">
            {`v${appVersion}`}
          </span>
        </div>
        <p className="text-xs text-hx-muted font-mono leading-relaxed">
          A modern SSH client built with Tauri, React, and Rust. Supports
          multi-tab sessions, split terminal views, SCP uploads, quick
          commands, and Solar PuTTY import.
        </p>
        <div className="border-t border-hx-border pt-4 space-y-2 text-[10px] font-mono">
          {[
            ["Framework", "Tauri v2 + React 18"],
            ["Language", "TypeScript + Rust"],
            ["Terminal", "xterm.js"],
            ["Protocol", "SSHv2 (libssh2)"],
            ["Platform", "Windows x64"],
          ].map(([label, value]) => (
            <div
              key={label}
              className="flex justify-between border-b border-hx-border/50 pb-1"
            >
              <span className="text-hx-dim">{label}</span>
              <span className="text-hx-muted">{value}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-hx-border pt-4 mt-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono text-hx-dim">
              Made by
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                shellOpen("https://github.com/aleynatila");
              }}
              className="text-[10px] font-mono text-hx-neon hover:underline cursor-pointer"
            >
              Aleyna Atila
            </button>
          </div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-[10px] font-mono text-hx-dim">
              GitHub
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                shellOpen("https://github.com/aleynatila");
              }}
              className="text-[10px] font-mono text-hx-muted hover:text-hx-neon hover:underline transition-colors cursor-pointer"
            >
              github.com/aleynatila
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2 pt-1">
          <Info size={11} className="text-hx-dim" />
          <span className="text-[10px] text-hx-dim font-mono">
            Settings stored in browser localStorage per origin. Use
            Export/Import (General) to transfer data between dev and
            production builds.
          </span>
        </div>
      </div>
    </div>
  );
}
