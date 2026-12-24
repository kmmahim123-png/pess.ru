"use client";

/**
 * DeptSync RU — In-App Notification Chime & Vibration Utility
 * 1. Triggers custom vibration pattern [300, 100, 300, 100, 300] on mobile devices
 * 2. Plays /sounds/notify.mp3
 * 3. Falls back seamlessly to a pure Web Audio API 3-note harmonic chime
 */

export const URGENT_VIBRATION_PATTERN = [300, 100, 300, 100, 300];

export function triggerDeviceVibration(): boolean {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      return navigator.vibrate(URGENT_VIBRATION_PATTERN);
    } catch {
      return false;
    }
  }
  return false;
}

export function playWebAudioFallbackChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [
      { freq: 587.33, start: 0.0, duration: 0.22 }, // D5
      { freq: 880.0, start: 0.15, duration: 0.24 }, // A5
      { freq: 1174.66, start: 0.3, duration: 0.42 }, // D6
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.freq, ctx.currentTime + n.start);

      gain.gain.setValueAtTime(0.001, ctx.currentTime + n.start);
      gain.gain.exponentialRampToValueAtTime(
        0.25,
        ctx.currentTime + n.start + 0.02
      );
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + n.start + n.duration
      );

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime + n.start);
      osc.stop(ctx.currentTime + n.start + n.duration);
    }
  } catch {
    // Ignore audio context restriction if no user gesture yet
  }
}

export async function playNotificationChime(withVibration = true) {
  if (withVibration) {
    triggerDeviceVibration();
  }

  if (typeof window === "undefined") return;

  try {
    const audio = new Audio("/sounds/notify.mp3");
    audio.volume = 0.85;
    await audio.play();
  } catch {
    // Fallback to Web Audio API harmonic chime
    playWebAudioFallbackChime();
  }
}

/**
 * Converts a URL-safe base64 VAPID public key string into a Uint8Array for PushManager.subscribe
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
