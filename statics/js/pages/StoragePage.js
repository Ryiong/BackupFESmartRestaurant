import { authorized } from '../services/HttpClient.js';
import { ASSETS } from '../utils/format.js';
import { Ingredients, Documents, Recipes, Categories, Products } from '../services/ResourceServices.js';
import { ShopPage, badge, button, chips, section, table, modal, num, money, dateTime, formModal, confirmModal, esc } from './ui.js';

const TABS = [{ id: 'ingredients', text: 'Nguyên liệu' }, { id: 'documents', text: 'Phiếu kho' }, { id: 'recipes', text: 'Công thức món' }, { id: 'prediction', text: 'Dự đoán tiêu thụ' }]
const RANGES = { WEEK: '1 tuần gần nhất', MONTH: '1 tháng gần nhất', YEAR: '1 năm gần nhất' };
const predict = (shopId, ingredientIds, type) => authorized('POST', `/prediction/${shopId}`, { body: { ingredientIds, type } });
// BE chưa trả recipeId thì dùng id món, mỗi món có đúng một công thức tạo cùng lúc với món
const recipeOf = product => product?.recipeId ?? product?.id;
const fixed = value => Number.isFinite(Number(value)) ? Number(value) : null;;
const KINDS = { FRESH: 'Tươi', DRY: 'Khô' };
const TYPES = { IMPORT: 'Nhập kho', EXPORT: 'Xuất kho', WASTE: 'Hao hụt' };
const ITEM_LISTS = ['items', 'itemResponses', 'inventoryDocumentItems', 'inventoryDocumentItemResponses', 'details', 'lines'];
const PREFIX = { IMPORT: 'PN', EXPORT: 'PX', WASTE: 'PH' };
const docCode = d => `${PREFIX[d.type] ?? 'P'}-${String(d.id).padStart(3, '0')}`;

const stockState = (stock, min) => Number(stock) <= 0 ? ['Hết hàng', 'danger']
    : Number(stock) <= Number(min) ? ['Sắp hết', 'warning'] : ['Đủ', 'success'];
const STATUS = { PENDING: ['Chờ duyệt', 'warning'], CONFIRMED: ['Đã duyệt', 'success'], CANCELLED: ['Từ chối', 'danger'] };

const docItems = (doc, ingredients = []) => {
    const list = ITEM_LISTS.map(key => doc[key]).find(Array.isArray)
        ?? Object.values(doc).find(v => Array.isArray(v) && v.every(i => i && typeof i === 'object' && 'quantity' in i));
    if (!list) return null;
    return list.map(i => {
        const known = ingredients.find(g => g.id === i.ingredientId);
        return {
            code: known?.code ?? `NL-${String(i.ingredientId ?? '').padStart(3, '0')}`,
            name: i.ingredientName ?? i.ingredient?.name ?? i.name ?? known?.name ?? `Nguyên liệu #${i.ingredientId ?? ''}`,
            unit: i.unit ?? i.ingredientUnit ?? i.ingredient?.unit ?? known?.unit ?? '',
            quantity: i.quantity,
        };
    });
};

class StoragePage extends ShopPage {
    tab = 'ingredients';
    product = 0;
    range = 'WEEK';
    skipped = new Set(); // nguyên liệu bỏ chọn
    result = null;
    running = false;

    afterRender() {
        super.afterRender();
        const find = id => this.data.items.find(i => i.id === id);
        Object.assign(this.actions, {
            tab: id => { this.tab = id; this.reload(); },
            addIngredient: () => this.editIngredient({}),
            editIngredient: id => this.editIngredient(find(id)),
            removeIngredient: id => this.run(() => Ingredients.remove(id)),
            activateIngredient: id => this.run(() => Ingredients.activate(id)),
            addDocument: () => this.addDocument(),
            viewDocument: id => this.viewDocument(find(id)),
            addLine: () => this.addLine(),
            editLine: id => this.editLine(find(id)),
            runPrediction: () => this.runPrediction(),
            removeLine: id => this.run(() => Recipes.remove(recipeOf(this.data.product), [id])),
        });
        this.addEventListener('change', e => {
            if (e.target.name === 'range') {
                this.range = e.target.value;
                this.result = null;
                this.draw(this.data);
            } else if (e.target.dataset.forecast !== undefined) {
                const id = Number(e.target.dataset.forecast);
                e.target.checked ? this.skipped.delete(id) : this.skipped.add(id);
                this.draw(this.data);
            } else if (e.target.name === 'product') {
                this.product = Number(e.target.value);
                this.reload();
            }
        });
    }

    reset() {
        this.product = 0;
        this.skipped.clear();
        this.result = null;
        this.running = false;
    }

    async fetch() {
        const tab = this.tab;
        const shopId = this.shop.id;
        if (tab === 'documents') {
            return { tab, items: await Documents.list(shopId), ingredients: await Ingredients.list(shopId, 'ACTIVE') };
        }
        if (tab === 'ingredients') {
            return { tab, items: await Ingredients.list(shopId) };
        }
        if (tab === 'prediction') {
            return { tab, items: await Ingredients.list(shopId, 'ACTIVE') };
        }
        const categories = await Categories.list(shopId, 'ACTIVE');
        const products = (await Promise.all(categories.map(c => Products.list(c.id, 'ACTIVE')))).flat();
        const product = products.find(p => p.id === this.product) ?? products[0];
        return {
            tab, products, product,
            ingredients: await Ingredients.list(shopId, 'ACTIVE'),
            items: product ? await Recipes.list(recipeOf(product)) : [],
        };
    }

    tabBar() {
        return `<div>${chips(TABS, this.tab, 'tab')}</div>`;
    }

    draw(data) {
        const content = data.tab === 'ingredients' ? this.ingredientsView(data)
            : data.tab === 'documents' ? this.documentsView(data)
                : data.tab === 'prediction' ? this.predictionView(data) : this.recipesView(data);
        this.innerHTML = `${this.tabBar()}${content}`;
    }

    ingredientsView({ items }) {
        return section('Nguyên liệu', 'Tồn kho chỉ thay đổi khi phiếu kho được duyệt hoặc khi thanh toán đơn.', button('+ Thêm nguyên liệu', 'addIngredient', { tone: 'primary' }))
            + table(['Nguyên liệu', 'Loại', 'Tồn kho', 'Tối thiểu', 'Trạng thái', ''], items.map(i => [
                esc(i.name), KINDS[i.type] ?? i.type, `${num(i.currentStock)} ${esc(i.unit)}`, `${num(i.minStock)} ${esc(i.unit)}`,
                i.status !== 'ACTIVE' ? badge('Đã tắt') : Number(i.currentStock) <= Number(i.minStock) ? badge('Sắp hết', 'danger') : badge('Đủ', 'success'),
                `<div class="flex justify-end gap-2">${button('Sửa', 'editIngredient', { id: i.id })}${i.status === 'ACTIVE'
                    ? button('Tắt', 'removeIngredient', { id: i.id, tone: 'danger' }) : button('Bật lại', 'activateIngredient', { id: i.id })}</div>`,
            ]), 'Chưa có nguyên liệu');
    }

    documentsView({ items }) {
        return section('Phiếu kho', 'Phiếu mới ở trạng thái chờ duyệt.', button('+ Tạo phiếu', 'addDocument', { tone: 'primary' }))
            + table(['Mã', 'Loại', 'Người tạo', 'Ngày tạo', 'Trạng thái', ''], items.map(d => [
                docCode(d), TYPES[d.type] ?? d.type, esc(d.createdByName ?? ''), dateTime(d.createdAt),
                badge(...(STATUS[d.status] ?? [d.status])), button(d.status === 'PENDING' ? 'Xem và duyệt' : 'Xem', 'viewDocument', { id: d.id }),
            ]), 'Chưa có phiếu kho');
    }

    async runPrediction() {
        const shopId = this.shop.id;
        const ids = this.data.items.map(i => i.id).filter(id => !this.skipped.has(id));
        if (!ids.length || this.running) return;
        this.running = true;
        this.result = null;
        this.error = '';
        this.draw(this.data);
        try {
            const rows = await predict(shopId, ids, this.range);
            if (shopId !== this.shop.id) return;
            this.result = new Map((rows ?? []).map(r => [r.ingredient?.id, r]));
        } catch (error) {
            if (shopId !== this.shop.id) return;
            this.error = error.message;
        } finally {
            if (shopId === this.shop.id) {
                this.running = false;
                if (this.tab === 'prediction') this.draw(this.data);
            }
        }
    }

    predictionView({ items }) {
        const controls = `
            <label class="flex items-center gap-2 text-sm">Dữ liệu tính từ <select name="range" class="w-48!">${Object.entries(RANGES).map(([id, text]) =>
                `<option value="${id}" ${id === this.range ? 'selected' : ''}>${text}</option>`).join('')}</select></label>
            <button type="button" data-act="runPrediction" ${this.running || items.length === this.skipped.size ? 'disabled' : ''} class="rounded-xl bg-primary-surface2 px-3 py-1.5 text-sm font-bold! text-primary-accent cursor-pointer hover:brightness-95 disabled:opacity-40 disabled:pointer-events-none">${this.running ? 'Đang tính...' : 'Dự đoán'}</button>`;
        const rows = items.map(i => {
            const r = this.result?.get(i.id);
            const need = fixed(r?.predictConsumption);
            const stock = Number(i.currentStock);
            const left = need === null ? null : stock - need;
            const status = need === null ? '—'
                : left < 0 ? badge(`Thiếu ${num(-left)} ${i.unit}`, 'danger')
                    : left <= Number(i.minStock) ? badge('Sát mức tối thiểu', 'warning') : badge('Đủ dùng', 'success');
            const r2 = fixed(r?.metrics?.r2);
            const trust = !r ? '—' : r2 === null ? 'Chưa đủ dữ liệu' : r2 >= 0.7 ? badge('Cao', 'success') : r2 >= 0.4 ? badge('Vừa', 'warning') : badge('Thấp', 'danger');
            return [
                `<label class="flex items-center gap-2"><input type="checkbox" data-forecast="${i.id}" ${this.skipped.has(i.id) ? '' : 'checked'}>${esc(i.name)}</label>`,
                `${num(stock)} ${esc(i.unit)}`,
                need === null ? '—' : `<b>${num(Math.max(need, 0))}</b> ${esc(i.unit)}`,
                status, trust,
            ];
        });
        return section('Dự đoán tiêu thụ', 'Ước tính lượng nguyên liệu dùng trong ngày kế tiếp từ lịch sử bán hàng. Chỉ để tham khảo khi lên kế hoạch nhập kho.', controls)
            + (this.error ? `<p class="rounded-2xl bg-app-danger p-3 text-app-on-danger!">${esc(this.error)}</p>` : '')
            + (this.running ? '<p class="text-primary-on-tint!" aria-live="polite">Đang huấn luyện mô hình, có thể mất vài chục giây...</p>' : '')
            + table(['Nguyên liệu', 'Tồn kho', 'Dự kiến dùng', 'Đánh giá', 'Độ tin cậy'], rows, 'Chưa có nguyên liệu đang dùng');
    }

    recipesView({ products, product, items }) {
        if (!products.length) {
            return `<p class="py-10 text-center">Chưa có món đang bán. Hãy thêm món ở trang ${button('Thực đơn', 'go', { id: 'menu' })}</p>`;
        }
        const select = `<label class="flex items-center gap-2 text-sm">Món <select name="product" class="w-48!">${products.map(p =>
            `<option value="${p.id}" ${p.id === product.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>`;
        return section('Công thức món', `${money(product.price)} · định lượng cho một phần`, select + button('+ Thêm nguyên liệu', 'addLine', { tone: 'primary' }))
            + table(['Nguyên liệu', 'Định lượng', ''], items.map(i => [
                esc(i.ingredientName), `${num(i.quantity)} ${esc(i.ingredientUnit)}`,
                `<div class="flex justify-end gap-2">${button('Sửa', 'editLine', { id: i.id })}${button('Xoá', 'removeLine', { id: i.id, tone: 'danger' })}</div>`,
            ]), 'Món này chưa có công thức');
    }

    editIngredient(item) {
        const element = this.form({
            title: item.id ? 'Sửa nguyên liệu' : 'Thêm nguyên liệu',
            fields: [
                { name: 'name', label: 'Tên nguyên liệu', value: item.name, required: true },
                { name: 'type', label: 'Loại', type: 'select', value: item.type ?? 'DRY', options: Object.entries(KINDS) },
                { name: 'unit', label: 'Đơn vị (kg, lít...)', value: item.unit, required: true },
                { name: 'minStock', label: 'Tồn kho tối thiểu', type: 'number', min: 0, step: 'any', value: item.minStock ?? 0, required: true },
                { name: 'yieldRate', label: 'Tỷ lệ thu hồi sau sơ chế (từ 0 đến 1)', type: 'number', min: 0, max: 1, step: 'any', value: item.type === 'FRESH' ? item.yieldRate : 1 },
            ],
            submit: values => {
                const fresh = values.type === 'FRESH';
                const body = { ...values, minStock: Number(values.minStock), yieldRate: fresh ? Number(values.yieldRate || 1) : 1 };
                return item.id ? Ingredients.update(item.id, body) : Ingredients.create(this.shop.id, body);
            },
        });
        const type = element.querySelector('[name="type"]');
        const yieldField = element.querySelector('[data-field="yieldRate"]');
        const sync = () => { yieldField.hidden = type.value !== 'FRESH'; };
        type.addEventListener('change', sync);
        sync();
    }

    addDocument() {
        const { ingredients } = this.data;
        if (!ingredients.length) {
            return modal(`<h2 class="text-xl!">Chưa có nguyên liệu</h2><p>Hãy thêm nguyên liệu trước khi tạo phiếu kho.</p><div class="flex justify-end">${button('Đóng', 'close')}</div>`);
        }
        const level = i => Number(i.currentStock) <= 0 ? 0 : Number(i.currentStock) <= Number(i.minStock) ? 1 : 2;
        const sorted = [...ingredients].sort((a, b) => level(a) - level(b) || a.name.localeCompare(b.name, 'vi'));
        const line = () => `
            <div data-line class="grid grid-cols-[minmax(0,1fr)_6rem_2.5rem_auto] items-center gap-2 rounded-2xl border border-app-control p-2">
                <select data-ingredient aria-label="Nguyên liệu"><option value="">Chọn nguyên liệu</option>${sorted.map(i =>
                    `<option value="${i.id}" data-unit="${esc(i.unit)}">${esc(i.name)} · ${stockState(i.currentStock, i.minStock)[0]} (còn ${num(i.currentStock)} ${esc(i.unit)})</option>`).join('')}</select>
                <input type="number" min="0" step="any" data-quantity placeholder="Số lượng" aria-label="Số lượng">
                <span data-unit class="text-sm"></span>
                <button type="button" data-remove aria-label="Xoá nguyên liệu khỏi phiếu" class="flex items-center gap-1.5 rounded-xl border border-app-danger bg-app-danger/10 px-3 py-2 text-sm font-bold! text-app-on-danger cursor-pointer hover:bg-app-danger/25"><img src="${ASSETS}/trash.svg" alt="" class="size-4">Xoá</button>
                <p data-stock class="col-span-full empty:hidden" aria-live="polite"></p>
            </div>`;
        const element = this.form({
            title: 'Tạo phiếu kho',
            fields: [
                { name: 'type', label: 'Loại phiếu', type: 'select', options: Object.entries(TYPES) },
                { name: 'note', label: 'Ghi chú', type: 'textarea' },
            ],
            body: `<fieldset class="flex flex-col gap-2"><legend class="mb-1 text-sm font-bold">Nguyên liệu trong phiếu</legend>
                <div data-lines class="flex max-h-[40dvh] flex-col gap-2 overflow-y-auto">${line()}</div>
                <div><button type="button" data-add class="rounded-xl border border-primary-tint px-3 py-1.5 text-sm cursor-pointer hover:bg-primary-tint disabled:opacity-40 disabled:pointer-events-none">+ Thêm nguyên liệu</button></div>
            </fieldset>`,
            wide: true,
            submit: (values, form) => {
                const items = [];
                for (const row of form.querySelectorAll('[data-line]')) {
                    const select = row.querySelector('[data-ingredient]');
                    const quantity = Number(row.querySelector('[data-quantity]').value);
                    if (!select.value && !quantity) continue;
                    if (!select.value) throw new Error('Hãy chọn nguyên liệu cho dòng đã nhập số lượng');
                    if (!(quantity > 0)) throw new Error(`Hãy nhập số lượng cho ${ingredients.find(i => i.id === Number(select.value)).name}`);
                    items.push({ ingredientId: Number(select.value), quantity });
                }
                if (!items.length) throw new Error('Hãy chọn ít nhất một nguyên liệu và nhập số lượng');
                return Documents.create(this.shop.id, { ...values, items });
            },
        });
        const lines = element.querySelector('[data-lines]');
        const add = element.querySelector('[data-add]');
        const refresh = () => {
            const chosen = [...lines.querySelectorAll('[data-ingredient]')].map(select => select.value).filter(Boolean);
            lines.querySelectorAll('[data-ingredient]').forEach(select => select.querySelectorAll('option[value]:not([value=""])').forEach(option => {
                option.disabled = option.value !== select.value && chosen.includes(option.value);
            }));
            lines.querySelectorAll('[data-line]').forEach(row => {
                row.querySelector('span[data-unit]').textContent = row.querySelector('[data-ingredient]').selectedOptions[0]?.dataset.unit ?? '';
            });
            add.disabled = lines.children.length >= ingredients.length;
            lines.querySelectorAll('[data-line]').forEach(showStock);
        };
        const showStock = row => {
            const info = row.querySelector('[data-stock]');
            const item = ingredients.find(i => i.id === Number(row.querySelector('[data-ingredient]').value));
            if (!item) return info.innerHTML = '';
            const quantity = Number(row.querySelector('[data-quantity]').value);
            const sign = element.querySelector('[name="type"]').value === 'IMPORT' ? 1 : -1;
            const after = Number(item.currentStock) + sign * quantity;
            const unit = esc(item.unit);
            info.innerHTML = `${badge(...stockState(item.currentStock, item.minStock))} Tồn <b>${num(item.currentStock)}</b> ${unit} · Tối thiểu ${num(item.minStock)} ${unit}`
                + (!(quantity > 0) ? '' : after < 0 ? ` · <b class="text-app-on-danger">Vượt tồn kho ${num(-after)} ${unit}</b>` : ` · Sau phiếu <b>${num(after)}</b> ${unit}`);
        };
        lines.addEventListener('change', refresh);
        lines.addEventListener('input', e => {
            if (e.target.matches('[data-quantity]')) showStock(e.target.closest('[data-line]'));
        });
        element.querySelector('[name="type"]').addEventListener('change', refresh);
        add.addEventListener('click', () => {
            lines.insertAdjacentHTML('beforeend', line());
            refresh();
            lines.lastElementChild.querySelector('select').focus();
        });
        lines.addEventListener('click', e => {
            const remove = e.target.closest('[data-remove]');
            if (!remove) return;
            if (lines.children.length > 1) remove.closest('[data-line]').remove();
            else lines.innerHTML = line();
            refresh();
        });
    }

    async viewDocument(summary) {
        let doc = summary;
        try {
            doc = { ...summary, ...(await Documents.get(summary.id)) };
        } catch (error) {
            console.error(error);
        }
        const items = docItems(doc, this.data.ingredients);
        const pending = doc.status === 'PENDING';
        const tone = { PENDING: 'text-app-warning!', CONFIRMED: 'text-app-success!', CANCELLED: 'text-app-danger!' }[doc.status] ?? '';
        const steps = [
            { title: 'Tạo phiếu', who: doc.createdByName, at: doc.createdAt },
            pending
                ? { title: 'Chờ duyệt', current: true }
                : { title: doc.status === 'CONFIRMED' ? 'Đã duyệt' : 'Đã từ chối', who: doc.reviewedBy, at: doc.reviewedAt, current: true },
        ];
        const element = modal(`
            <h2 class="-m-5 mb-0 rounded-t-4xl bg-primary-control p-3 text-center text-sm! font-bold uppercase">Chi tiết phiếu kho</h2>
            <div class="grid gap-5 md:grid-cols-[1fr_16rem]">
                <section class="flex min-w-0 flex-col gap-3">
                    <div class="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 class="text-lg font-bold">${docCode(doc)} · ${TYPES[doc.type] ?? esc(doc.type)}</h3>
                        <span class="text-sm font-bold ${tone}">${(STATUS[doc.status] ?? [doc.status])[0]}</span>
                    </div>
                    ${doc.note ? `<p class="text-sm"><b>Ghi chú:</b> ${esc(doc.note)}</p>` : ''}
                    ${items ? table(['Mã NL', 'Tên nguyên liệu', 'Số lượng', 'Đơn vị'], items.map(i => [esc(i.code), esc(i.name), num(i.quantity), esc(i.unit)]), 'Phiếu chưa có nguyên liệu')
                        : '<p class="rounded-2xl bg-primary-control p-3">Máy chủ chưa trả về danh sách nguyên liệu của phiếu này.</p>'}
                    ${doc.status === 'CANCELLED' ? `<p class="text-app-danger!"><b>Lý do từ chối:</b> ${esc(doc.rejectReason || 'Không có lý do')}</p>` : ''}
                    ${pending ? `
                        <label class="flex flex-col gap-1 text-sm font-semibold">Phản hồi của người duyệt phiếu
                            <textarea data-reason rows="3" class="resize-none rounded-xl border border-app-control p-3 font-normal" placeholder="Nhập lý do từ chối (bắt buộc khi từ chối)…"></textarea>
                        </label>
                        <p data-part="error" role="alert" class="text-app-danger! empty:hidden"></p>
                        <div class="flex flex-wrap justify-end gap-2">${button('Từ chối duyệt', 'reject', { tone: 'danger' })}${button('Phê duyệt phiếu', 'approve', { tone: 'primary' })}</div>` : ''}
                </section>
                <aside class="flex flex-col gap-3">
                    <h3 class="text-base font-bold">Lịch sử trạng thái phiếu</h3>
                    <ol class="flex flex-col gap-3">${steps.map((step, n) => `
                        <li class="flex gap-3">
                            <span class="grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold ${step.current ? 'bg-app-warning text-app-on-warning' : 'bg-primary-control'}">${n + 1}</span>
                            <div class="min-w-0"><p class="font-semibold">${step.title}</p>${step.at ? `<p class="text-xs">${esc(step.who ?? '')}<br>${dateTime(step.at)}</p>` : ''}</div>
                        </li>`).join('')}</ol>
                </aside>
            </div>
            <div class="flex justify-end">${button('Đóng', 'close')}</div>`, { wide: 'xl' });
        const finish = () => { element.close(); this.reload(); };
        element.addEventListener('click', e => {
            const act = e.target.closest('[data-act]')?.dataset.act;
            if (act === 'approve') confirmModal('Duyệt phiếu', 'Tồn kho sẽ được cập nhật ngay.', async () => {
                await Documents.approve(this.shop.id, doc.id);
                finish();
            }, 'Duyệt');
            if (act === 'reject') {
                const reason = element.querySelector('[data-reason]').value.trim();
                const error = element.querySelector('[data-part="error"]');
                if (!reason) { error.textContent = 'Hãy nhập lý do từ chối'; return; }
                error.textContent = '';
                Documents.reject(this.shop.id, doc.id, reason).then(finish, e => { error.textContent = e.message; });
            }
        });
    }

    addLine() {
        const { product, ingredients, items } = this.data;
        const used = new Set(items.map(i => i.ingredientName));
        const free = ingredients.filter(i => !used.has(i.name));
        this.form({
            title: `Thêm nguyên liệu · ${product.name}`,
            fields: [
                { name: 'ingredientId', label: 'Nguyên liệu', type: 'select', options: free.map(i => [i.id, `${i.name} (${i.unit})`]) },
                { name: 'quantity', label: 'Định lượng', type: 'number', min: 0, step: 'any', required: true },
            ],
            submit: ({ ingredientId, quantity }) => {
                if (!ingredientId) throw new Error('Không còn nguyên liệu để thêm. Hãy tạo thêm ở tab Nguyên liệu');
                return Recipes.create(recipeOf(product), [{ ingredientId: Number(ingredientId), quantity: Number(quantity) }]);
            },
        });
    }

    editLine(line) {
        const { product } = this.data;
        this.form({
            title: line.ingredientName,
            fields: [{ name: 'quantity', label: `Định lượng (${line.ingredientUnit})`, type: 'number', min: 0, step: 'any', value: line.quantity, required: true }],
            submit: ({ quantity }) => Recipes.update(recipeOf(product), [{ id: line.id, quantity: Number(quantity) }]),
        });
    }
}

customElements.define('storage-page', StoragePage);
