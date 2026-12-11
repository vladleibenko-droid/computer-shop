// Подробная карточка товара получает актуальные сведения из таблицы products.
document.addEventListener('DOMContentLoaded', async () => {
  const id = new URLSearchParams(location.search).get('id') || 'aurum15';
  const article = document.querySelector('article.product');
  if (!article) return;
  try {
    const p = await apiRequest(`/products/${encodeURIComponent(id)}`);
    document.title = p.name;
    article.querySelector('h1').textContent = p.name;
    article.querySelector('img').src = p.image;
    article.querySelector('img').alt = `${p.name} — фото товара`;
    const intro = article.querySelector('div > p');
    if (intro) intro.textContent = p.description;
    const price = article.querySelector('[data-price-rub]');
    price.dataset.priceRub = p.price;
    price.textContent = new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0}).format(p.price);
    const specs = article.querySelector('dl');
    specs.innerHTML = Object.entries(p.specs).map(([k,v])=>`<div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`).join('');
    const badge = article.querySelector('.badge');
    badge.textContent = p.in_stock ? 'В наличии' : 'Нет в наличии';
    badge.classList.toggle('badge-out', !p.in_stock);
    const add = article.querySelector('button.btn');
    add.textContent = 'Добавить в мой список сравнения';
    add.addEventListener('click', async () => {
      if (!getToken()) { location.href='auth.html'; return; }
      try { await apiRequest(`/compare/${encodeURIComponent(p.id)}`,{method:'POST'}); add.textContent='Добавлено в сравнение'; }
      catch(e) { alert(e.message); }
    });
    const crumb= document.querySelector('.crumbs span'); if(crumb) crumb.textContent=p.name;
  } catch(e) { article.innerHTML = `<h1>Товар не найден</h1><p>${escapeHtml(e.message)}</p><p><a href="catalog.html">Вернуться в каталог</a></p>`; }
});
