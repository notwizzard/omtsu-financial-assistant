import { useCallback, useEffect, useState } from "react";

export type Platform = "ios" | "android" | "desktop";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function detectPlatform(): Platform {
  const ua = navigator.userAgent || navigator.vendor || "";
  if (/iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) {
    return "ios";
  }
  if (/android/i.test(ua)) return "android";
  return "desktop";
}

function detectStandalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/** Cross-platform PWA install helper: exposes the native prompt where available
 * (Android/desktop Chromium) and a flag for iOS, which has no install API. */
export function usePwaInstall() {
  const [platform] = useState<Platform>(detectPlatform);
  const [installed, setInstalled] = useState<boolean>(detectStandalone);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    () =>
      ((window as unknown as { __deferredPrompt?: BeforeInstallPromptEvent })
        .__deferredPrompt as BeforeInstallPromptEvent) ?? null
  );

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (!deferred) return false;
    await deferred.prompt();
    const { outcome } = await deferred.userChoice;
    setDeferred(null);
    return outcome === "accepted";
  }, [deferred]);

  return {
    platform,
    installed,
    canPrompt: !!deferred,
    promptInstall,
  };
}
