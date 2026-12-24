// Section "Final Design" — generated from Figma.
// To regenerate: node tools/figma/generate.mjs mikulich-en --sections

export default function FinalDesign() {
  return (
    <>
      {/* Mobile */}
      <div className="figma-page md:hidden">
      {/* Ivan, 24.12: on phones (under 600) the section fills the whole screen while the scene plays. lvh: no gap
          when the browser bars hide; 72 px: the 56 px header never covers the text */}
      <div className="max-[600px]:min-h-[100lvh] max-[600px]:!py-[72px]" style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: "40px", justifyContent: "center", alignItems: "center", padding: "32px 20px 32px 20px", background: "#06181e", overflow: "hidden" }}>
        <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: "32px", justifyContent: "center", alignItems: "center" }}>
          <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: "8px", alignItems: "center" }}>
            <h2 style={{ alignSelf: "stretch", width: "min-content", minWidth: "100%", fontSize: "24px", lineHeight: "32px", fontWeight: 700, textAlign: "center", color: "#f1f5f9" }}>{`Final Concept`}</h2>
            <p style={{ alignSelf: "stretch", width: "min-content", minWidth: "100%", fontSize: "16px", lineHeight: "24px", fontWeight: 400, textAlign: "center", color: "#94a3b8" }}>{`The precisely refined silhouette contour integrated within the initials echoes the surgeon’s meticulous, almost jewelry-like approach to work, reflecting his attention to detail and ability to shape ideal lines of feminine beauty`}</p>
          </div>
          <div style={{ alignSelf: "stretch", aspectRatio: "335 / 138.41", display: "flex", flexDirection: "column", alignItems: "flex-start", background: "#06181e", borderRadius: "25.51px", overflow: "hidden" }}>
            <div style={{ alignSelf: "stretch", aspectRatio: "3904 / 1613", backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat", backgroundImage: "url(/m/a/c58881612f8b017f319e29743225c4c256aff9c5.webp)" }} />
          </div>
        </div>
      </div>
      </div>
      {/* Tablet */}
      <div className="figma-page hidden md:block xl:hidden">
      <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: "40px", justifyContent: "center", alignItems: "center", padding: "40px 40px 40px 40px", background: "#06181e", overflow: "hidden" }}>
        <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: "32px", justifyContent: "center", alignItems: "center" }}>
          <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: "8px", alignItems: "center" }}>
            <h2 style={{ alignSelf: "stretch", width: "min-content", minWidth: "100%", fontSize: "24px", lineHeight: "32px", fontWeight: 700, textAlign: "center", color: "#f1f5f9" }}>{`Final Concept`}</h2>
            <p style={{ alignSelf: "stretch", width: "min-content", minWidth: "100%", fontSize: "16px", lineHeight: "24px", fontWeight: 400, textAlign: "center", color: "#94a3b8" }}>{`The precisely refined silhouette contour integrated within the initials echoes the surgeon’s meticulous, almost jewelry-like approach to work, reflecting his attention to detail and ability to shape ideal lines of feminine beauty`}</p>
          </div>
          <div style={{ alignSelf: "stretch", maxWidth: "1000px", margin: "0 auto", width: "100%", flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", background: "#06181e", borderRadius: "25.51px", overflow: "hidden" }}>
            <div style={{ alignSelf: "stretch", aspectRatio: "3904 / 1613", backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat", backgroundImage: "url(/a/c58881612f8b017f319e29743225c4c256aff9c5.webp)" }} />
          </div>
        </div>
      </div>
      </div>
      {/* Desktop */}
      <div className="figma-page hidden xl:block">
      <div style={{ alignSelf: "stretch", height: "803px", flexShrink: 0, display: "flex", flexDirection: "column", gap: "40px", justifyContent: "center", alignItems: "center", padding: "100px 122px 100px 122px", background: "#06181e", overflow: "hidden" }}>
        <div style={{ width: "1024px", display: "flex", flexDirection: "column", gap: "40px", justifyContent: "center", alignItems: "center" }}>
          <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: "16px", alignItems: "center" }}>
            <h2 style={{ alignSelf: "stretch", width: "min-content", minWidth: "100%", fontSize: "36px", lineHeight: "40px", fontWeight: 700, textAlign: "center", color: "#cdd1d2" }}>{`Final Concept`}</h2>
            <p style={{ width: "1050px", fontSize: "20px", lineHeight: "28px", fontWeight: 400, textAlign: "center", color: "#80898c" }}>{`The precisely refined silhouette contour integrated within the initials echoes the surgeon’s meticulous, almost jewelry-like approach to work, reflecting his attention to detail and ability to shape ideal lines of feminine beauty`}</p>
          </div>
          <div data-lightbox="" role="button" tabIndex={0} style={{ width: "1024px", display: "flex", flexDirection: "column", alignItems: "flex-start", padding: "24px 24px 24px 24px", background: "#06181e", borderRadius: "24px", overflow: "hidden", cursor: "zoom-in" }}>
            <div style={{ width: "976px", height: "403.25px", flexShrink: 0, backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat", backgroundImage: "url(/a/c58881612f8b017f319e29743225c4c256aff9c5.webp)" }} />
          </div>
        </div>
      </div>
      </div>
    </>
  );
}
