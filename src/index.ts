"use client";

import { useEffect, useRef } from "react";

export interface AnalyticsProps {
  /** Registered app slug from your Pulse Analytics dashboard */
  appId: string;
  /** Full URL to your Pulse Analytics /api/collect endpoint */
  endpoint: string;
  /** Optional authenticated user ID from your host app */
  userId?: string | null;
  /** Optional authenticated user email */
  userEmail?: string | null;
  /** Optional custom user traits */
  userTraits?: Record<string, unknown>;
  /** Automatically track pageviews & SPA route changes (default: true) */
  trackPageviews?: boolean;
  /** Automatically track every click with element & coordinate metadata (default: true) */
  trackClicks?: boolean;
  /** Disable tracking in local dev or when opted out (default: false) */
  disabled?: boolean;
}

interface InternalConfig {
  appId: string;
  endpoint: string;
  userId?: string | null;
  userEmail?: string | null;
  userTraits?: Record<string, unknown>;
}

let activeConfig: InternalConfig | null = null;

function randomId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

function getVisitorId(): string {
  try {
    const key = "__pulse_vid";
    let vid = window.localStorage.getItem(key);
    if (!vid) {
      vid = randomId("v");
      window.localStorage.setItem(key, vid);
    }
    return vid;
  } catch {
    return randomId("v");
  }
}

function getSessionId(): string {
  try {
    const key = "__pulse_sid";
    const tsKey = "__pulse_sts";
    const now = Date.now();
    const last = Number(window.sessionStorage.getItem(tsKey) || "0");
    let sid = window.sessionStorage.getItem(key);

    if (!sid || now - last > 30 * 60 * 1000) {
      sid = randomId("s");
      window.sessionStorage.setItem(key, sid);
    }
    window.sessionStorage.setItem(tsKey, String(now));
    return sid;
  } catch {
    return randomId("s");
  }
}

function getCssSelector(el: Element): string {
  const parts: string[] = [];
  let current: Element | null = el;
  let depth = 0;

  while (current && current.nodeType === 1 && depth < 4) {
    let part = current.tagName.toLowerCase();
    if (current.id) {
      part += `#${current.id}`;
      parts.unshift(part);
      break;
    }
    if (typeof current.className === "string" && current.className.trim()) {
      const classes = current.className
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .join(".");
      if (classes) part += `.${classes}`;
    }
    parts.unshift(part);
    current = current.parentElement;
    depth += 1;
  }

  return parts.join(" > ");
}

function getClickLabel(el: Element): string {
  const aria = el.getAttribute("aria-label") || el.getAttribute("title");
  if (aria && aria.trim()) return aria.trim().slice(0, 160);
  const text = (el as HTMLElement).innerText || el.textContent || "";
  return text.replace(/\s+/g, " ").trim().slice(0, 160);
}

function sendPayload(
  config: InternalConfig,
  payload: Record<string, unknown>,
  useBeacon = false,
) {
  if (typeof window === "undefined") return;

  const url = new URL(window.location.href);
  const body = JSON.stringify({
    appId: config.appId,
    visitorId: getVisitorId(),
    sessionId: getSessionId(),
    userId: config.userId ?? undefined,
    userEmail: config.userEmail ?? undefined,
    userTraits: config.userTraits ?? undefined,
    path: url.pathname,
    url: url.href,
    title: document.title,
    referrer: document.referrer || undefined,
    screenWidth: window.screen?.width,
    screenHeight: window.screen?.height,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    language: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    utmSource: url.searchParams.get("utm_source") ?? undefined,
    utmMedium: url.searchParams.get("utm_medium") ?? undefined,
    utmCampaign: url.searchParams.get("utm_campaign") ?? undefined,
    ...payload,
  });

  if (useBeacon && typeof navigator.sendBeacon === "function") {
    const blob = new Blob([body], { type: "text/plain" });
    if (navigator.sendBeacon(config.endpoint, blob)) return;
  }

  void fetch(config.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    // Never throw from telemetry
  });
}

/** Manually track a custom event from anywhere in your app */
export function trackEvent(
  eventName: string,
  props?: Record<string, unknown>,
) {
  if (!activeConfig) return;
  sendPayload(activeConfig, {
    eventType: "custom",
    eventName,
    props: props ?? {},
  });
}

/** Associate the current visitor with an authenticated user */
export function identifyUser(
  userId: string,
  traits?: { email?: string; [key: string]: unknown },
) {
  if (!activeConfig) return;
  activeConfig.userId = userId;
  if (traits?.email) activeConfig.userEmail = traits.email;
  if (traits) activeConfig.userTraits = traits;
}

export function Analytics({
  appId,
  endpoint,
  userId,
  userEmail,
  userTraits,
  trackPageviews = true,
  trackClicks = true,
  disabled = false,
}: AnalyticsProps) {
  const pageStartRef = useRef<number>(Date.now());
  const lastPathRef = useRef<string>("");

  useEffect(() => {
    if (disabled || typeof window === "undefined") {
      activeConfig = null;
      return;
    }

    const config: InternalConfig = {
      appId,
      endpoint,
      userId,
      userEmail,
      userTraits,
    };
    activeConfig = config;

    const recordPageview = () => {
      const currentPath = window.location.pathname + window.location.search;
      if (currentPath === lastPathRef.current) return;
      lastPathRef.current = currentPath;
      pageStartRef.current = Date.now();
      sendPayload(config, { eventType: "pageview" });
    };

    const recordLeave = () => {
      const durationMs = Date.now() - pageStartRef.current;
      if (durationMs > 200) {
        sendPayload(config, { eventType: "leave", durationMs }, true);
      }
    };

    let cleanupPageviews: (() => void) | undefined;

    if (trackPageviews) {
      recordPageview();

      const origPushState = window.history.pushState;
      const origReplaceState = window.history.replaceState;

      window.history.pushState = function (...args) {
        origPushState.apply(this, args);
        recordPageview();
      };
      window.history.replaceState = function (...args) {
        origReplaceState.apply(this, args);
        recordPageview();
      };

      window.addEventListener("popstate", recordPageview);
      window.addEventListener("pagehide", recordLeave);

      const handleVisibility = () => {
        if (document.visibilityState === "hidden") {
          recordLeave();
        }
      };
      document.addEventListener("visibilitychange", handleVisibility);

      cleanupPageviews = () => {
        window.history.pushState = origPushState;
        window.history.replaceState = origReplaceState;
        window.removeEventListener("popstate", recordPageview);
        window.removeEventListener("pagehide", recordLeave);
        document.removeEventListener("visibilitychange", handleVisibility);
      };
    }

    const handleClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target) return;

      const interactive =
        target.closest("a, button, [role='button'], input, select, textarea") ??
        target;

      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const anchor = interactive.closest("a");

      sendPayload(config, {
        eventType: "click",
        clickTag: interactive.tagName.toLowerCase(),
        clickText: getClickLabel(interactive),
        clickSelector: getCssSelector(interactive),
        clickHref: anchor?.getAttribute("href") ?? undefined,
        clickX: Math.round(event.clientX),
        clickY: Math.round(event.clientY),
        clickXPct: Number(((event.clientX / vw) * 100).toFixed(2)),
        clickYPct: Number(((event.clientY / vh) * 100).toFixed(2)),
      });
    };

    if (trackClicks) {
      document.addEventListener("click", handleClick, { capture: true });
    }

    return () => {
      cleanupPageviews?.();
      if (trackClicks) {
        document.removeEventListener("click", handleClick, { capture: true });
      }
      activeConfig = null;
    };
  }, [
    appId,
    endpoint,
    userId,
    userEmail,
    userTraits,
    trackPageviews,
    trackClicks,
    disabled,
  ]);

  return null;
}
