// Сравнение: товары берутся с сервера, список авторизованного пользователя хранится в базе.

const MAX_COMPARED = 4;
let products = {};
let comparedIds = [];

function getCompareError(id) {
  if (id === "") return "Выберите товар из списка.";
  if (comparedIds.includes(id)) return "Этот товар уже в сравнении.";
  if (comparedIds.length >= MAX_COMPARED) return `В сравнении не больше ${MAX_COMPARED} товаров. Уберите один из них.`;
  if (comparedIds.length > 0 && products[id].category !== products[comparedIds[0]].category) {
    return `Сравнивать можно только товары одной категории. Сейчас в сравнении: «${products[comparedIds[0]].category}».`;
  }
  return "";
}

function getSpecLabels() {
  const labels = [];
  comparedIds.forEach((id) => {
    Object.keys(products[id].specs).forEach((label) => {
      if (!labels.includes(label)) labels.push(label);
    });
  });
  return labels;
}

function formatRub(amount) {
  return new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 }).format(amount);
}

function buildHeaderCell(id) {
  const product = products[id];
  const name = escapeHtml(product.name);
  return `<th scope="col">
    <img src="${escapeHtml(product.image)}" alt="${name} — фото товара" width="400" height="300">
    <a href="product.html?id=${encodeURIComponent(id)}">${name}</a>
    <button class="remove" type="button" data-id="${escapeHtml(id)}" aria-label="Убрать из сравнения: ${name}">Убрать</button>
  </th>`;
}

function buildRow(label, getValue) {
  const cells = comparedIds.map((id) => `<td>${escapeHtml(getValue(id))}</td>`).join("");
  return `<tr><th scope="row">${escapeHtml(label)}</th>${cells}</tr>`;
}

function renderCompare() {
  const isEmpty = comparedIds.length === 0;
  document.getElementById("compare-scroll").hidden = isEmpty;
  document.getElementById("compare-empty").hidden = !isEmpty;
  if (isEmpty) return;
  document.getElementById("compare-caption").textContent = `Сравнение товаров категории «${products[comparedIds[0]].category}»`;
  document.getElementById("compare-head").innerHTML = `<tr><td></td>${comparedIds.map(buildHeaderCell).join("")}</tr>`;
  const priceRow = buildRow("Цена", (id) => formatRub(products[id].price));
  const specRows = getSpecLabels().map((label) => buildRow(label, (id) => products[id].specs[label] || "—"));
  document.getElementById("compare-body").innerHTML = priceRow + specRows.join("");
}

function fillProductSelect() {
  const select = document.getElementById("add");
  select.innerHTML = '<option value="">Выберите товар…</option>' +
    Object.entries(products).map(([id, product]) => `<option value="${escapeHtml(id)}">${escapeHtml(product.name)}</option>`).join("");
}

function setCompareNote(text) {
  document.getElementById("compare-note").textContent = text;
}

// Для вошедшего пользователя изменения сразу сохраняются в базе.
async function saveAdded(id) {
  if (getToken()) await apiRequest(`/compare/${encodeURIComponent(id)}`, { method: "POST" });
}

async function saveRemoved(ids) {
  if (getToken()) {
    await Promise.all(ids.map((id) => apiRequest(`/compare/${encodeURIComponent(id)}`, { method: "DELETE" })));
  }
}

async function loadCompare() {
  const list = await apiRequest("/products");
  products = Object.fromEntries(list.map((product) => [product.id, product]));
  fillProductSelect();
  if (!getToken()) {
    setCompareNote("Войдите в аккаунт, чтобы список сравнения сохранялся в базе данных.");
    return;
  }
  try {
    comparedIds = (await apiRequest("/compare")).map((product) => product.id);
    setCompareNote("Список сохраняется в вашем аккаунте.");
  } catch {
    setCompareNote("Не удалось загрузить сохранённый список. Войдите в аккаунт заново.");
  }
}

async function initCompare() {
  const form = document.getElementById("compare-form");
  const select = document.getElementById("add");

  try {
    await loadCompare();
  } catch (error) {
    setCompareNote(`Не удалось загрузить товары: ${error.message}. Запустите FastAPI по инструкции в README.`);
    return;
  }
  renderCompare();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = getCompareError(select.value);
    if (message) {
      showFieldError(select, message);
      return;
    }
    try {
      await saveAdded(select.value);
    } catch (error) {
      showFieldError(select, error.message);
      return;
    }
    clearFieldError(select);
    comparedIds.push(select.value);
    select.value = "";
    renderCompare();
  });

  select.addEventListener("change", () => clearFieldError(select));

  document.getElementById("clear-compare").addEventListener("click", async () => {
    try {
      await saveRemoved(comparedIds);
    } catch (error) {
      showFieldError(select, error.message);
      return;
    }
    comparedIds = [];
    clearFieldError(select);
    renderCompare();
  });

  document.getElementById("compare-head").addEventListener("click", async (event) => {
    const button = event.target.closest(".remove");
    if (!button) return;
    try {
      await saveRemoved([button.dataset.id]);
    } catch (error) {
      showFieldError(select, error.message);
      return;
    }
    comparedIds = comparedIds.filter((id) => id !== button.dataset.id);
    renderCompare();
  });
}

if (document.getElementById("compare-form")) initCompare();
