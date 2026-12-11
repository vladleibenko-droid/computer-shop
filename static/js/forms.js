// Общие функции для вывода ошибок рядом с полем и проверка формы обратной связи.

const NAME_PATTERN = /^[A-Za-zА-Яа-яЁё\s'-]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function showFieldError(field, message) {
  let box = document.getElementById(field.id + "-error");
  if (!box) {
    box = document.createElement("p");
    box.id = field.id + "-error";
    box.className = "field-error";
    field.insertAdjacentElement("afterend", box);
  }
  box.textContent = message;
  field.setAttribute("aria-invalid", "true");
  field.setAttribute("aria-describedby", box.id);
}

function clearFieldError(field) {
  const box = document.getElementById(field.id + "-error");
  if (box) box.remove();
  field.removeAttribute("aria-invalid");
  field.removeAttribute("aria-describedby");
}

function getNameError(value) {
  if (value === "") return "Введите имя.";
  if (value.length < 2) return "Имя должно содержать не меньше двух букв.";
  if (!NAME_PATTERN.test(value)) return "В имени допустимы только буквы, пробел и дефис.";
  return "";
}

function getEmailError(value) {
  if (value === "") return "Введите адрес электронной почты.";
  if (!EMAIL_PATTERN.test(value)) return "Адрес должен выглядеть так: name@example.com.";
  return "";
}

function getMessageError(value) {
  if (value === "") return "Напишите сообщение.";
  if (value.length < 10) return "Сообщение слишком короткое: напишите не меньше 10 символов.";
  if (value.length > 1000) return "Сообщение слишком длинное: не больше 1000 символов.";
  return "";
}

function initContactForm() {
  const form = document.getElementById("contact-form");
  const status = document.getElementById("contact-status");
  const nameField = document.getElementById("name");
  const checks = [
    { field: nameField, getError: getNameError },
    { field: document.getElementById("email"), getError: getEmailError },
    { field: document.getElementById("msg"), getError: getMessageError },
  ];

  function validateField(check) {
    const message = check.getError(check.field.value.trim());
    if (message) showFieldError(check.field, message);
    else clearFieldError(check.field);
    return message === "";
  }

  form.noValidate = true;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.hidden = true;
    const results = checks.map(validateField);
    if (results.includes(false)) {
      checks.find((check) => check.field.hasAttribute("aria-invalid")).field.focus();
      return;
    }
    if (!getToken()) {
      status.textContent = "Данные проверены. Чтобы сохранить сообщение на сервере, сначала войдите в личный кабинет.";
      status.hidden = false;
      return;
    }
    try {
      const response = await apiRequest("/contacts", { method: "POST", body: JSON.stringify({
        name: nameField.value.trim(), email: document.getElementById("email").value.trim(),
        message: document.getElementById("msg").value.trim()
      }) });
      status.textContent = response.message;
      status.hidden = false;
      form.reset();
    } catch (error) {
      status.textContent = error.message;
      status.hidden = false;
    }
  });

  checks.forEach((check) => {
    check.field.addEventListener("input", () => {
      if (check.field.hasAttribute("aria-invalid")) validateField(check);
    });
  });
}

if (document.getElementById("contact-form")) initContactForm();
