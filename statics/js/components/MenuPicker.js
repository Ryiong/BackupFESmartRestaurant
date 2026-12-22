import { BaseComponent } from './BaseComponent.js';
import { ASSETS, escapeHTML as esc } from '../utils/format.js';

const money = value => `${Number(value ?? 0).toLocaleString('vi-VN')} đ`;
// tìm không phân biệt hoa thường và dấu tiếng Việt
const plain = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
const STEP = 'grid size-9 place-items-center rounded-xl border border-app-control text-xl font-bold leading-none cursor-pointer';

/**
 * Thực đơn để chọn món: lọc theo danh mục, tìm tên, ảnh món, số lượng, ghi chú.
 * Không gọi API, dùng được cho cả trang quản lý và trang khách:
 *   picker.menu = [{ id, name, products: [{ id, name, price, imageUrl, description }] }]
 *   picker.items -> [{ productId, quantity, note }], picker.total, sự kiện "menu-change"
 */
class MenuPicker extends BaseComponent {
    groups = [];
    category = 0;
    keyword = '';
    cart = new Map(); // productId -> { quantity, note }

    set menu(groups) {
        this.groups = groups.filter(g => g.products.length);
        this.category = 0;
        this.cart.clear();
        if (this._rendered) this.draw();
    }

    get items() {
        return [...this.cart].map(([productId, { quantity, note }]) => ({ productId, quantity, note: note.trim() || null }));
    }

    get total() {
        return this.products.reduce((sum, p) => sum + Number(p.price) * (this.cart.get(p.id)?.quantity ?? 0), 0);
    }

    get products() {
        return this.groups.flatMap(g => g.products);
    }

    render() {
        this.classList.add('flex', 'min-w-0', 'flex-col', 'gap-3');
        this.innerHTML = `
        <input type="search" data-search placeholder="Tìm món..." aria-label="Tìm món">
        <div data-part="categories" class="flex shrink-0 gap-2 overflow-x-auto pb-1"></div>
        <div data-part="list" class="flex h-[48dvh] flex-col gap-4 overflow-y-auto pr-1"></div>
        <p class="flex items-center justify-between gap-3 rounded-2xl bg-primary-tint px-4 py-2" aria-live="polite">
            <span data-part="count" class="text-sm!"></span><span class="text-sm!">Tạm tính: <b data-part="total"></b></span>
        </p>`;
    }

    afterRender() {
        this.addEventListener('click', e => {
            const chip = e.target.closest('[data-category]');
            if (chip) {
                this.category = Number(chip.dataset.category);
                this.draw();
                this.part('list').scrollTop = 0;
            }
            const step = e.target.closest('[data-step]');
            if (step) this.change(step.closest('[data-product]'), Number(step.dataset.step));
        });
        this.addEventListener('input', e => {
            if (e.target.matches('[data-search]')) {
                this.keyword = e.target.value;
                this.drawList();
            } else if (e.target.matches('[data-note]')) {
                this.cart.get(Number(e.target.closest('[data-product]').dataset.product)).note = e.target.value;
            }
        });
        // Enter trong ô tìm hoặc ghi chú không được gửi đơn
        this.addEventListener('keydown', e => {
            if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault();
        });
        // ảnh lỗi thì dùng biểu tượng món ăn
        this.addEventListener('error', e => {
            if (e.target.matches('img[data-photo]')) this.fallback(e.target);
        }, true);
        this.draw();
    }

    part(name) {
        return this.querySelector(`[data-part="${name}"]`);
    }

    fallback(image) {
        image.removeAttribute('data-photo');
        image.src = `${ASSETS}/dish.svg`;
        image.className = 'aspect-4/3 w-full bg-primary-tint object-contain p-6';
    }

    draw() {
        const chips = [{ id: 0, name: 'Tất cả', products: this.products }, ...this.groups];
        this.part('categories').innerHTML = chips.map(c => `
            <button type="button" data-category="${c.id}" aria-pressed="${c.id === this.category}" class="shrink-0 rounded-xl border border-primary-tint bg-app-white px-4 py-1.5 whitespace-nowrap cursor-pointer aria-pressed:border-primary-surface2 aria-pressed:bg-primary-control aria-pressed:font-bold!">${esc(c.name)} (${c.products.length})</button>`).join('');
        this.drawList();
        this.drawTotal();
    }

    drawList() {
        const word = plain(this.keyword.trim());
        const shown = this.groups
            .filter(g => !this.category || g.id === this.category)
            .map(g => ({ ...g, products: g.products.filter(p => plain(p.name).includes(word)) }))
            .filter(g => g.products.length);
        this.part('list').innerHTML = shown.map(g => `
            <section>
                <h3 class="mb-2 text-sm! uppercase">${esc(g.name)}</h3>
                <div class="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-3">${g.products.map(p => this.card(p)).join('')}</div>
            </section>`).join('') || `<p class="py-10 text-center">${this.groups.length ? 'Không tìm thấy món' : 'Chưa có món nào đang bán'}</p>`;
        this.part('list').querySelectorAll('img:not([data-photo])').forEach(image => this.fallback(image));
    }

    card(p) {
        const { quantity = 0, note = '' } = this.cart.get(p.id) ?? {};
        return `
            <article data-product="${p.id}" class="flex flex-col overflow-hidden rounded-2xl border ${quantity ? 'border-primary-surface2' : 'border-primary-tint'} bg-app-white">
                <img alt="" loading="lazy" ${p.imageUrl ? `data-photo src="${esc(p.imageUrl)}"` : ''} class="aspect-4/3 w-full object-cover">
                <div class="flex flex-1 flex-col gap-1 p-2">
                    <p class="font-semibold!">${esc(p.name)}</p>
                    ${p.description ? `<p class="line-clamp-2 text-xs! text-primary-on-tint!">${esc(p.description)}</p>` : ''}
                    <p class="mt-auto"><b>${money(p.price)}</b></p>
                    <div class="flex items-center justify-between gap-2">
                        <button type="button" data-step="-1" aria-label="Giảm ${esc(p.name)}" ${quantity ? '' : 'disabled'} class="${STEP} disabled:opacity-40 disabled:pointer-events-none">−</button>
                        <output aria-label="Số lượng ${esc(p.name)}" class="text-lg font-bold">${quantity}</output>
                        <button type="button" data-step="1" aria-label="Tăng ${esc(p.name)}" class="${STEP} bg-primary-surface2 text-primary-accent">+</button>
                    </div>
                    <input type="text" data-note value="${esc(note)}" placeholder="Ghi chú" aria-label="Ghi chú ${esc(p.name)}" ${quantity ? '' : 'hidden'}>
                </div>
            </article>`;
    }

    change(card, step) {
        const id = Number(card.dataset.product);
        const item = this.cart.get(id) ?? { quantity: 0, note: '' };
        item.quantity = Math.max(0, item.quantity + step);
        if (item.quantity) this.cart.set(id, item);
        else this.cart.delete(id);

        // chỉ sửa đúng thẻ vừa bấm để không tải lại ảnh và không mất vị trí cuộn
        card.querySelector('output').value = item.quantity;
        card.querySelector('[data-step="-1"]').disabled = !item.quantity;
        const note = card.querySelector('[data-note]');
        note.hidden = !item.quantity;
        if (!item.quantity) note.value = item.note = '';
        card.classList.toggle('border-primary-surface2', item.quantity > 0);
        card.classList.toggle('border-primary-tint', !item.quantity);
        this.drawTotal();
        this.dispatchEvent(new CustomEvent('menu-change', { bubbles: true }));
    }

    drawTotal() {
        const count = this.items.reduce((sum, i) => sum + i.quantity, 0);
        this.part('count').textContent = count ? `Đã chọn ${count} món` : 'Chưa chọn món';
        this.part('total').textContent = money(this.total);
    }
}

customElements.define('menu-picker', MenuPicker);
