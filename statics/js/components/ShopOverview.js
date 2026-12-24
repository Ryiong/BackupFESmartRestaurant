import { getAppearance } from '../utils/appearance.js';
import { BaseComponent } from './BaseComponent.js';
import { DashboardServices, isoDate } from '../services/DashboardServices.js';
import { fillIcons, loadIcon } from '../utils/icon.js';
import { escapeHTML } from '../utils/format.js';
import { staleOrders } from '../services/StaleOrders.js';
import { staleNotice } from '../pages/staleNotice.js';

const TABLE_REFRESH = 600000;
const MAX_DAYS = 31;

const daysAgo = count => {
    const date = new Date();
    date.setDate(date.getDate() - count);
    return isoDate(date);
};

const money = value => `${value.toLocaleString('vi-VN')} đ`;
const number = value => value.toLocaleString('vi-VN', { maximumFractionDigits: 2 });

const icon = name => `<span data-icon="${name}" aria-hidden="true" class="block size-8 shrink-0 text-primary-on-tint"></span>`;

const card = (key, title, side) => `
    <section data-card="${key}" class="grid grid-cols-[minmax(0,1fr)_auto] content-start items-center gap-x-2 rounded-2xl border border-primary-tint bg-app-white px-4 py-3">
        <h3 class="col-span-2 text-sm uppercase text-primary-on-tint">${title}</h3>
        <p data-value class="col-start-1 whitespace-nowrap text-xl! font-bold! @6xl:text-2xl!">…</p>
        <div class="col-start-2 row-span-2 row-start-2">${side}</div>
        <p data-note class="col-start-1">&nbsp;</p>
    </section>`;

const row = (label, value) => `
    <li class="flex items-baseline justify-between gap-3 py-1.5">
        <span class="min-w-0 text-sm!">${escapeHTML(label)}</span>
        <b class="text-right text-sm">${escapeHTML(value)}</b>
    </li>`;

class ShopOverview extends BaseComponent {
    render() {
        this.classList.add('@container', 'flex', 'flex-col', 'gap-5');
        this.innerHTML = `
        <div data-part="stale" class="empty:hidden"></div>
        <div class="grid gap-4 @lg:grid-cols-2 @4xl:grid-cols-4">
            ${card('revenue', 'Doanh thu hôm nay', icon('money'))}
            ${card('tables', 'Bàn đang phục vụ', `<span class="relative grid size-13 shrink-0 place-items-center">
                <span data-ring data-icon="ring" aria-hidden="true" class="absolute inset-0"></span>
                <span data-percent class="relative text-xs! font-bold!"></span>
            </span>`)}
            ${card('products', 'Số món đang bán', icon('dish'))}
            ${card('orders', 'Đơn hàng hôm nay', icon('order'))}
        </div>
        <div class="grid items-start gap-5 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <section class="min-w-0">
                <h2 class="uppercase">Doanh thu</h2>
                <div class="flex flex-wrap items-center gap-3">
                    <label class="flex items-center gap-2 whitespace-nowrap">Từ <input type="date" data-range="from"></label>
                    <label class="flex items-center gap-2 whitespace-nowrap">Đến <input type="date" data-range="to"></label>
                </div>
                <p data-part="chart-note" class="mt-2" aria-live="polite"></p>
                <div data-part="chart" class="mt-4 flex h-56 items-end gap-1 overflow-x-auto @xl:gap-2"></div>
                <p class="mt-2">Giá trị tính theo đơn đã thanh toán</p>
            </section>
            <div class="flex min-w-0 flex-col gap-3">
                <section class="overflow-hidden rounded-2xl bg-app-white">
                    <div class="bg-primary-control px-4 py-3">
                        <h3 class="uppercase">Cảnh báo nguyên liệu</h3>
                        <p data-part="stock-count" class="text-2xl! font-bold!">…</p>
                    </div>
                    <ul data-part="stock" class="max-h-48 overflow-y-auto px-4 py-2"></ul>
                </section>
                <section class="rounded-2xl bg-app-white px-4 py-3">
                    <h3 class="uppercase">Báo cáo trong ngày</h3>
                    <ul data-part="report"></ul>
                </section>
            </div>
        </div>`;
        fillIcons(this);
        const { from, to } = this.range();
        from.value = daysAgo(Number(getAppearance().chartDays) - 1);
        to.value = daysAgo(0);
        from.max = to.max = daysAgo(0);
        this.addEventListener('change', e => {
            const changed = e.target.dataset.range;
            if (!changed) return;
            // giữ khoảng hợp lệ: ô vừa đổi được ưu tiên, ô còn lại tự chỉnh theo
            if (!e.target.value) e.target.value = changed === 'from' ? to.value : from.value;
            const shift = (value, count) => {
                const date = new Date(`${value}T00:00`);
                date.setDate(date.getDate() + count);
                return isoDate(date);
            };
            if (changed === 'from') {
                if (to.value < from.value) to.value = from.value;
                if (to.value > shift(from.value, MAX_DAYS - 1)) to.value = shift(from.value, MAX_DAYS - 1);
            } else {
                if (from.value > to.value) from.value = to.value;
                if (from.value < shift(to.value, 1 - MAX_DAYS)) from.value = shift(to.value, 1 - MAX_DAYS);
            }
            this.loadChart();
        });
        this.addEventListener('click', e => {
            const target = e.target.closest('[data-act="stale"]');
            if (!target) return;
            document.querySelector('orders-page').date = target.dataset.id;
            this.dispatchEvent(new CustomEvent('page-go', { detail: 'orders', bubbles: true }));
        });
    }

    part(name) {
        return this.querySelector(`[data-part="${name}"]`);
    }

    card(key, value, note) {
        const element = this.querySelector(`[data-card="${key}"]`);
        element.querySelector('[data-value]').textContent = value;
        element.querySelector('[data-note]').textContent = note;
    }

    range() {
        return {
            from: this.querySelector('[data-range="from"]'),
            to: this.querySelector('[data-range="to"]'),
        };
    }

    async loadChart() {
        const request = this.chartRequest = (this.chartRequest ?? 0) + 1;
        const { from, to } = this.range();
        const chart = this.part('chart');
        const note = this.part('chart-note');
        chart.innerHTML = '';
        note.textContent = 'Đang tải...';
        try {
            const days = await DashboardServices.revenueByDay(this.shopId, from.value, to.value);
            if (request !== this.chartRequest) return;
            this.showChart(days);
            const total = days.reduce((sum, d) => sum + d.value, 0);
            note.textContent = `${days.length} ngày · Tổng ${money(total)} (chọn tối đa ${MAX_DAYS} ngày)`;
        } catch (error) {
            console.error(error);
            if (request !== this.chartRequest) return;
            note.textContent = error.message;
        }
    }

    // có người gọi món, thanh toán... khi đang mở Tổng quan thì cập nhật tại chỗ
    async update(payment) {
        const shopId = this.shopId;
        if (!shopId || !this.checkVisibility()) return;
        const request = this.request;
        this.watchTables(shopId, request);
        this.watchStale(shopId, request);
        if (payment) this.loadChart();
        try {
            const data = await DashboardServices.today(shopId);
            if (request === this.request) this.showToday(data);
        } catch (error) {
            console.error(error);
        }
    }

    async load(shopId) {
        this.shopId = shopId;
        const request = this.request = (this.request ?? 0) + 1;
        this.reset();
        const run = async (task, show, fail) => {
            try {
                const data = await task;
                if (request === this.request) show(data);
            } catch (error) {
                console.error(error);
                if (request === this.request) fail(error.message);
            }
        };
        const failCard = key => message => this.card(key, '—', message);

        this.watchTables(shopId, request);
        this.watchStale(shopId, request);

        await Promise.all([
            run(DashboardServices.today(shopId), data => this.showToday(data), message => {
                failCard('revenue')(message);
                failCard('orders')(message);
                this.part('report').innerHTML = row('Không tải được báo cáo', '—');
            }),
            run(DashboardServices.products(shopId), ({ count, categories }) =>
                this.card('products', count, `${categories} danh mục thực đơn`), failCard('products')),
            this.loadChart(),
            run(DashboardServices.lowStock(shopId), items => this.showStock(items), message => {
                this.part('stock-count').textContent = '—';
                this.part('stock').innerHTML = row(message, '');
            }),
        ]);
    }

    reset() {
        ['revenue', 'tables', 'products', 'orders'].forEach(key => this.card(key, '…', ''));
        this.ring(0);
        this.part('stock-count').textContent = '…';
        ['chart', 'stock', 'report', 'stale'].forEach(name => this.part(name).innerHTML = '');
    }

    async watchStale(shopId, request) {
        try {
            const stale = await staleOrders(shopId);
            if (request === this.request) this.part('stale').innerHTML = staleNotice(stale);
        } catch (error) {
            console.error(error);
        }
    }

    async watchTables(shopId, request) {
        clearTimeout(this.tableTimer);
        try {
            const { busy, total } = await DashboardServices.tables(shopId);
            if (request !== this.request) {
                return;
            }
            this.card('tables', busy, `${total - busy} bàn còn trống`);
            this.ring(total ? busy / total : 0);
        } catch (error) {
            console.error(error);
            if (request !== this.request) {
                return;
            }
            const value = this.querySelector('[data-card="tables"] [data-value]').textContent;
            this.card('tables', value === '…' ? '—' : value, 'Mất kết nối, đang thử lại');
        }
        this.scheduleTables(shopId, request);
    }

    scheduleTables(shopId, request) {
        this.tableTimer = setTimeout(() => {
            if (request !== this.request || !this.isConnected) {
                return;
            }
            
            if (document.hidden || !this.checkVisibility()) {
                this.scheduleTables(shopId, request);
            }
            else {
                this.watchTables(shopId, request);
            }
        }, TABLE_REFRESH);
    }

    async ring(ratio) {
        this.ratio = ratio;
        this.querySelector('[data-percent]').textContent = `${Math.round(ratio * 100)}%`;
        await loadIcon('ring');
        requestAnimationFrame(() => this.querySelector('[data-progress]')
            ?.setAttribute('stroke-dashoffset', 100 - this.ratio * 100));
    }

    showToday(data) {
        const orders = data.DAILY_ORDER_STATISTICS;
        this.card('revenue', money(DashboardServices.revenueOf(data.DAILY_SALES_REVENUE)), `${orders.completed} đơn đã thanh toán`);
        this.card('orders', orders.pending + orders.completed + orders.cancelled, `${orders.pending} đơn đang chờ thanh toán`);

        const attendance = data.DAILY_ATTENDANCE_STATISTICS;
        const best = data.DAILY_SELLING_PRODUCTS_RANKING[0];
        this.part('report').innerHTML = [
            row('Đơn đã huỷ', orders.cancelled),
            row('Ca làm đúng giờ', attendance.validCount),
            row('Lượt đi muộn', attendance.lateCount),
            row('Món bán chạy', best ? `${best.productName} (${best.saleQuantity})` : 'Chưa có'),
        ].join('');
    }

    showChart(days) {
        const max = Math.max(...days.map(d => d.value), 1);
        const today = daysAgo(0);
        const top = Math.max(...days.filter(d => isoDate(d.date) !== today).map(d => d.value));
        this.part('chart').innerHTML = days.map(({ date, value }) => {
            const color = isoDate(date) === today ? 'sr-bar-today bg-primary-accent'
                : value > 0 && value === top ? 'bg-primary-surface2' : 'bg-primary-surface2/50';
            const label = `${date.toLocaleDateString('vi-VN')}: ${money(value)}`;
            return `<div class="flex h-full min-w-4 flex-1 flex-col justify-end gap-1 text-center" title="${label}">
                <div role="img" aria-label="${label}" class="${color} rounded-t-lg" style="height:${value ? Math.max(3, value / max * 90) : 1}%"></div>
                <span class="text-[0.65rem]! @xl:text-xs!">${String(date.getDate()).padStart(2, '0')}</span>
            </div>`;
        }).join('');
    }

    showStock(items) {
        this.part('stock-count').textContent = items.length;
        this.part('stock').innerHTML = items.length
            ? items.map(i => row(i.name, `${number(i.current)} / ${number(i.min)} ${i.unit}`.trim())).join('')
            : row('Nguyên liệu đang đủ', '');
    }
}

customElements.define('shop-overview', ShopOverview);
