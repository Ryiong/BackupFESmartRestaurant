import { Categories, Products } from '../services/ResourceServices.js';
import { ShopPage, badge, button, chips, empty, money, esc } from './ui.js';

class MenuPage extends ShopPage {
    category = 0;

    afterRender() {
        super.afterRender();
        Object.assign(this.actions, {
            category: id => { this.category = id; this.draw(this.data); },
            add: () => this.edit({}),
            edit: id => this.edit(this.data.flatMap(c => c.products).find(p => p.id === id)),
            remove: id => this.run(() => Products.remove(id)),
            activate: id => this.run(() => Products.activate(id)),
        });
    }

    reset() {
        this.category = 0;
    }

    async fetch() {
        const categories = await Categories.list(this.shop.id, 'ACTIVE');
        return Promise.all(categories.map(async c => ({ ...c, products: await Products.list(c.id) })));
    }

    draw(categories) {
        if (!categories.length) {
            return empty(this, {
                title: 'Chưa có danh mục món ăn',
                before: 'Cần có danh mục trước khi thêm món.',
                link: 'Cài đặt cửa hàng', go: 'shop-settings',
                after: 'để tạo danh mục món ăn',
            });
        }
        const products = categories.filter(c => !this.category || c.id === this.category)
            .flatMap(c => c.products.map(p => ({ ...p, category: c.name })));
        this.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-3">
            ${chips([{ id: 0, text: 'Tất cả' }, ...categories.map(c => ({ id: c.id, text: c.name }))], this.category, 'category')}
            ${button('+ Thêm món', 'add', { tone: 'primary' })}
        </div>` + (products.length ? `
        <div class="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-4">${products.map(p => `
            <article class="flex flex-col overflow-hidden rounded-2xl border border-primary-tint bg-app-white">
                ${p.imageUrl ? `<img src="${esc(p.imageUrl)}" alt="${esc(p.name)}" loading="lazy" class="aspect-4/3 w-full object-cover">`
                    : '<div class="grid aspect-4/3 place-items-center bg-primary-tint text-primary-on-tint">Chưa có ảnh</div>'}
                <div class="flex flex-1 flex-col gap-1 p-3">
                    <h3>${esc(p.name)}</h3>
                    <p class="text-primary-on-tint!">${esc(p.category)}</p>
                    <p><b>${money(p.price)}</b> ${p.status === 'ACTIVE' ? badge('Đang bán', 'success') : badge('Ngừng bán')}</p>
                    <div class="mt-auto flex gap-2 pt-2">${button('Sửa', 'edit', { id: p.id })}${p.status === 'ACTIVE'
                        ? button('Ngừng bán', 'remove', { id: p.id, tone: 'danger' })
                        : button('Bán lại', 'activate', { id: p.id })}</div>
                </div>
            </article>`).join('')}
        </div>` : '<p class="py-10 text-center">Danh mục này chưa có món</p>');
    }

    edit(product) {
        const creating = !product.id;
        this.form({
            title: creating ? 'Thêm món' : 'Sửa món',
            fields: [
                ...(creating ? [{ name: 'categoryId', label: 'Danh mục', type: 'select', value: this.category, options: this.data.map(c => [c.id, c.name]) }] : []),
                { name: 'name', label: 'Tên món', value: product.name, required: true },
                { name: 'price', label: 'Giá (đ)', type: 'number', min: 0, step: 'any', value: product.price, required: true },
                { name: 'description', label: 'Mô tả', type: 'textarea', value: product.description },
                { name: 'imageFile', label: 'Ảnh món', type: 'file', current: product.imageUrl },
            ],
            submit: ({ categoryId, imageFile, ...values }) => {
                const body = new FormData();
                Object.entries(values).forEach(([key, value]) => body.append(key, value));
                if (imageFile) body.append('imageFile', imageFile);
                return creating ? Products.create(Number(categoryId), body) : Products.update(product.id, body);
            },
        });
    }
}

customElements.define('menu-page', MenuPage);
