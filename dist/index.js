"use strict";
"use client";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  Analytics: () => Analytics,
  identifyUser: () => identifyUser,
  trackEvent: () => trackEvent
});
module.exports = __toCommonJS(index_exports);
var import_react = require("react");
var activeConfig = null;
function randomId(prefix) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}
function getVisitorId() {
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
function getSessionId() {
  try {
    const key = "__pulse_sid";
    const tsKey = "__pulse_sts";
    const now = Date.now();
    const last = Number(window.sessionStorage.getItem(tsKey) || "0");
    let sid = window.sessionStorage.getItem(key);
    if (!sid || now - last > 30 * 60 * 1e3) {
      sid = randomId("s");
      window.sessionStorage.setItem(key, sid);
    }
    window.sessionStorage.setItem(tsKey, String(now));
    return sid;
  } catch {
    return randomId("s");
  }
}
function getCssSelector(el) {
  const parts = [];
  let current = el;
  let depth = 0;
  while (current && current.nodeType === 1 && depth < 4) {
    let part = current.tagName.toLowerCase();
    if (current.id) {
      part += `#${current.id}`;
      parts.unshift(part);
      break;
    }
    if (typeof current.className === "string" && current.className.trim()) {
      const classes = current.className.trim().split(/\s+/).slice(0, 2).join(".");
      if (classes) part += `.${classes}`;
    }
    parts.unshift(part);
    current = current.parentElement;
    depth += 1;
  }
  return parts.join(" > ");
}
function getClickLabel(el) {
  const aria = el.getAttribute("aria-label") || el.getAttribute("title");
  if (aria && aria.trim()) return aria.trim().slice(0, 160);
  const text = el.innerText || el.textContent || "";
  return text.replace(/\s+/g, " ").trim().slice(0, 160);
}
function sendPayload(config, payload, useBeacon = false) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const body = JSON.stringify({
    appId: config.appId,
    visitorId: getVisitorId(),
    sessionId: getSessionId(),
    userId: config.userId ?? void 0,
    userEmail: config.userEmail ?? void 0,
    userTraits: config.userTraits ?? void 0,
    path: url.pathname,
    url: url.href,
    title: document.title,
    referrer: document.referrer || void 0,
    screenWidth: window.screen?.width,
    screenHeight: window.screen?.height,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    language: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    utmSource: url.searchParams.get("utm_source") ?? void 0,
    utmMedium: url.searchParams.get("utm_medium") ?? void 0,
    utmCampaign: url.searchParams.get("utm_campaign") ?? void 0,
    ...payload
  });
  if (useBeacon && typeof navigator.sendBeacon === "function") {
    const blob = new Blob([body], { type: "text/plain" });
    if (navigator.sendBeacon(config.endpoint, blob)) return;
  }
  void fetch(config.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true
  }).catch(() => {
  });
}
function trackEvent(eventName, props) {
  if (!activeConfig) return;
  sendPayload(activeConfig, {
    eventType: "custom",
    eventName,
    props: props ?? {}
  });
}
function identifyUser(userId, traits) {
  if (!activeConfig) return;
  activeConfig.userId = userId;
  if (traits?.email) activeConfig.userEmail = traits.email;
  if (traits) activeConfig.userTraits = traits;
}
function Analytics({
  appId,
  endpoint,
  userId,
  userEmail,
  userTraits,
  trackPageviews = true,
  trackClicks = true,
  disabled = false
}) {
  const pageStartRef = (0, import_react.useRef)(Date.now());
  const lastPathRef = (0, import_react.useRef)("");
  (0, import_react.useEffect)(() => {
    if (disabled || typeof window === "undefined") {
      activeConfig = null;
      return;
    }
    const config = {
      appId,
      endpoint,
      userId,
      userEmail,
      userTraits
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
    let cleanupPageviews;
    if (trackPageviews) {
      recordPageview();
      const origPushState = window.history.pushState;
      const origReplaceState = window.history.replaceState;
      window.history.pushState = function(...args) {
        origPushState.apply(this, args);
        recordPageview();
      };
      window.history.replaceState = function(...args) {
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
    const handleClick = (event) => {
      const target = event.target;
      if (!target) return;
      const interactive = target.closest("a, button, [role='button'], input, select, textarea") ?? target;
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      const anchor = interactive.closest("a");
      sendPayload(config, {
        eventType: "click",
        clickTag: interactive.tagName.toLowerCase(),
        clickText: getClickLabel(interactive),
        clickSelector: getCssSelector(interactive),
        clickHref: anchor?.getAttribute("href") ?? void 0,
        clickX: Math.round(event.clientX),
        clickY: Math.round(event.clientY),
        clickXPct: Number((event.clientX / vw * 100).toFixed(2)),
        clickYPct: Number((event.clientY / vh * 100).toFixed(2))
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
    disabled
  ]);
  return null;
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  Analytics,
  identifyUser,
  trackEvent
});
