"use client";

import { useState } from "react";
import { Globe, Lock } from "lucide-react";
import { Button, Field, Input, Modal, Textarea, Toggle } from "../ui";

export interface SaveMeta {
  name: string;
  description: string;
  tags: string[];
  isPublic: boolean;
}

export function SaveDialog({
  open,
  onClose,
  initial,
  onSave,
  saving,
  hasReport,
  publishIntent,
}: {
  open: boolean;
  onClose: () => void;
  initial: SaveMeta;
  onSave: (m: SaveMeta) => void;
  saving: boolean;
  hasReport: boolean;
  publishIntent?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={publishIntent || initial.isPublic ? "Publish to the Community" : "Save strategy"}>
      <SaveForm initial={{ ...initial, isPublic: publishIntent ? true : initial.isPublic }} onClose={onClose} onSave={onSave} saving={saving} hasReport={hasReport} />
    </Modal>
  );
}

function SaveForm({ initial, onClose, onSave, saving, hasReport }: { initial: SaveMeta; onClose: () => void; onSave: (m: SaveMeta) => void; saving: boolean; hasReport: boolean }) {
  const [m, setM] = useState(initial);
  const [tags, setTags] = useState(initial.tags.join(", "));
  return (
    <>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ ...m, tags: tags.split(",").map((t) => t.trim()).filter(Boolean) });
        }}
      >
        <Field label="Name">
          <Input autoFocus required maxLength={80} value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} />
        </Field>
        <Field label="Description" hint={m.isPublic ? "Explain the idea, when it works and when it doesn't. Honest descriptions get more forks." : undefined}>
          <Textarea rows={4} maxLength={2000} value={m.description} onChange={(e) => setM({ ...m, description: e.target.value })} placeholder="What is the edge? Which market regime does it like?" />
        </Field>
        <Field label="Tags" hint="Comma separated, up to 6 — e.g. trend, crypto, rsi">
          <Input value={tags} onChange={(e) => setTags(e.target.value)} />
        </Field>
        <div className="flex items-start gap-3 rounded-xl border border-line bg-surface/50 p-3.5">
          {m.isPublic ? <Globe className="mt-0.5 size-4 text-accent-2" /> : <Lock className="mt-0.5 size-4 text-ink-3" />}
          <div className="flex-1">
            <Toggle checked={m.isPublic} onChange={(v) => setM({ ...m, isPublic: v })} label={<span className="font-medium text-ink">Public</span>} />
            <p className="mt-1 text-[12px] leading-relaxed text-ink-3">
              Public bots appear in the Community with their rules, backtest stats and equity curve. Others can re-run and fork them. No-code strategies are re-verified on our server; code strategies show as “self-reported”.
            </p>
          </div>
        </div>
        {!hasReport && m.isPublic && <p className="text-[12px] text-warn">Run a backtest first so the Community card shows your results.</p>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            {m.isPublic ? "Publish" : "Save"}
          </Button>
        </div>
      </form>
    </>
  );
}
