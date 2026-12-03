import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { ErrorBoundary } from "@shared/ErrorBoundary.jsx";
import { ToastProvider } from "@shared/ui.jsx";
import { STORAGE_KEY } from "./storage.js";
import "./styles.css";
import { applyTheme, resolveTheme } from "./themes.js";

// Paint the chosen theme before the first render, so the app doesn't flash
// the default colours. App keeps it in sync after that.
try {
  applyTheme(resolveTheme(JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}")?.settings?.appearance));
} catch {
  applyTheme(resolveTheme(null));
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary storageKey={STORAGE_KEY} appName="Food">
      <ToastProvider>
        <App />
      </ToastProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
