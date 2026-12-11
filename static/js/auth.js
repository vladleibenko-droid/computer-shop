// Регистрация, вход и получение защищённых данных профиля.

function showStatus(id, message, isError = false) {
  const element = document.getElementById(id);
  element.textContent = message;
  element.classList.toggle("field-error", isError);
}

async function loadProfile() {
  if (!getToken()) return;
  try {
    const user = await apiRequest("/me");
    const items = await apiRequest("/compare");
    document.getElementById("auth-forms").hidden = true;
    document.getElementById("profile-panel").hidden = false;
    document.getElementById("profile-info").textContent = `${user.name} — ${user.email}`;
    const list = document.getElementById("saved-comparisons");
    list.innerHTML = items
      .map((p) => `<li>${escapeHtml(p.name)} — ${Number(p.price).toLocaleString("ru-RU")} ₽</li>`)
      .join("") || "<li>Пока нет сохранённых товаров.</li>";
  } catch (error) {
    if (error.status === 401) clearToken();
  }
}

function initRegisterForm() {
  const form = document.getElementById("register-form");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    try {
      const result = await apiRequest("/register", {
        method: "POST",
        body: JSON.stringify({
          name: data.get("name").trim(),
          email: data.get("email").trim(),
          password: data.get("password"),
        }),
      });
      showStatus("register-status", `${result.message}. Теперь войдите в аккаунт.`);
      form.reset();
    } catch (error) {
      showStatus("register-status", error.message, true);
    }
  });
}

function initLoginForm() {
  const form = document.getElementById("login-form");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    try {
      const result = await apiRequest("/login", {
        method: "POST",
        body: JSON.stringify({ email: data.get("email").trim(), password: data.get("password") }),
      });
      saveToken(result.access_token);
      showStatus("login-status", "Вход выполнен.");
      await loadProfile();
      await updateAccountMenu();
    } catch (error) {
      showStatus("login-status", error.message, true);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initRegisterForm();
  initLoginForm();
  loadProfile();
});
