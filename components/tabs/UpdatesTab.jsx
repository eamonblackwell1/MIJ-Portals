"use client";
import { useState } from "react";
import { TabHeading, Attachments, EmptyNote } from "@/components/shared";

export default function UpdatesTab({ data }) {
  const updates = data.updates || [];
  const categories = [...new Set(updates.map(u => u.category).filter(Boolean))];
  const [filter, setFilter] = useState("all");
  const visible = filter === "all" ? updates : updates.filter(u => u.category === filter);

  const chip = (key, label) => (
    <button key={key} onClick={() => setFilter(key)} style={{
      fontFamily: "'Sen',sans-serif", fontSize: 11, letterSpacing: 1, textTransform: "uppercase",
      padding: "8px 14px", cursor: "pointer",
      background: filter === key ? "#1a1a1a" : "transparent",
      color: filter === key ? "#FAF8F5" : "#888",
      border: "1px solid rgba(0,0,0,0.12)", marginRight: -1, marginBottom: 6,
    }}>
      {label}
    </button>
  );

  return (
    <div>
      <TabHeading
        title="Answers and information from us"
        intro="Answers to your questions and things we want you to know, newest first."
      />

      {categories.length > 1 && (
        <div style={{ display: "flex", flexWrap: "wrap", marginBottom: 28 }}>
          {chip("all", "All")}
          {categories.map(c => chip(c, c))}
        </div>
      )}

      {visible.length === 0 && <EmptyNote>Nothing here yet.</EmptyNote>}

      {visible.map(u => (
        <div key={u.id} style={{ border: "1px solid rgba(0,0,0,0.08)", padding: "24px 28px", marginBottom: 14, background: "#fff" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 8 }}>
            <span style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: "#96734e", fontWeight: 600 }}>{u.category || "Update"}</span>
            {u.createdLabel && <div style={{ fontSize: 12, color: "#888" }}>{u.createdLabel}</div>}
          </div>
          <h3 style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: 24, fontWeight: 400, margin: "0 0 10px", lineHeight: 1.2 }}>{u.title}</h3>
          {u.question && (
            <div style={{ borderLeft: "2px solid rgba(0,0,0,0.12)", padding: "6px 14px", margin: "12px 0 14px", color: "#666", fontSize: 13, lineHeight: 1.7, fontStyle: "italic", whiteSpace: "pre-line" }}>
              <span style={{ fontStyle: "normal", fontSize: 10, letterSpacing: 2, textTransform: "uppercase", color: "#96734e", display: "block", marginBottom: 4 }}>You asked</span>
              {u.question}
            </div>
          )}
          {u.summary && <p style={{ fontSize: 14, color: "#444", margin: 0, lineHeight: 1.75, whiteSpace: "pre-line" }}>{u.summary}</p>}
          <Attachments files={u.attachments} />
        </div>
      ))}
    </div>
  );
}
