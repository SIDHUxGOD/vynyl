import { createRoot } from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./error-boundary";
import "./index.css";

if (typeof window !== "undefined") {
  const errorLog = document.createElement("div");
  errorLog.id = "global-error-log";
  Object.assign(errorLog.style, {
    position: "fixed",
    bottom: "60px",
    left: "8px",
    right: "8px",
    maxHeight: "120px",
    overflow: "auto",
    background: "rgba(0,0,0,0.85)",
    color: "#ff4444",
    fontSize: "10px",
    fontFamily: "monospace",
    padding: "6px",
    borderRadius: "6px",
    zIndex: 99998,
    display: "none",
    wordBreak: "break-all",
  });
  document.body.appendChild(errorLog);

  function showError(msg: string) {
    errorLog.style.display = "block";
    const line = document.createElement("div");
    line.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
    errorLog.appendChild(line);
    errorLog.scrollTop = errorLog.scrollHeight;
    setTimeout(() => {
      if (errorLog.children.length > 20) errorLog.removeChild(errorLog.firstChild!);
    }, 100);
  }

  window.addEventListener("error", (e) => {
    showError(`ERR: ${e.message}`);
  });

  window.addEventListener("unhandledrejection", (e) => {
    const reason = e.reason;
    const msg = reason instanceof Error ? reason.message : String(reason);
    // Log full reason server-side; show generic message to user
    showError(`PROMISE: ${msg}`);
  });
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

// Register service worker for background audio playback
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
