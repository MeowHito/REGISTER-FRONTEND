import React, { useEffect } from "react";
import { ConfigProvider } from "antd";
import { HomeOutlined } from "@ant-design/icons";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AUTH_PRIMARY } from "utils";
import logoBlack from "assets/images/logoB-auth.png";
import logoWhite from "assets/images/logoW-auth.png";
import "./index.css";

// Login / register / forgot / reset share this shell: a dark editorial panel with the
// Action logo on one side (desktop only) and the form column on the other.
const AUTH_THEME = {
  token: {
    colorPrimary: AUTH_PRIMARY,
    colorLink: AUTH_PRIMARY,
    colorError: "#BA1A1A",
    borderRadius: 8,
    colorBorder: "#E2E8F0",
    colorTextPlaceholder: "#71717A",
    // Big fields and buttons on every screen: easy to hit on a phone, and 18px text
    // keeps iOS from zooming into a focused input.
    controlHeightLG: 56,
    fontSizeLG: 18,
  },
  components: {
    Button: { primaryShadow: "none", fontWeight: 600 },
    Form: { labelFontSize: 16, verticalLabelPadding: "0 0 8px", itemMarginBottom: 20 },
  },
};

// Copy for the dark panel. "runner" is the default; organizer pages use "organizer".
const PANELS = {
  runner: {
    title: "back.auth.runnerPanelTitle",
    text: "back.auth.runnerPanelText",
    highlights: [
      { value: "42.195 KM", label: "back.auth.runnerHighlight1" },
      { value: "QR PAYMENT", label: "back.auth.runnerHighlight2" },
    ],
  },
  organizer: {
    title: "back.auth.organizerPanelTitle",
    text: "back.auth.organizerPanelText",
    highlights: [
      { value: "REAL-TIME", label: "back.auth.organizerHighlight1" },
      { value: "EXCEL EXPORT", label: "back.auth.organizerHighlight2" },
    ],
  },
};

function HomeButton({ compact = false, onClick }) {
  const { t } = useTranslation();
  return (
    <Link to="/" onClick={onClick} className={`auth-home-btn ${compact ? "auth-home-btn--compact" : ""}`}>
      <HomeOutlined aria-hidden="true" />
      <span>{compact ? t("back.auth.home") : t("back.auth.backHome")}</span>
    </Link>
  );
}

/**
 * @param panel       "runner" | "organizer" — which copy the dark panel shows
 * @param panelSide   "left" | "right" — the register page flips it to the right
 * @param onHome      called when either "back to home" link is clicked
 * @param preload     () => import(...) of the page the switch link leads to, fetched ahead
 *                    so the swap animation isn't interrupted by a loading spinner
 */
export default function AuthLayout({ panel = "runner", panelSide = "left", onHome, preload, wide = false, children }) {
  const { t } = useTranslation();
  const { state } = useLocation();
  const copy = PANELS[panel] || PANELS.runner;
  const panelRight = panelSide === "right";
  // Arrived through the login <-> register link: play the side-swap animation.
  const swapped = !!state?.authSwap;

  useEffect(() => {
    if (preload) preload().catch(() => {});
  }, [preload]);

  return (
    <ConfigProvider theme={AUTH_THEME}>
      <div
        className={`auth-shell min-h-dvh grid grid-cols-1 lg:grid-cols-12 ${
          swapped ? (panelRight ? "auth-shell--swap-right" : "auth-shell--swap-left") : ""
        }`}
      >
        <aside
          className={`auth-panel relative hidden lg:flex lg:col-span-5 lg:sticky lg:top-0 lg:h-dvh lg:self-start flex-col justify-between p-8 ${
            panelRight ? "lg:order-2" : ""
          }`}
        >
          <div className="auth-panel__bg" aria-hidden="true" />
          <header className="relative z-10 flex flex-col gap-2">
            <Link to="/" onClick={onHome} className="inline-flex w-fit">
              <img src={logoWhite} alt="Action" loading="lazy" className="h-7 w-auto" />
            </Link>
            <span className="auth-panel__tagline">{t("back.auth.brandTagline")}</span>
          </header>

          <div className="relative z-10 flex flex-col gap-6 max-w-md">
            <div className="flex flex-col gap-2">
              <h2 className="auth-panel__title">{t(copy.title)}</h2>
              <p className="auth-panel__text">{t(copy.text)}</p>
            </div>
            <div className="auth-panel__highlights grid grid-cols-2 gap-4 pt-4">
              {copy.highlights.map((h) => (
                <div key={h.value} className="flex flex-col gap-1">
                  <span className="auth-panel__hl-value">{h.value}</span>
                  <span className="auth-panel__hl-label">{t(h.label)}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>

        <main className={`auth-main lg:col-span-7 flex flex-col ${panelRight ? "lg:order-1" : ""}`}>
          {/* Phone header */}
          <header className="auth-mobile-header lg:hidden flex items-center justify-between px-5 py-2">
            <Link to="/" onClick={onHome} className="inline-flex">
              <img src={logoBlack} alt="Action" className="h-[22px] w-auto" />
            </Link>
            <HomeButton compact onClick={onHome} />
          </header>

          {/* Desktop top bar */}
          <nav className="hidden lg:flex items-center px-12 pt-8">
            <HomeButton onClick={onHome} />
          </nav>

          <section
            className={`w-full ${wide ? "max-w-[640px]" : "max-w-[560px]"} mx-auto lg:my-auto px-5 py-6 lg:px-8 lg:py-10 flex flex-col gap-6 lg:gap-8`}
          >
            {children}
          </section>

          <footer className="auth-footer mt-auto lg:mt-0 px-5 pb-6 lg:px-12 lg:pb-8 text-center lg:text-left">
            © {new Date().getFullYear()} Action in thai™
          </footer>
        </main>
      </div>
    </ConfigProvider>
  );
}

/** Page heading + subtitle used at the top of every auth form. */
export function AuthHeading({ title, subtitle, subtitleOnPhone = true }) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="auth-title">{title}</h1>
      {/* subtitleOnPhone=false: desktop only (below lg the layout is the phone one) */}
      {subtitle && <p className={`auth-subtitle ${subtitleOnPhone ? "" : "hidden lg:block"}`}>{subtitle}</p>}
    </header>
  );
}

/**
 * "Question? Link" line at the bottom of the form. `swap` marks the login <-> register
 * links, whose target page then animates the panel across to its other side.
 */
export function AuthSwitchLink({ question, to, label, onClick, swap = false, className = "" }) {
  return (
    <p className={`auth-switch ${className}`}>
      <span>{question}</span>
      <Link to={to} onClick={onClick} state={swap ? { authSwap: true } : undefined} className="auth-link ml-1">
        {label}
      </Link>
    </p>
  );
}
