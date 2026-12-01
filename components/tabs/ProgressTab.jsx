"use client";
import { SectionLabel, AccentLine, StatusDot, PriorityBadge, TabHeading, EmptyNote } from "@/components/shared";

// A task the couple owns (MIJ Tasks, Owner = Client).
function ClientTask({ t }) {
  const resolved = t.status === "resolved";
  return (
    <div style={{ border: "1px solid rgba(0,0,0,0.08)", padding: "20px 24px", marginBottom: 12, opacity: resolved ? 0.6 : 1, background: "#fff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
        {resolved
          ? <span style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: "#5a8a5a", fontWeight: 600 }}>Done</span>
          : <PriorityBadge priority={t.priority} />}
        <div style={{ fontSize: 12, color: t.overdue ? "#722F37" : "#888", fontWeight: t.overdue ? 600 : 400 }}>
          {resolved || !t.deadline ? "" : t.overdue ? `Was due ${t.deadline}` : `by ${t.deadline}`}
        </div>
      </div>
      <div style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 21, fontWeight: 400, textDecoration: resolved ? "line-through" : "none", lineHeight: 1.2 }}>{t.title}</div>
      {t.description && <p style={{ fontSize: 13, color: "#666", margin: "6px 0 0", lineHeight: 1.7 }}>{t.description}</p>}
    </div>
  );
}

export default function ProgressTab({ data }) {
  const clientTasks = data.clientTasks || [];
  const open = clientTasks.filter(t => t.status !== "resolved");
  const done = clientTasks.filter(t => t.status === "resolved");

  return (
    <div>
      <TabHeading
        title="Things we need from you"
        intro="Tasks that are yours to do. When one is done, let us know and we will tick it off here."
      />

      <div style={{ marginBottom: 48 }}>
        <SectionLabel>Your tasks</SectionLabel>
        <AccentLine />
        {open.length === 0 && <EmptyNote>Nothing needed from you right now.</EmptyNote>}
        {open.map(t => <ClientTask key={t.id} t={t} />)}
        {done.map(t => <ClientTask key={t.id} t={t} />)}
      </div>

      <div style={{ marginBottom: 48 }}>
        <SectionLabel>What we are working on</SectionLabel>
        <AccentLine />
        {data.inProgress.length === 0 && <EmptyNote>Nothing in progress right now.</EmptyNote>}
        {data.inProgress.map(p => (
          <div key={p.id} style={{ padding: "16px 0", borderBottom: "1px solid rgba(0,0,0,0.05)" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
              <StatusDot color={p.status === "Blocked" ? "#B8977E" : "#722F37"} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, lineHeight: 1.6 }}>{p.task}</div>
                <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
                  {p.owner}{p.status === "Blocked" ? " · Waiting on a vendor" : ""}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div>
        <SectionLabel>Completed</SectionLabel>
        <AccentLine />
        {data.completed.length === 0 && <EmptyNote>Nothing completed yet.</EmptyNote>}
        {data.completed.map(c => (
          <div key={c.id} style={{ padding: "10px 0", borderBottom: "1px solid rgba(0,0,0,0.04)" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
              <span style={{ color: "#5a8a5a", fontSize: 13, flexShrink: 0 }}>✓</span>
              <div style={{ flex: 1, fontSize: 13, color: "#666" }}>{c.task}</div>
              <div style={{ fontSize: 11, color: "#aaa", whiteSpace: "nowrap" }}>{c.date}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
