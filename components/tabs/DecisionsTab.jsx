"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SectionLabel, AccentLine, TabHeading, Attachments, EmptyNote } from "@/components/shared";

const btnBase = {
  fontFamily: "'Sen',sans-serif", fontSize: 11, letterSpacing: 2, textTransform: "uppercase",
  padding: "12px 22px", border: "none", cursor: "pointer", fontWeight: 700, transition: "background 0.2s",
};

function OptionCard({ option, selected, onSelect, readOnly }) {
  const border = selected ? "2px solid #722F37" : "1px solid rgba(0,0,0,0.1)";
  return (
    <div
      role={readOnly ? undefined : "radio"}
      aria-checked={readOnly ? undefined : selected}
      tabIndex={readOnly ? undefined : 0}
      onClick={readOnly ? undefined : onSelect}
      onKeyDown={readOnly ? undefined : e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); onSelect(); } }}
      style={{
        border, padding: selected ? 19 : 20, background: "#fff", cursor: readOnly ? "default" : "pointer",
        display: "flex", flexDirection: "column", gap: 10, position: "relative", outline: "none",
      }}
    >
      {!readOnly && (
        <span style={{
          position: "absolute", top: 16, right: 16, width: 18, height: 18, borderRadius: "50%",
          border: selected ? "6px solid #722F37" : "2px solid rgba(0,0,0,0.25)", boxSizing: "border-box", background: "#fff",
        }} />
      )}
      {option.images.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginRight: readOnly ? 0 : 28 }}>
          {option.images.map((img, i) => (
            <a key={i} href={img.href} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()} style={{ display: "block", lineHeight: 0 }}>
              <img
                src={img.href}
                alt={img.name}
                loading="lazy"
                style={{ width: option.images.length === 1 ? "100%" : 96, height: option.images.length === 1 ? 160 : 72, objectFit: "cover", display: "block", background: "#f1ede8" }}
              />
            </a>
          ))}
        </div>
      )}
      <div style={{ paddingRight: readOnly ? 0 : 28 }}>
        <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 21, fontWeight: 500, lineHeight: 1.2 }}>{option.name}</div>
        {option.priceLabel && <div style={{ fontSize: 14, color: "#722F37", marginTop: 4, fontWeight: 600 }}>{option.priceLabel}</div>}
      </div>
      {option.included && (
        <div>
          <div style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: "#96734e", marginBottom: 4 }}>What's included</div>
          <div style={{ fontSize: 13, color: "#444", lineHeight: 1.7, whiteSpace: "pre-line" }}>{option.included}</div>
        </div>
      )}
      {option.notes && <div style={{ fontSize: 13, color: "#666", lineHeight: 1.7, whiteSpace: "pre-line" }}>{option.notes}</div>}
      {option.availability && <div style={{ fontSize: 12, color: "#888", fontStyle: "italic" }}>{option.availability}</div>}
      {option.link && (
        <a href={option.link} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
          style={{ fontSize: 11, letterSpacing: 2, textTransform: "uppercase", color: "#722F37", textDecoration: "none", borderBottom: "1px solid rgba(114,47,55,0.3)", alignSelf: "flex-start", paddingBottom: 1 }}>
          View details
        </a>
      )}
    </div>
  );
}

function OptionsGrid({ options, selectedId, onSelect, readOnly }) {
  if (options.length === 0) return null;
  return (
    <div role={readOnly ? undefined : "radiogroup"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 14, marginTop: 20 }}>
      {options.map(o => (
        <OptionCard key={o.id} option={o} selected={o.id === selectedId} onSelect={() => onSelect(o.id)} readOnly={readOnly} />
      ))}
    </div>
  );
}

function DecisionForm({ item, onSaved, onCancel }) {
  const [choice, setChoice] = useState(item.choiceId ?? null);
  const [comment, setComment] = useState(item.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const canSubmit = !busy && (!!choice || comment.trim().length > 0);

  const submit = async e => {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: item.id, optionId: choice, comment: comment.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Something went wrong. Please try again.");
      onSaved(json.item);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <OptionsGrid options={item.options} selectedId={choice} onSelect={id => setChoice(prev => (prev === id ? null : id))} />
      <label style={{ display: "block", marginTop: 22 }}>
        <div style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: "#96734e", marginBottom: 8 }}>
          {item.options.length > 0 ? "Anything to add? (optional)" : "Your answer"}
        </div>
        <textarea
          value={comment}
          onChange={e => setComment(e.target.value)}
          maxLength={2000}
          rows={3}
          placeholder={item.options.length > 0 ? "A question, a preference, or a note for us" : "Write your answer here"}
          style={{
            width: "100%", boxSizing: "border-box", fontFamily: "'Sen',sans-serif", fontSize: 14, lineHeight: 1.6,
            padding: "12px 14px", border: "1px solid rgba(0,0,0,0.12)", borderRadius: 0, background: "#fff", outline: "none", resize: "vertical",
          }}
          onFocus={e => (e.currentTarget.style.borderColor = "#722F37")}
          onBlur={e => (e.currentTarget.style.borderColor = "rgba(0,0,0,0.12)")}
        />
      </label>
      {error && <div style={{ fontSize: 13, color: "#722F37", marginTop: 10, lineHeight: 1.5 }}>{error}</div>}
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 16, flexWrap: "wrap" }}>
        <button type="submit" disabled={!canSubmit} style={{ ...btnBase, background: canSubmit ? "#722F37" : "rgba(114,47,55,0.35)", color: "#fff", cursor: canSubmit ? "pointer" : "default" }}>
          {busy ? "Saving..." : item.status === "answered" ? "Save new answer" : "Submit"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} style={{ ...btnBase, background: "transparent", color: "#888", fontWeight: 400, padding: "12px 10px" }}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function DecisionCard({ item, onSaved }) {
  const [editing, setEditing] = useState(false);
  const answered = item.status === "answered";
  const chosen = answered ? item.options.find(o => o.id === item.choiceId) : null;
  const showForm = !answered || editing;

  return (
    <div style={{ border: "1px solid rgba(0,0,0,0.08)", padding: "26px 28px", marginBottom: 16, background: answered && !editing ? "rgba(90,138,90,0.03)" : "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
        <span style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: answered ? "#5a8a5a" : "#722F37", fontWeight: 600 }}>
          {answered ? "Decided" : item.category || "Decision"}
        </span>
        {!answered && item.decideByLabel && <div style={{ fontSize: 12, color: "#888" }}>Decide by {item.decideByLabel}</div>}
        {answered && item.respondedOnLabel && <div style={{ fontSize: 12, color: "#888" }}>Answered {item.respondedOnLabel}</div>}
      </div>
      <h3 style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 24, fontWeight: 400, margin: "0 0 10px", lineHeight: 1.2 }}>{item.title}</h3>
      {item.summary && <p style={{ fontSize: 14, color: "#555", margin: "0 0 12px", lineHeight: 1.75, whiteSpace: "pre-line" }}>{item.summary}</p>}
      {item.recommendation && (
        <div style={{ borderLeft: "2px solid #B8977E", padding: "8px 14px", margin: "14px 0", background: "rgba(184,151,126,0.07)" }}>
          <div style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: "#96734e", marginBottom: 4 }}>Our recommendation</div>
          <div style={{ fontSize: 13, color: "#444", lineHeight: 1.7, whiteSpace: "pre-line" }}>{item.recommendation}</div>
        </div>
      )}
      <Attachments files={item.attachments} />

      {showForm ? (
        <DecisionForm
          item={item}
          onCancel={answered ? () => setEditing(false) : null}
          onSaved={saved => { setEditing(false); onSaved(saved); }}
        />
      ) : (
        <div style={{ marginTop: 18 }}>
          {chosen ? (
            <div>
              <div style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: "#96734e", marginBottom: 8 }}>Your choice</div>
              <div style={{ maxWidth: 360 }}>
                <OptionCard option={chosen} selected readOnly />
              </div>
            </div>
          ) : (
            item.options.length > 0 && <div style={{ fontSize: 13, color: "#888", fontStyle: "italic" }}>No option selected</div>
          )}
          {item.comment && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: "#96734e", marginBottom: 6 }}>Your comment</div>
              <div style={{ fontSize: 14, color: "#444", lineHeight: 1.7, whiteSpace: "pre-line" }}>{item.comment}</div>
            </div>
          )}
          <button type="button" onClick={() => setEditing(true)} style={{ ...btnBase, marginTop: 18, background: "transparent", color: "#722F37", border: "1px solid rgba(114,47,55,0.4)", fontWeight: 600 }}>
            Change answer
          </button>
        </div>
      )}
    </div>
  );
}

export default function DecisionsTab({ data }) {
  const router = useRouter();
  // Answers saved in this session, keyed by item id. They are laid over the
  // server payload until the server reflects them, so a refresh that happens
  // to serve a not-yet-refreshed cache cannot flip a decided item back.
  const [saved, setSaved] = useState({});
  const items = (data.decisions || []).map(it => {
    const s = saved[it.id];
    if (!s) return it;
    if (it.status === "answered" && it.choiceId === s.choiceId && it.comment === s.comment) return it;
    return { ...it, ...s };
  });
  useEffect(() => {
    // Drop overrides the server has caught up with.
    setSaved(prev => {
      const next = { ...prev };
      let changed = false;
      for (const it of data.decisions || []) {
        const s = next[it.id];
        if (s && it.status === "answered" && it.choiceId === s.choiceId && it.comment === s.comment) { delete next[it.id]; changed = true; }
      }
      return changed ? next : prev;
    });
  }, [data.decisions]);

  const onSaved = result => {
    // The server has confirmed the write: show it at once, then refresh so the
    // badge and Overview pick it up from the (now expired) cache.
    setSaved(prev => ({ ...prev, [result.id]: result }));
    router.refresh();
  };

  const needed = items.filter(i => i.status === "live");
  const decided = items.filter(i => i.status === "answered");

  return (
    <div>
      <TabHeading
        title="Choices we need you to make"
        intro="Pick the option you prefer, add a comment if you like, and submit. You can change an answer until we close the decision."
      />

      <div style={{ marginBottom: 48 }}>
        <SectionLabel>Decisions needed</SectionLabel>
        <AccentLine />
        {needed.length === 0 && <EmptyNote>Nothing waiting on you right now.</EmptyNote>}
        {needed.map(item => <DecisionCard key={item.id} item={item} onSaved={onSaved} />)}
      </div>

      {decided.length > 0 && (
        <div>
          <SectionLabel>Decided</SectionLabel>
          <AccentLine />
          {decided.map(item => <DecisionCard key={item.id} item={item} onSaved={onSaved} />)}
        </div>
      )}
    </div>
  );
}
