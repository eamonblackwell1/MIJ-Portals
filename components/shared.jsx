export function SectionLabel({ children }) {
  return (
    <div style={{ fontFamily: "'Sen',sans-serif", fontSize: 11, letterSpacing: 4, textTransform: "uppercase", color: "#722F37", marginBottom: 16 }}>
      {children}
    </div>
  );
}

export function AccentLine({ dark }) {
  return <div style={{ width: 40, height: 2, background: dark ? "#B8977E" : "#722F37", marginBottom: 28 }} />;
}

export function PriorityBadge({ priority }) {
  const c = {
    high: { bg: "rgba(114,47,55,0.1)", color: "#722F37", t: "High Priority" },
    medium: { bg: "rgba(184,151,126,0.15)", color: "#96734e", t: "Medium" },
    low: { bg: "rgba(26,26,26,0.06)", color: "#888", t: "Upcoming" },
  };
  const s = c[priority] || c.low;
  return (
    <span style={{ display: "inline-block", fontSize: 10, letterSpacing: 2, textTransform: "uppercase", fontFamily: "'Sen',sans-serif", background: s.bg, color: s.color, padding: "4px 10px", fontWeight: 600 }}>
      {s.t}
    </span>
  );
}

export function StatusDot({ color = "#722F37" }) {
  return (
    <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: color, marginRight: 10, flexShrink: 0 }} />
  );
}

// Large client-facing heading at the top of a tab, with an optional one-line intro.
export function TabHeading({ title, intro }) {
  return (
    <div style={{ marginBottom: 40 }}>
      <h2 style={{ fontFamily: "'Cormorant Garamond',serif", fontSize: "clamp(28px,4vw,38px)", fontWeight: 300, margin: "0 0 14px", lineHeight: 1.15, color: "#1a1a1a" }}>
        {title}
      </h2>
      <AccentLine />
      {intro && <p style={{ fontSize: 14, color: "#888", lineHeight: 1.7, margin: "-10px 0 0" }}>{intro}</p>}
    </div>
  );
}

export function EmptyNote({ children }) {
  return <p style={{ fontSize: 13, color: "#aaa", fontStyle: "italic" }}>{children}</p>;
}

// Attachment links. Notion-hosted files point at /api/file/..., which resolves
// a fresh URL on each click; external links open directly.
export function Attachments({ files }) {
  if (!files || files.length === 0) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
      {files.map((f, i) => (
        <a
          key={i}
          href={f.href}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "inline-flex", alignItems: "center", gap: 8, fontSize: 12, color: "#1a1a1a", textDecoration: "none",
            border: "1px solid rgba(0,0,0,0.1)", padding: "7px 12px", background: "#fff", maxWidth: "100%",
          }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = "#722F37"; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(0,0,0,0.1)"; }}
        >
          <span style={{ color: "#722F37", fontSize: 11 }}>{f.external ? "↗" : "⤓"}</span>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{f.name}</span>
        </a>
      ))}
    </div>
  );
}
