/**
 * Client-side logic for Web Push Notifications.
 * Manages VAPID subscriptions and Redis persistence via API.
 */
export async function subscribeToPush(matchId: string): Promise<void> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    throw new Error("Push notifications are not supported on this device.");
  }

  const registration = await navigator.serviceWorker.ready;

  // 1. Request Browser Permission
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission denied.");
  }

  // 2. Subscribe via Push Manager (VAPID)
  const publicKey = getVapidPublicKey();
  if (!publicKey) throw new Error("VAPID public key missing.");

  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey)
  });

  // 3. Persist in Veltro Backend (Upstash Redis)
  await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ matchId, subscription })
  });
}

/**
 * Removes push subscription for a specific match.
 */
export async function unsubscribeFromMatch(matchId: string): Promise<void> {
  await fetch("/api/push/subscribe", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ matchId })
  });
}

/**
 * Get VAPID public key from environment (client-side safe).
 */
function getVapidPublicKey(): string | undefined {
  if (typeof window === "undefined") return undefined;
  
  const vapidKey = process.env.NEXT_PUBLIC_VAPID_KEY;
  
  if (!vapidKey) {
    throw new Error("NEXT_PUBLIC_VAPID_KEY environment variable is not defined. Please set it in your .env.local file.");
  }
  
  return vapidKey;
}

/**
 * Utility: Convert VAPID key to UInt8Array for PushManager.
 */
function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, "+")
    .replace(/_/g, "/");

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
