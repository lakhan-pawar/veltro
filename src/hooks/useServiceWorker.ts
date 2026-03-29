/**
 * Service Worker registration hook for Veltro PWA.
 * Registers the service worker on mount and handles updates.
 */

import { useEffect } from "react";

export function useServiceWorker() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    // Register service worker
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        console.log("[PWA] Service Worker registered:", registration.scope);

        // Check for updates periodically
        setInterval(() => {
          registration.update();
        }, 60000); // Check every minute

        // Handle updates
        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (!newWorker) return;

          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              console.log("[PWA] New version available! Reload to update.");
              // Could show a toast notification here
            }
          });
        });
      })
      .catch((error) => {
        console.error("[PWA] Service Worker registration failed:", error);
      });

    // Handle service worker messages
    navigator.serviceWorker.addEventListener("message", (event) => {
      console.log("[PWA] Message from SW:", event.data);
    });

    // Track replay views for install prompt trigger
    const trackReplayView = () => {
      const count = parseInt(localStorage.getItem("veltro-replay-count") || "0", 10);
      localStorage.setItem("veltro-replay-count", String(count + 1));
      window.dispatchEvent(new Event("replay-viewed"));
    };

    // Listen for replay events (would be triggered by your replay logic)
    window.addEventListener("veltro-replay-started", trackReplayView);

    return () => {
      window.removeEventListener("veltro-replay-started", trackReplayView);
    };
  }, []);
}
