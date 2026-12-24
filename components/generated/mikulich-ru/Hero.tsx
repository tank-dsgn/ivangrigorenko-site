// Section "Hero" — generated from Figma.
// To regenerate: node tools/figma/generate.mjs mikulich-ru --sections

export default function Hero() {
  return (
    <>
      {/* верхняя картинка — сразу, с высоким приоритетом (Иван, 17.12) */}
      <link rel="preload" as="image" href="/proto/mikulich/hero-frame.webp" fetchPriority="high" />
      {/* Mobile */}
      <div className="figma-page md:hidden">
      <div style={{ alignSelf: "stretch", height: "406px", flexShrink: 0, background: "#17252e", overflow: "hidden", position: "relative" }}>
        {/* Иван, 17.12: на телефоне и планшете фон — тот же первый кадр ролика, что на десктопе */}
        <div data-parallax="0.84" style={{ position: "absolute", left: "0", right: "0", top: "0", bottom: "0", overflow: "hidden", transform: "translateY(var(--parallax, 0px))", willChange: "transform" }}>
          <div style={{ position: "absolute", left: "0", right: "0", top: "0", bottom: "0", backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat", backgroundImage: "url(/proto/mikulich/hero-frame.webp)" }} />
          <div style={{ position: "absolute", left: "0", right: "0", top: "0", bottom: "0", background: "rgba(24, 41, 52, 0.8)" }} />
        </div>
        <div style={{ position: "absolute", left: "0", right: "0", bottom: "0", height: "303px", backgroundImage: "linear-gradient(180deg, rgba(4, 13, 4, 0) 0%, #040d04 100%)" }} />
        <img
          data-hero-logo
          src="/a/6f43d747c593ad86e6960c031d4d2e12448afb5e.svg"
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          style={{ position: "absolute", left: "calc(50% + -113.5px)", top: "calc(50% + -76px)", width: "227.7px", height: "103px" }}
        />
        {/* Ivan, 24.12: phones only (under 600) — two lines, the size follows the width */}
        <h1 data-hero-title className="max-[600px]:!top-[calc(50%+83px)] max-[600px]:!text-[clamp(14px,calc((100vw-42px)/22.5),16px)] max-[600px]:!leading-[24px] max-[355px]:!top-[calc(50%+95px)]" style={{ position: "absolute", left: "20px", right: "20px", top: "calc(50% + 95px)", transform: "translateY(-50%)", fontSize: "16px", lineHeight: "24px", fontWeight: 600, textAlign: "center", color: "#e2e8f0" }}><span className="max-[600px]:block">Разработка Логотипа для Хирурга</span>{" "}<span className="max-[600px]:block">Дмитрия Микулича <span className="max-[355px]:hidden">— </span><span className="max-[355px]:block">Айдентика, Брендинг</span></span></h1>
      </div>
      </div>
      {/* Tablet */}
      <div className="figma-page hidden md:block xl:hidden">
      <div style={{ alignSelf: "stretch", height: "clamp(453px, calc(453px + (100vw - 800px) * 0.36), 626px)", flexShrink: 0, background: "#17252e", overflow: "hidden", position: "relative" }}>
        <div data-parallax="0.84" style={{ position: "absolute", left: "0", right: "0", top: "0", bottom: "0", overflow: "hidden", transform: "translateY(var(--parallax, 0px))", willChange: "transform" }}>
          <div style={{ position: "absolute", left: "0", right: "0", top: "0", bottom: "0", backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat", backgroundImage: "url(/proto/mikulich/hero-frame.webp)" }} />
          <div style={{ position: "absolute", left: "0", right: "0", top: "0", bottom: "0", background: "rgba(24, 41, 52, 0.8)" }} />
        </div>
        <div style={{ position: "absolute", left: "0", right: "0", bottom: "0", height: "346px", backgroundImage: "linear-gradient(180deg, rgba(4, 13, 4, 0) 0%, #040d04 100%)" }} />
        <img
          data-hero-logo
          src="/a/e495ae9e602b6fb70013c0d261cb43a23cd91748.svg"
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          style={{ position: "absolute", left: "50%", top: "50%", width: "clamp(302.87px, calc(302.87px + (100vw - 800px) * 0.27), 432px)", height: "auto", aspectRatio: "302.87 / 137", marginLeft: "calc(clamp(302.87px, calc(302.87px + (100vw - 800px) * 0.27), 432px) / -2)", marginTop: "calc(clamp(302.87px, calc(302.87px + (100vw - 800px) * 0.27), 432px) * -0.2856)" }}
        />
        <h1 data-hero-title style={{ position: "absolute", left: "40px", right: "40px", bottom: "80px", fontSize: "18px", lineHeight: "28px", fontWeight: 600, textAlign: "center", color: "#e2e8f0" }}>{`Разработка Логотипа для Хирурга Дмитрия Микулича — Айдентика, Брендинг`}</h1>
      </div>
      </div>
      {/* Desktop */}
      <div className="figma-page hidden xl:block">
      <div style={{ alignSelf: "stretch", height: "824px", flexShrink: 0, background: "#17252e", overflow: "hidden", position: "relative" }}>
        <div data-parallax="0.84" style={{ position: "absolute", left: "0", right: "0", top: "0", bottom: "0", overflow: "hidden", transform: "translateY(var(--parallax, 0px))", willChange: "transform" }}>
          {/* Иван, 16.12: сразу первый кадр ролика, как его ставит сцена, — без рывка фона при загрузке */}
          <div style={{ position: "absolute", left: "0", right: "0", top: "0", bottom: "0", backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat", backgroundImage: "url(/proto/mikulich/hero-frame.webp)" }} />
          <div style={{ position: "absolute", left: "0", right: "0", top: "0", bottom: "0", background: "rgba(24, 41, 52, 0.8)" }} />
        </div>
        <div style={{ position: "absolute", left: "0%", right: "0%", bottom: "0", height: "568px", backgroundImage: "linear-gradient(180deg, rgba(4, 13, 4, 0) 0%, #040d04 100%)" }} />
        <img
          data-hero-logo
          src="/a/7eb33213e5379fa0222974d724324980979006fe.svg"
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          style={{ position: "absolute", left: "calc(50% + -239px)", top: "calc(50% + -132px)", width: "478.39px", height: "229px" }}
        />
        <h1 data-hero-title style={{ position: "absolute", left: "calc(50% + 0px)", top: "calc(50% + 296px)", transform: "translateX(-50%) translateY(-50%)", fontSize: "24px", lineHeight: "32px", fontWeight: 600, textAlign: "center", color: "#ffffff", whiteSpace: "nowrap" }}>{`Разработка Логотипа для Хирурга Дмитрия Микулича — Айдентика, Брендинг`}</h1>
      </div>
      </div>
    </>
  );
}
