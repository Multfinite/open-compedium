import { useEffect, useRef } from "react";
import "../js/config.js";
import "../js/store.js";
import "../js/search.js";
import "../js/components/icons.js";
import "../js/components/ui.js";
import "../js/render.js";
import "../js/app.js";

declare global {
  interface Window {
    Compendium: {
      app: { mount: (element: HTMLElement) => () => void };
    };
  }
}

// The same framework-independent application also boots directly from index.html.
export default function App() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (host.current) return window.Compendium.app.mount(host.current);
  }, []);
  return <div ref={host} className="application-host" />;
}
