// Каталог загружается с FastAPI, фильтры продолжают работать на стороне браузера.
let serverProducts = [];
const money = value => new Intl.NumberFormat("ru-RU", {style:"currency",currency:"RUB",maximumFractionDigits:0}).format(value);
function renderServerProducts(items) {
  const list = document.getElementById("product-list");
  list.innerHTML = items.map(p => `<li data-name="${escapeHtml(p.name)}" data-category="${escapeHtml(p.category)}" data-brand="${escapeHtml(p.brand)}" data-price="${p.price}" data-stock="${p.in_stock}" data-sale="${p.on_sale}" data-ram="${p.ram || ''}" data-order="${p.id}">
    <article class="card"><img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)} — фото товара" width="400" height="300" loading="lazy">
    <h3><a href="product.html?id=${encodeURIComponent(p.id)}">${escapeHtml(p.name)}</a></h3><p class="desc">${escapeHtml(p.description)}</p>
    <p class="price" data-price-rub="${p.price}">${money(p.price)}</p>${p.on_sale?'<p><span class="badge">Скидка</span></p>':''}${p.in_stock?'':'<p><span class="badge badge-out">Нет в наличии</span></p>'}
    <div class="card-actions"><button class="btn btn-alt add-compare" data-id="${escapeHtml(p.id)}" type="button">В мой список сравнения</button></div></article></li>`).join("");
  document.getElementById("result-count").textContent = items.length;
  document.getElementById("empty-message").hidden = items.length !== 0;
  document.querySelectorAll(".add-compare").forEach(button => button.addEventListener("click", async () => {
    if (!getToken()) { location.href = "auth.html"; return; }
    try { await apiRequest(`/compare/${encodeURIComponent(button.dataset.id)}`, {method:"POST"}); button.textContent="Добавлено"; button.disabled=true; }
    catch(e) { alert(e.message); }
  }));
}
function applyServerFilters() {
  const form=document.getElementById('catalog-form'); const d=new FormData(form);
  let items=serverProducts.filter(p=>{
    const q=String(d.get('q')||'').trim().toLowerCase();
    return (!q||p.name.toLowerCase().includes(q)) && (!d.get('category')||p.category===d.get('category')) &&
      (d.get('pmin')===''||p.price>=Number(d.get('pmin'))) && (d.get('pmax')===''||p.price<=Number(d.get('pmax'))) &&
      (!d.has('stock')||p.in_stock) && (!d.has('sale')||p.on_sale) &&
      (!d.getAll('ram').length||d.getAll('ram').includes(String(p.ram))) && (!d.getAll('brand').length||d.getAll('brand').includes(p.brand));
  });
  const sort=d.get('sort'); if(sort==='price-asc')items.sort((a,b)=>a.price-b.price); if(sort==='price-desc')items.sort((a,b)=>b.price-a.price); if(sort==='name')items.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  renderServerProducts(items);
}
async function loadServerCatalog(){
  const list=document.getElementById('product-list'); list.innerHTML='<li class="status">Загружаем каталог с сервера…</li>';
  try { serverProducts=await apiRequest('/products'); applyServerFilters(); }
  catch(e){ list.innerHTML=`<li class="status" role="alert">Не удалось загрузить каталог: ${escapeHtml(e.message)}. Запустите FastAPI по инструкции в README.</li>`; }
  const form=document.getElementById('catalog-form'); form.addEventListener('submit',e=>{e.preventDefault();applyServerFilters();}); form.addEventListener('input',applyServerFilters); form.addEventListener('change',applyServerFilters); form.addEventListener('reset',()=>setTimeout(applyServerFilters,0));
}
document.addEventListener('DOMContentLoaded',loadServerCatalog);
