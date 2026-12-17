"use client";
export const PrintButton = ({ label = "Print or save as PDF" }: { label?: string }) => (
  <button type="button" onClick={() => window.print()} style={{ background: "#cbae76", color: "#160f1c", border: 0, borderRadius: 999, padding: "10px 20px", fontWeight: 600, cursor: "pointer" }}>{label}</button>
);
