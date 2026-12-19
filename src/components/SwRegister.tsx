"use client";

import { useEffect } from "react";

export function SwRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignorieren, falls SW im Dev-Modus ohne HTTPS nicht erlaubt ist
      });
    }
  }, []);

  return null;
}
