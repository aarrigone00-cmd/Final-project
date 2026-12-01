import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

// The team page is private and heavy; load it only on /team so the public app bundle stays small.
const TeamPage = lazy(() => import("./team/TeamPage"));
const isTeam = window.location.pathname === "/team" || window.location.pathname.startsWith("/team/");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isTeam ? (
      <Suspense fallback={null}>
        <TeamPage />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
