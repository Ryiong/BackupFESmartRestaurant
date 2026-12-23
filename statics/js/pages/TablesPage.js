import { Areas, Tables, Orders } from '../services/ResourceServices.js';
import { authorized } from '../services/HttpClient.js';
import { Realtime } from '../services/Realtime.js';
import { ShopPage, badge, button, chips, empty, modal, money, confirmModal, esc } from './ui.js';
import { addDishes, activeItems, compactItems, hhmm, itemTable, orderTotal } from './orderView.js';
import { PRINT_RULES } from './PrintersPage.js';
import { customerOrderUrl, qrDialog } from './qrDialog.js';

// chỉ hỏi lại định kỳ khi mất kết nối WebSocket
const REFRESH = 5000;
// từ độ rộng này chi tiết bàn hiện thành khung bên cạnh sơ đồ, nhỏ hơn thì là popup
const isWide = () => matchMedia('(min-width: 1200px)').matches;
const PANEL = 'hidden max-h-[calc(100dvh-9rem)] flex-col gap-3 self-start overflow-y-auto rounded-3xl border border-primary-tint bg-app-white p-5 min-[1200px]:sticky min-[1200px]:top-0 min-[1200px]:flex';

class TablesPage extends ShopPage {
    area = 0;
    selected = null;
    current = null;
    panel = document.createElement('aside');

    afterRender() {
        super.afterRender();
        this.panel.className = PANEL;
        this.panel.setAttribute('aria-label', 'Chi tiết bàn');
        this.bindDetail(this.panel, () => this.current, {
            more: () => this.dish(this.current.table, false),
            done: (kind, to) => {
                if (to) this.selected = to;
                this.reload();
            },
        });
        Object.assign(this.actions, {
            area: id => { this.area = id; this.draw(this.data); },
            table: id => this.openTable(this.find(id)),
            closePanel: () => { this.selected = null; this.draw(this.data); },
        });
        addEventListener('shop-changed', () => this.refresh());
    }

    reset() {
        this.area = 0;
        this.selected = null;
    }

    find(id) {
        return this.data?.flatMap(a => a.tables).find(t => t.id === id);
    }

    async load(shop) {
        clearInterval(this.timer);
        await super.load(shop);
        clearInterval(this.timer);
        this.timer = setInterval(() => {
            if (!Realtime.connected || this.stale) this.refresh();
        }, REFRESH);
    }

    // đang ẩn hoặc đang mở popup thì đánh dấu lại để tải sau
    refresh() {
        if (!this.shop) return;
        this.stale = document.hidden || !this.checkVisibility() || Boolean(document.querySelector('dialog[open]'));
        if (!this.stale) this.reload();
    }

    async fetch() {
        const areas = await Areas.list(this.shop.id, 'ACTIVE');
        return Promise.all(areas.map(async area => ({ ...area, tables: await Tables.list(area.id, 'ACTIVE') })));
    }

    draw(areas) {
        if (!areas.some(a => a.tables.length)) {
            return empty(this, {
                title: 'Chưa có khu vực và bàn',
                before: 'Cửa hàng hiện tại chưa có khu vực và bàn để sử dụng.',
                link: 'Cài đặt cửa hàng', go: 'shop-settings',
                after: 'để thêm khu vực và bàn',
            });
        }
        const shown = areas.filter(a => !this.area || a.id === this.area);
        const tables = areas.flatMap(a => a.tables);
        const busy = tables.filter(t => t.orderStatus === 'OCCUPIED').length;
        const tone = t => t.id === this.selected ? 'border-primary-accent bg-primary-accent text-primary-on-accent'
            : t.orderStatus === 'OCCUPIED' ? 'border-primary-surface2 bg-primary-control' : 'border-primary-tint bg-app-white';
        this.innerHTML = `
        <div class="grid items-start gap-5 min-[1200px]:grid-cols-[minmax(0,1fr)_26rem]">
            <div class="flex min-w-0 flex-col gap-4">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    ${chips([{ id: 0, text: 'Tất cả' }, ...areas.map(a => ({ id: a.id, text: a.name }))], this.area, 'area')}
                    <p class="w-auto!"><b>${busy}</b> đang phục vụ · <b>${tables.length - busy}</b> bàn trống</p>
                </div>
                ${shown.map(a => `
                <section>
                    <h3 class="mb-2 uppercase">${esc(a.name)}</h3>
                    <div class="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">${a.tables.map(t => `
                        <button type="button" data-act="table" data-id="${t.id}" aria-pressed="${t.id === this.selected}" class="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border p-3 cursor-pointer transition-transform duration-500 ease-bouncy hover:scale-105 ${tone(t)}">
                            <b class="uppercase text-inherit!">${esc(t.name)}</b>
                            <span class="text-inherit!">${t.orderStatus === 'OCCUPIED' ? 'Đang phục vụ' : 'Trống'}</span>
                        </button>`).join('') || '<p>Chưa có bàn</p>'}</div>
                </section>`).join('')}
            </div>
            <div data-slot></div>
        </div>`;
        this.querySelector('[data-slot]').replaceWith(this.panel);
        this.refreshPanel();
    }

    // nạp lại khung chi tiết của bàn đang chọn (chỉ khi màn hình đủ rộng)
    async refreshPanel() {
        if (!isWide()) return;
        const run = this.panelRun = (this.panelRun ?? 0) + 1;
        const table = this.find(this.selected);
        if (!table) {
            this.selected = null;
            this.current = null;
            this.panel.innerHTML = '<div class="grid min-h-48 place-items-center text-center"><p>Chọn một bàn để xem chi tiết, gọi món hoặc thanh toán.</p></div>';
            return;
        }
        let order = null;
        let error = '';
        if (table.orderStatus === 'OCCUPIED') {
            try {
                order = await Orders.current(table.id);
            } catch (e) {
                error = e.message;
            }
        }
        if (run !== this.panelRun) return;
        this.current = { table, order };
        this.panel.innerHTML = this.detailHtml(table, order, true) + (error ? `<p class="text-app-danger!">${esc(error)}</p>` : '');
    }

    usedText(since) {
        const minutes = Math.max(0, Math.round((Date.now() - since) / 60000));
        return minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`;
    }

    pickTable({ title, hint, from, wanted }) {
        return new Promise(resolve => {
            const reason = t => t.id === from.id ? 'Bàn hiện tại' : (t.orderStatus === 'OCCUPIED') === wanted ? '' : wanted ? 'Bàn đang trống' : 'Bàn đang phục vụ';
            const element = modal(`
                <h2 class="text-xl!">${esc(title)}</h2><p class="text-primary-on-tint!">${esc(hint)}</p>
                <div class="flex max-h-[55dvh] flex-col gap-3 overflow-y-auto">${this.data.map(a => `
                    <section><h3 class="mb-2 text-sm! uppercase">${esc(a.name)}</h3>
                    <div class="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">${a.tables.map(t => `
                        <button type="button" data-target="${t.id}" ${reason(t) ? 'disabled' : ''} class="flex min-h-16 flex-col items-center justify-center rounded-2xl border border-primary-tint bg-app-white p-2 text-sm cursor-pointer enabled:hover:bg-primary-tint disabled:opacity-40 disabled:pointer-events-none">
                            <b class="uppercase">${esc(t.name)}</b><span class="text-xs! text-inherit!">${esc(reason(t) || (t.orderStatus === 'OCCUPIED' ? 'Đang phục vụ' : 'Trống'))}</span>
                        </button>`).join('')}</div></section>`).join('')}</div>
                <div class="flex justify-end">${button('Huỷ', 'close')}</div>`);
            let chosen = null;
            element.addEventListener('click', e => {
                const target = e.target.closest('[data-target]');
                if (target) {
                    chosen = Number(target.dataset.target);
                    element.close();
                }
            });
            element.addEventListener('modal-close', () => resolve(chosen));
        });
    }

    // nội dung chi tiết bàn dùng chung cho popup (màn hình nhỏ) và khung bên cạnh (màn hình lớn)
    detailHtml(table, order, panel) {
        const area = this.data.find(a => a.tables.some(t => t.id === table.id));
        const items = order ? activeItems(order) : [];
        const since = items.length ? Math.min(...items.map(i => new Date(i.createdAt).getTime())) : null;
        const lines = items.reduce((n, i) => n + i.quantity, 0);
        const info = (label, value) => `<p>${label}: <b>${value}</b></p>`;
        const voidButton = i => button('Huỷ món', 'void', { id: i.id, tone: 'danger' });
        return `
            <div class="flex items-start justify-between gap-3">
                <h2 class="text-xl!">Chi tiết bàn</h2>
                ${panel ? `<button type="button" data-act="closePanel" aria-label="Đóng chi tiết bàn" class="grid size-8 place-items-center rounded-full border border-primary-tint text-lg leading-none cursor-pointer hover:bg-primary-tint">×</button>` : ''}
            </div>
            <div class="flex flex-col gap-2 rounded-2xl bg-primary-tint p-4">
                <div class="flex items-start justify-between gap-3"><h3 class="uppercase">${esc(table.name)}</h3>${order ? badge('Đang phục vụ', 'warning') : badge('Trống')}</div>
                ${info('Khu vực', esc(area?.name ?? ''))}
                ${order && since ? info('Giờ vào', `${hhmm(since)} <span class="font-normal">(đã dùng ${this.usedText(since)})</span>`) : ''}
                ${order ? info('Số món đang gọi', lines) : ''}
                ${order ? `<div class="flex flex-wrap gap-2">${button('Gộp bàn', 'merge')}${button('Chuyển bàn', 'move')}</div>` : ''}
                <div class="mt-1 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-app-white p-3">
                    <label class="flex items-center gap-3 text-sm font-semibold">QR gọi món <input type="checkbox" data-qr ${table.qrEnabled ? 'checked' : ''}></label>
                    <span data-part="qr" ${table.qrEnabled ? '' : 'hidden'}>${button('Xem QR', 'qr')}</span>
                </div>
            </div>
            ${order ? `<h3>Danh sách đặt món (${lines} món)</h3>
                ${panel ? compactItems(order, voidButton) : itemTable(order, voidButton)}
                <p class="text-right">Tạm tính: <b>${money(orderTotal(order))}</b></p>` : '<p class="text-primary-on-tint!">Bàn đang trống, hãy bấm Đặt món khi khách vào bàn.</p>'}
            <p data-part="status" role="status" class="text-sm empty:hidden"></p>
            <div class="flex flex-wrap justify-end gap-2">
                ${panel ? '' : button('Đóng', 'close')}
                ${order && items.length ? button('In phiếu bếp', 'print', { id: 'KITCHEN_ORDER' }) + button('In tạm tính', 'print', { id: 'PROVISIONAL_BILL' }) : ''}
                ${button('Đặt món', 'more', { tone: order ? 'plain' : 'primary' })}
                ${order ? button('Thanh toán', 'pay', { tone: 'primary' }) : ''}
            </div>`;
    }

    // gắn thao tác cho vùng chi tiết; get() trả { table, order } hiện tại
    // hooks.more mở popup gọi món, hooks.done(loại, bàn đích) chạy sau khi thao tác thành công
    bindDetail(root, get, hooks) {
        const tell = text => {
            const status = root.querySelector('[data-part="status"]');
            if (status) status.textContent = text;
        };
        const move = async (kind, task) => {
            const { table } = get();
            const to = await this.pickTable(kind === 'move'
                ? { title: 'Chuyển bàn', hint: 'Chọn một bàn trống để chuyển tới.', from: table, wanted: false }
                : { title: 'Gộp bàn', hint: 'Chọn bàn đang phục vụ để gộp vào, bàn đó sẽ là bàn chính.', from: table, wanted: true });
            if (!to) return;
            try {
                await task(to);
                hooks.done(kind, to);
            } catch (error) {
                tell(error.message);
            }
        };

        root.addEventListener('change', async e => {
            if (!e.target.matches('[data-qr]')) return;
            const input = e.target;
            const { table } = get();
            input.disabled = true;
            try {
                await Tables.update(table.id, { name: table.name, qrEnabled: input.checked });
                table.qrEnabled = input.checked;
                root.querySelector('[data-part="qr"]').hidden = !input.checked;
                tell(input.checked ? 'Đã bật QR gọi món' : 'Đã tắt QR gọi món');
            } catch (error) {
                input.checked = !input.checked;
                tell(error.message);
            }
            input.disabled = false;
        });
        root.addEventListener('click', async e => {
            const target = e.target.closest('[data-act]');
            const act = target?.dataset.act;
            if (!act) return;
            const { table, order } = get();
            if (act === 'qr') qrDialog({ tableName: table.name, url: customerOrderUrl(this.shop.id, table.id) });
            if (act === 'more') hooks.more();
            if (act === 'move') move('move', to => Orders.move(this.shop.id, table.id, to));
            if (act === 'merge') move('merge', to => Orders.merge(this.shop.id, table.id, to));
            if (act === 'print') {
                try {
                    await authorized('POST', `/order/${this.shop.id}/receipt/${order.id}`, { query: { printRuleId: PRINT_RULES[target.dataset.id].id } });
                    tell('Đã gửi lệnh in');
                } catch (error) {
                    tell(error.message);
                }
            }
            if (act === 'void') confirmModal('Huỷ món', 'Món sẽ được báo huỷ tới bếp.', async () => {
                await Orders.removeItems(this.shop.id, table.id, [Number(target.dataset.id)]);
                hooks.done('void');
            }, 'Huỷ món');
            if (act === 'pay') confirmModal('Thanh toán', `Xác nhận đã thu ${money(orderTotal(order))} của ${table.name}?`, async () => {
                await Orders.pay(this.shop.id, order.id);
                hooks.done('pay');
            }, 'Đã thu tiền');
        });
    }

    // popup gọi món; ở dạng popup thì đóng xong (gửi bếp hoặc huỷ) quay lại chi tiết bàn
    async dish(table, reopen) {
        try {
            const element = await addDishes(this.shop, table, reopen ? () => {} : () => this.reload());
            if (!reopen) return;
            element.addEventListener('modal-close', async () => {
                await this.reload();
                const fresh = this.find(table.id);
                if (fresh) this.openTable(fresh);
            });
        } catch (error) {
            this.run(() => { throw error; });
        }
    }

    async openTable(table) {
        if (isWide()) {
            this.selected = table.id;
            this.draw(this.data);
            return;
        }
        let order = null;
        if (table.orderStatus === 'OCCUPIED') {
            try {
                order = await Orders.current(table.id);
            } catch (error) {
                return this.run(() => { throw error; });
            }
        }
        const element = modal(this.detailHtml(table, order, false), { wide: true });
        const finish = reopen => {
            element.close();
            this.reload().then(() => {
                const fresh = reopen && this.find(table.id);
                if (fresh) this.openTable(fresh);
            });
        };
        this.bindDetail(element, () => ({ table, order }), {
            more: () => {
                element.close();
                this.dish(table, true);
            },
            done: kind => finish(kind === 'void'),
        });
    }
}

customElements.define('tables-page', TablesPage);
