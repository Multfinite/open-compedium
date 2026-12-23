(function () {
  "use strict";
  const C = (window.Compendium = window.Compendium || {});
  const memory = new Map();
  C.storage = {
    get(key, fallback) {
      try {
        const value = localStorage.getItem("compendium:" + key);
        return value === null ? fallback : JSON.parse(value);
      } catch (_) {
        return memory.has(key) ? memory.get(key) : fallback;
      }
    },
    set(key, value) {
      memory.set(key, value);
      try {
        localStorage.setItem("compendium:" + key, JSON.stringify(value));
      } catch (_) {
        /* Private-mode storage can be unavailable. */
      }
    },
  };
  C.config = {
    apply(config) {
      document.title = config.brand.name + " - " + config.brand.tagline;
      document.documentElement.style.setProperty(
        "--accent",
        config.theme.tokens.accent,
      );
      document.documentElement.style.setProperty(
        "--accent2",
        config.theme.tokens.accent2,
      );
      const saved = C.storage.get("theme", null);
      this.setTheme(
        saved === "light" || saved === "dark" ? saved : config.theme.default,
      );
    },
    setTheme(theme) {
      document.documentElement.classList.remove("theme-dark", "theme-light");
      document.documentElement.classList.add("theme-" + theme);
      document.documentElement.style.colorScheme = theme;
      C.storage.set("theme", theme);
    },
    getTheme() {
      return document.documentElement.classList.contains("theme-light")
        ? "light"
        : "dark";
    },
  };
})();
