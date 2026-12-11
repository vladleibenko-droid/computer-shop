// Общие функции взаимодействия с сервером и сессией пользователя.
const API_URL = "";
const TOKEN_KEY = "computerShopToken";
function getToken() { return localStorage.getItem(TOKEN_KEY); }
function saveToken(token) { localStorage.setItem(TOKEN_KEY, token); }
function clearToken() { localStorage.removeItem(TOKEN_KEY); }
async function apiRequest(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (getToken()) headers.Authorization = `Bearer ${getToken()}`;
  const response = await fetch(`${API_URL}/api${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(getErrorMessage(data));
    error.status = response.status;
    throw error;
  }
  return data;
}
const FIELD_NAMES = { name: "имя", email: "почта", password: "пароль", message: "сообщение" };
function getErrorMessage(data) {
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.detail)) {
    const fields = data.detail.map((item) => FIELD_NAMES[item.loc[item.loc.length - 1]]).filter(Boolean);
    return `Проверьте введённые данные${fields.length ? ": " + [...new Set(fields)].join(", ") : ""}.`;
  }
  return "Ошибка запроса к серверу";
}
async function logout() {
  try { await apiRequest("/logout", { method: "POST" }); } catch { /* сессия уже недействительна */ }
  clearToken();
  location.reload();
}
async function updateAccountMenu() {
  const slot = document.getElementById("account-menu");
  if (!slot) return;
  const guestLink = '<a href="auth.html">Вход / Регистрация</a>';
  if (!getToken()) { slot.innerHTML = guestLink; return; }
  try {
    const user = await apiRequest("/me");
    slot.innerHTML = `<a class="account-name" href="auth.html" title="Личный кабинет">${escapeHtml(user.name)}</a> <button type="button" class="link-button" id="logout-button">Выйти</button>`;
    document.getElementById("logout-button").addEventListener("click", logout);
  } catch (error) {
    if (error.status === 401) clearToken();
    slot.innerHTML = guestLink;
  }
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch])); }
document.addEventListener("DOMContentLoaded", updateAccountMenu);
