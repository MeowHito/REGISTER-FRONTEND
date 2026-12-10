import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { isBackOfficePath } from "utils";

// GA4 measurement id: a public value, shipped to every browser. Set VITE_GA_MEASUREMENT_ID
// to override it, or to "" to switch analytics off.
const GA_ID = import.meta.env.VITE_GA_MEASUREMENT_ID ?? "G-LYS435Z658";
// Only the real site reports: localhost, previews and staging would skew the numbers.
const GA_HOSTS = ["race.action.in.th"];

// Pages opened from an email link that carry a secret in the URL: GA must never see them.
// (registrationLink?token=, invite/accept?token=, changepassword/<reset token>)
const SECRET_URL = /^\/(registrationLink|invite\/accept|changepassword)(\/|$)/;

let loaded = false;

function gtag() {
  window.dataLayer.push(arguments);
}

/**
 * Google Analytics 4 for the public site and the registration flow.
 *
 * The Google tag counts page views by itself (on load and on every in-app route change, via
 * the stream's enhanced measurement), so this component only decides whether it may run:
 * - it is loaded on the first page that is neither back office nor a secret-bearing link,
 *   so a runner arriving from a pay-later email is first counted on the next, clean page;
 * - `ga-disable-<id>` (GA's own opt-out switch) mutes it while on back-office pages, so
 *   staff working in the Console all day do not count as visitors.
 * Rendered once inside the router.
 */
export default function Analytics() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!GA_ID || !GA_HOSTS.includes(window.location.hostname)) return;
    const mute = isBackOfficePath(pathname) || SECRET_URL.test(pathname);
    window[`ga-disable-${GA_ID}`] = mute;
    if (mute || loaded) return;

    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = gtag;
    gtag("js", new Date());
    gtag("config", GA_ID);
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    document.head.appendChild(script);
  }, [pathname]);

  return null;
}
