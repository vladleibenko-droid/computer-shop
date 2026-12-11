// Главная страница показывает подборку товаров, полученную из базы данных.
document.addEventListener('DOMContentLoaded', async () => {
 const list=document.getElementById('home-products'); if(!list)return;
 try { const products=await apiRequest('/products'); const featured=products.slice(0,6);
 list.innerHTML=featured.map(p=>`<li><article class="card"><img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)} — фото товара" width="400" height="300" loading="lazy"><h3><a href="product.html?id=${encodeURIComponent(p.id)}">${escapeHtml(p.name)}</a></h3><p class="desc">${escapeHtml(p.description)}</p><p class="price">${Number(p.price).toLocaleString('ru-RU')} ₽</p></article></li>`).join('');
 } catch(e) { list.insertAdjacentHTML('beforebegin',`<p class="status">Сервер пока недоступен: ${escapeHtml(e.message)}</p>`); }
});
