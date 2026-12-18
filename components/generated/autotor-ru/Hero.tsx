// Section "Hero" — generated from Figma.
// To regenerate: node tools/figma/generate.mjs autotor-ru --sections
// Hand edits (17.12, phone/tablet): data-hero-shot="m" / data-hero-title marks for AutotorHero;
// the hero picture loads at once (eager, high priority), <picture> gives the hidden size a 1px gif.

export default function Hero() {
  return (
    <>
      {/* Mobile */}
      <div className="figma-page md:hidden">
      <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "48px 20px 48px 20px", backgroundImage: "linear-gradient(138.91deg, #6ddfcb 0%, #369887 100%)", overflow: "hidden", position: "relative" }}>
        <div style={{ position: "absolute", left: "0%", right: "0%", top: "0%", bottom: "0%", flexShrink: 0, backgroundImage: "linear-gradient(180deg, rgba(78, 193, 173, 0) 0%, rgba(44, 47, 48, 0.408) 62.5%, rgba(0, 0, 0, 0.6) 100%)" }} />
        <div style={{ position: "relative", alignSelf: "stretch", display: "flex", flexDirection: "column", gap: "2px", alignItems: "center" }}>
          <div data-hero-shot="m" style={{ alignSelf: "stretch", aspectRatio: "347 / 197", position: "relative", overflow: "hidden" }}>
            <picture><source media="(min-width: 1280px)" srcSet="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" /><img src="/a/23fba15410e9396f49b111b8154ae779b090e4da.webp" alt="Сервис Autotor.pl на ноутбуке" loading="eager" fetchPriority="high" decoding="async" style={{ position: "absolute", left: "0.14%", top: "-3.55%", width: "99.71%", height: "101.27%", maxWidth: "none" }} /></picture>
          </div>
          <h1 data-hero-title style={{ alignSelf: "stretch", width: "min-content", minWidth: "100%", fontSize: "16px", lineHeight: "24px", fontWeight: 600, textAlign: "center", color: "#ffffff" }}>{`Разработка Платных Функций для Autotor.pl — UX/UI Дизайн, Монетизация`}</h1>
        </div>
      </div>
      </div>
      {/* Tablet */}
      <div className="figma-page hidden md:block xl:hidden">
      <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "64px 20px 64px 20px", backgroundImage: "linear-gradient(138.91deg, #6ddfcb 0%, #369887 100%)", overflow: "hidden", position: "relative" }}>
        <div style={{ position: "absolute", left: "0", right: "0", top: "0", bottom: "0", flexShrink: 0, backgroundImage: "linear-gradient(180deg, rgba(78, 193, 173, 0) 0%, rgba(44, 47, 48, 0.408) 62.5%, rgba(0, 0, 0, 0.6) 100%)" }} />
        <div style={{ position: "relative", alignSelf: "stretch", display: "flex", flexDirection: "column", gap: "2px", alignItems: "center" }}>
          <div data-hero-shot="m" style={{ alignSelf: "stretch", aspectRatio: "760 / 409", position: "relative", overflow: "hidden" }}>
            <picture><source media="(min-width: 1280px)" srcSet="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" /><img src="/a/23fba15410e9396f49b111b8154ae779b090e4da.webp" alt="Сервис Autotor.pl на ноутбуке" loading="eager" fetchPriority="high" decoding="async" style={{ position: "absolute", left: "0.14%", top: "-3.75%", width: "99.71%", height: "106.83%", maxWidth: "none" }} /></picture>
          </div>
          <h1 data-hero-title style={{ alignSelf: "stretch", width: "min-content", minWidth: "100%", fontSize: "18px", lineHeight: "28px", fontWeight: 600, textAlign: "center", color: "#ffffff" }}>{`Разработка Платных Функций для Autotor.pl — UX/UI Дизайн, Монетизация`}</h1>
        </div>
      </div>
      </div>
      {/* Desktop */}
      <div className="figma-page hidden xl:block">
      <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "120px 160px 120px 160px", backgroundImage: "linear-gradient(138.91deg, #6ddfcb 0%, #369887 100%)", overflow: "hidden", position: "relative" }}>
        <div style={{ position: "absolute", left: "0%", right: "0%", top: "0%", bottom: "0%", flexShrink: 0, backgroundImage: "linear-gradient(180deg, rgba(78, 193, 173, 0) 0%, rgba(44, 47, 48, 0.408) 62.5%, rgba(0, 0, 0, 0.6) 100%)" }} />
        <div style={{ position: "relative", width: "880px", display: "flex", flexDirection: "column", gap: "24px", alignItems: "center" }}>
          <div style={{ alignSelf: "stretch", height: "528px", flexShrink: 0, display: "flex", flexDirection: "column", gap: "14.67px", justifyContent: "center", alignItems: "center", position: "relative" }}>
            <p style={{ position: "absolute", left: "calc(50% + 0px)", top: "calc(50% + -0.5px)", transform: "translateX(-50%) translateY(-50%)", fontSize: "255px", lineHeight: "normal", fontWeight: 600, textAlign: "center", color: "transparent", whiteSpace: "nowrap", backgroundImage: "linear-gradient(to bottom, rgba(57, 129, 117, 0.28) 26%, rgba(50, 106, 96, 0.28) 78%), linear-gradient(rgba(57, 129, 117, 0.28), rgba(57, 129, 117, 0.28))", backgroundSize: "163px 100%, calc(100% - 163px) 100%", backgroundPosition: "right top, left top", backgroundRepeat: "no-repeat", WebkitBackgroundClip: "text", backgroundClip: "text" }}>{`AUTOTOR`}</p>
            <span data-hero-shot style={{ position: "relative", width: "880px", height: "530.75px", flexShrink: 0 }}>
              <picture><source media="(max-width: 1279.98px)" srcSet="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" /><img src="/a/3e25172e72a63a6ff97ef62382ea02d6462aeade.webp" alt="Сервис Autotor.pl на ноутбуке" loading="eager" fetchPriority="high" decoding="async" style={{ position: "absolute", left: "0%", width: "100%", top: "0%", height: "102.6%", maxWidth: "none" }} /></picture>
            </span>
          </div>
          <h1 data-hero-title style={{ fontSize: "24px", lineHeight: "32px", fontWeight: 600, textAlign: "center", color: "#ffffff", whiteSpace: "nowrap" }}>{`Разработка Платных Функций для Autotor.pl — UX/UI Дизайн, Монетизация`}</h1>
        </div>
      </div>
      </div>
    </>
  );
}
