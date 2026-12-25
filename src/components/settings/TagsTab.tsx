import { Edit2, Trash2 } from "lucide-react";
import { memo, useState } from "react";
import { COLOR_PAIRS, NEON_COLORS, type Tag } from "../../types";

export const TagsTab = memo(function TagsTab({
  tags,
  saveTags,
  darkMode,
}: {
  tags: Tag[];
  saveTags: (list: Tag[]) => void;
  darkMode: boolean;
}) {
  const [tagForm, setTagForm] = useState({ name: "", color: NEON_COLORS[0] });
  const [editingTag, setEditingTag] = useState<Tag | null>(null);

  function addTag() {
    if (!tagForm.name) return;
    const t: Tag = {
      id: crypto.randomUUID(),
      name: tagForm.name,
      color: tagForm.color ?? NEON_COLORS[0]!,
    };
    saveTags([t, ...tags]);
    setTagForm({ name: "", color: NEON_COLORS[0]! });
  }
  function updateTag() {
    if (!editingTag) return;
    saveTags(
      tags.map((t) =>
        t.id === editingTag.id
          ? {
              ...editingTag,
              name: tagForm.name,
              color: tagForm.color ?? NEON_COLORS[0]!,
            }
          : t,
      ),
    );
    setEditingTag(null);
    setTagForm({ name: "", color: NEON_COLORS[0]! });
  }
  function removeTag(id: string) {
    saveTags(tags.filter((t) => t.id !== id));
  }

  return (
    <div>
      <h2 className="text-xs font-black uppercase tracking-[0.2em] text-hx-neon mb-4">
        Tags
      </h2>
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-hx-panel border border-hx-border p-4 space-y-3">
          <p className="text-[10px] font-mono uppercase tracking-widest text-hx-neon/60">
            {editingTag ? "Edit Tag" : "New Tag"}
          </p>
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-widest text-hx-neon/50 mb-1">
              Name
            </label>
            <input
              type="text"
              placeholder="production"
              value={tagForm.name}
              onChange={(e) =>
                setTagForm((f) => ({ ...f, name: e.target.value }))
              }
              className="hx-input w-full bg-hx-bg border border-hx-border px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[10px] font-mono uppercase tracking-widest text-hx-neon/50 mb-2">
              Color
            </label>
            <div className="flex gap-3">
              {COLOR_PAIRS.map(({ dark: canonical, light: lightC }) => {
                const c = darkMode ? canonical : lightC;
                const isSelected = tagForm.color === canonical;
                return (
                  <button
                    key={canonical}
                    onClick={() =>
                      setTagForm((f) => ({ ...f, color: canonical }))
                    }
                    className="w-5 h-5 rotate-45 transition-all hover:scale-110"
                    style={{
                      background: c,
                      boxShadow: isSelected ? `0 0 10px ${c}` : "none",
                      outline: isSelected
                        ? `2px solid ${c}`
                        : "2px solid transparent",
                      outlineOffset: "2px",
                    }}
                  />
                );
              })}
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            {editingTag && (
              <button
                onClick={() => {
                  setEditingTag(null);
                  setTagForm({ name: "", color: NEON_COLORS[0] });
                }}
                className="flex-1 py-1.5 text-[10px] uppercase tracking-widest text-hx-muted border border-hx-border hover:text-hx-text transition-colors hx-clip-btn"
              >
                Cancel
              </button>
            )}
            <button
              onClick={editingTag ? updateTag : addTag}
              className="flex-1 py-1.5 text-[10px] font-bold uppercase tracking-widest hx-clip-btn transition-all"
              style={{
                background: `linear-gradient(135deg,${tagForm.color}22,${tagForm.color}0a)`,
                border: `1px solid ${tagForm.color}55`,
                color: tagForm.color,
              }}
            >
              {editingTag ? "◆ Update" : "◆ Add"}
            </button>
          </div>
        </div>
        <div className="space-y-2">
          {tags.length === 0 && (
            <p className="text-hx-dim text-xs font-mono">
              No tags saved.
            </p>
          )}
          {tags.map((t) => (
            <div
              key={t.id}
              className="flex items-center gap-3 p-3 bg-hx-panel border border-hx-border"
            >
              <div
                className="w-2 h-2 rotate-45 shrink-0"
                style={{ background: t.color }}
              />
              <span className="flex-1 text-xs font-mono text-hx-text">
                {t.name}
              </span>
              <button
                onClick={() => {
                  setEditingTag(t);
                  setTagForm({ name: t.name, color: t.color });
                }}
                className="p-1 text-hx-dim hover:text-hx-neon transition-colors"
              >
                <Edit2 size={11} />
              </button>
              <button
                onClick={() => removeTag(t.id)}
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
