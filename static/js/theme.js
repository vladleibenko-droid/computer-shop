// Цветовая тема: светлая или тёмная. Выбор запоминается в браузере.

const THEME_KEY = "theme";

function getSavedTheme() {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch (error) {
    return null;
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    return;
  }
}

function getInitialTheme() {
  return getSavedTheme() === "dark" ? "dark" : "light";
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const button = document.getElementById("theme-toggle");
  if (button) button.setAttribute("aria-pressed", String(theme === "dark"));
}

function initThemeToggle() {
  applyTheme(document.documentElement.dataset.theme);
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
    saveTheme(nextTheme);
  });
}

applyTheme(getInitialTheme());
document.addEventListener("DOMContentLoaded", initThemeToggle);
