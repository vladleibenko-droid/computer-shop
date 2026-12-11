// Курсы валют ЦБ РФ: показываем цены в рублях, долларах, евро или юанях.

const RATES_URL = "https://www.cbr-xml-daily.ru/daily_json.js";
const RATES_TIMEOUT_MS = 8000;

let currencyRates = null;

function setRatesStatus(text, state) {
  const status = document.getElementById("rates-status");
  status.textContent = text;
  status.className = "status " + state;
}

async function fetchRates() {
  const response = await fetch(RATES_URL, { signal: AbortSignal.timeout(RATES_TIMEOUT_MS) });
  if (!response.ok) throw new Error("Сервер ответил кодом " + response.status);
  const data = await response.json();
  return { date: new Date(data.Date), valute: data.Valute };
}

function getRubPerUnit(code) {
  const currency = currencyRates.valute[code];
  return currency.Value / currency.Nominal;
}

function formatPrice(priceRub, code) {
  const amount = code === "RUB" ? priceRub : priceRub / getRubPerUnit(code);
  return new Intl.NumberFormat("ru-RU", { style: "currency", currency: code, maximumFractionDigits: 0 }).format(amount);
}

function showPrices(code) {
  document.querySelectorAll("[data-price-rub]").forEach((element) => {
    element.textContent = formatPrice(Number(element.dataset.priceRub), code);
  });
}

async function loadRates() {
  const select = document.getElementById("currency");
  const retryButton = document.getElementById("rates-retry");
  select.disabled = true;
  retryButton.hidden = true;
  setRatesStatus("Загружаем курсы валют…", "loading");
  try {
    currencyRates = await fetchRates();
    select.disabled = false;
    setRatesStatus("Курс ЦБ РФ на " + currencyRates.date.toLocaleDateString("ru-RU"), "ok");
  } catch (error) {
    setRatesStatus("Не удалось загрузить курсы валют, цены показаны в рублях. Проверьте интернет и повторите попытку.", "error");
    retryButton.hidden = false;
  }
}

function initCurrency() {
  const panel = document.querySelector(".currency");
  if (!panel) return;
  panel.hidden = false;
  document.getElementById("currency").addEventListener("change", (event) => showPrices(event.target.value));
  document.getElementById("rates-retry").addEventListener("click", loadRates);
  loadRates();
}

initCurrency();
