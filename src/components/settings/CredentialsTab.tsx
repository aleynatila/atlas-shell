import { Edit2, Key, Trash2 } from "lucide-react";
import { memo, useState } from "react";
import type { Credential } from "../../types";

export const CredentialsTab = memo(function CredentialsTab({
  credentials,
  saveCredentials,
}: {
  credentials: Credential[];
  saveCredentials: (list: Credential[]) => void;
}) {
  const [credForm, setCredForm] = useState({
    label: "",
    user: "root",
    pass: "",
    keyPath: "",
  });
  const [editingCred, setEditingCred] = useState<Credential | null>(null);

  function addCredential() {
    if (!credForm.user) return;
    const c: Credential = {
      id: crypto.randomUUID(),
      label: credForm.label || credForm.user,
      user: credForm.user,
      pass: credForm.pass || undefined,
      keyPath: credForm.keyPath || undefined,
    };
    saveCredentials([c, ...credentials]);
    setCredForm({ label: "", user: "root", pass: "", keyPath: "" });
  }
  function updateCredential() {
    if (!editingCred) return;
    const updated: Credential = {
      ...editingCred,
      label: credForm.label || credForm.user,
      user: credForm.user,
      pass: credForm.pass || undefined,
      keyPath: credForm.keyPath || undefined,
    };
    saveCredentials(
      credentials.map((c) => (c.id === editingCred.id ? updated : c)),
    );
    setEditingCred(null);
    setCredForm({ label: "", user: "root", pass: "", keyPath: "" });
  }
  function removeCredential(id: string) {
    saveCredentials(credentials.filter((c) => c.id !== id));
  }

  return (
    <div>
      <h2 className="text-xs font-black uppercase tracking-[0.2em] text-hx-neon mb-4">
        Credentials
      </h2>
      <div className="grid grid-cols-2 gap-4">
        {/* Form */}
        <div className="bg-hx-panel border border-hx-border p-4 space-y-3">
          <p className="text-[10px] font-mono uppercase tracking-widest text-hx-neon/60">
            {editingCred ? "Edit Credential" : "New Credential"}
          </p>
          {[
            {
              label: "Label",
              key: "label" as const,
              placeholder: "production-root",
              type: "text",
            },
            {
              label: "Username",
              key: "user" as const,
              placeholder: "root",
              type: "text",
            },
            {
              label: "Password",
              key: "pass" as const,
              placeholder: "optional",
              type: "password",
            },
            {
              label: "Key Path",
              key: "keyPath" as const,
              placeholder: "/home/.ssh/id_rsa",
              type: "text",
            },
          ].map(({ label, key, placeholder, type }) => (
            <div key={key}>
              <label className="block text-[10px] font-mono uppercase tracking-widest text-hx-neon/50 mb-1">
                {label}
              </label>
              <input
                type={type}
                placeholder={placeholder}
                value={String(credForm[key])}
                onChange={(e) =>
                  setCredForm((f) => ({ ...f, [key]: e.target.value }))
                }
                className="hx-input w-full bg-hx-bg border border-hx-border px-3 py-1.5 text-xs"
              />
            </div>
          ))}
          <div className="flex gap-2 pt-1">
            {editingCred && (
              <button
                onClick={() => {
                  setEditingCred(null);
                  setCredForm({
                    label: "",
                    user: "root",
                    pass: "",
                    keyPath: "",
                  });
                }}
                className="flex-1 py-1.5 text-[10px] uppercase tracking-widest text-hx-muted border border-hx-border hover:text-hx-text transition-colors hx-clip-btn"
              >
                Cancel
              </button>
            )}
            <button
              onClick={editingCred ? updateCredential : addCredential}
              className="flex-1 py-1.5 text-[10px] font-bold uppercase tracking-widest hx-clip-btn transition-all"
              style={{
                background: "linear-gradient(135deg,#00E5FF22,#00E5FF0a)",
                border: "1px solid #00E5FF55",
                color: "#00E5FF",
              }}
            >
              {editingCred ? "◆ Update" : "◆ Add"}
            </button>
          </div>
        </div>
        {/* List */}
        <div className="space-y-2">
          {credentials.length === 0 && (
            <p className="text-hx-dim text-xs font-mono">
              No credentials saved.
            </p>
          )}
          {credentials.map((c) => (
            <div
              key={c.id}
              className="flex items-center gap-3 p-3 bg-hx-panel border border-hx-border"
            >
              <Key size={11} className="text-hx-neon/60 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-mono text-hx-text truncate">
                  {c.label}
                </div>
                <div className="text-[10px] text-hx-muted">
                  {c.user}
                  {c.keyPath ? " · key" : ""}
                </div>
              </div>
              <button
                onClick={() => {
                  setEditingCred(c);
                  setCredForm({
                    label: c.label,
                    user: c.user,
                    pass: c.pass || "",
                    keyPath: c.keyPath || "",
                  });
                }}
                className="p-1 text-hx-dim hover:text-hx-neon transition-colors"
              >
                <Edit2 size={11} />
              </button>
              <button
                onClick={() => removeCredential(c.id)}
                className="p-1 text-hx-dim hover:text-hx-danger transition-colors"
              >
                <Trash2 size={11} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
