import './StatRing.js';
import { getReports } from '../services/ReportService.js';
import { esc, money, titleCase, INPUT_CLS } from '../utils/format.js';

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const num = v => Number(v || 0).toLocaleString('vi-VN');
// Cùng giao diện với <stat-ring>: nền support-50, gạch chân primary, tiêu đề đậm.
const card = (title, rows) => `<section class="bg-support-50 p-4 border-b-2 border-primary-500"><h3 class="mb-1 text-sm font-bold text-primary-600">${title}</h3>
    ${rows.length ? `<ul class="divide-y divide-primary-100">${rows.map(([k, v]) => `<li class="flex items-baseline justify-between gap-3 py-2 text-sm text-text"><span class="min-w-0 wrap-break-word">${esc(k)}</span><b class="shrink-0 text-lg tabular-nums">${esc(v)}</b></li>`).join('')}</ul>`
        : '<p class="text-xs font-medium text-support-900">Không có dữ liệu.</p>'}</section>`;
const ring = (label, value, icon, note, total = 0) =>
    `<stat-ring label="${label}" value="${Number(value) || 0}" total="${total}" icon="${icon}" note="${note}"></stat-ring>`;
const GRID = 'grid gap-5 md:grid-cols-2 xl:grid-cols-3';

class DailyReport extends HTMLElement {
    connectedCallback() {
        if (this.dataset.ready) return;
        this.dataset.ready = '1';
        this.innerHTML = `<div class="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 class="text-lg font-bold">Báo cáo trong ngày</h2>
            <input type="date" aria-label="Ngày báo cáo" class="${INPUT_CLS} w-auto!" value="${today()}" max="${today()}"></div>
            <div data-out class="grid gap-5"></div>`;
        this.querySelector('input').addEventListener('change', () => this.load());
    }

    async load() {
        const date = this.querySelector('input').value;
        if (!date) return;
        const seq = this.seq = (this.seq ?? 0) + 1;
        const out = this.querySelector('[data-out]');
        let r;
        try { r = await getReports(date); }
        catch (err) {
            if (seq === this.seq) out.innerHTML = `<p class="text-sm text-secondary-700">${esc(err.message)}</p>`;
            return;
        }
        if (seq !== this.seq) return;
        const o = r.DAILY_ORDER_STATISTICS ?? {}, a = r.DAILY_ATTENDANCE_STATISTICS ?? {};
        const list = (key, name, value) => (r[key] ?? []).slice(0, 8).map(x => [titleCase(x[name]), value(x)]);
        const total = s => Number(s.cashRevenue || 0) + Number(s.bankingRevenue || 0);
        const orders = ['pending', 'completed', 'cancelled'].reduce((sum, k) => sum + Number(o[k] || 0), 0);
        const ofOrders = `Trên ${num(orders)} đơn trong ngày`;
        const rings = [
            ring('Đơn đang chờ', o.pending, 'clock', ofOrders, orders),
            ring('Đơn đã thanh toán', o.completed, 'check', ofOrders, orders),
            ring('Đơn đã huỷ', o.cancelled, 'close', ofOrders, orders),
            ring('Đúng giờ đủ ca', a.validCount, 'fingerprint', 'Chấm công trong ngày'),
            ring('Đi muộn', a.lateCount, 'warning', 'Chấm công trong ngày'),
            ring('Về sớm', a.earlyLeaveCount, 'logout', 'Chấm công trong ngày'),
        ];
        const lists = [
            card('Món bán chạy', list('DAILY_SELLING_PRODUCTS_RANKING', 'productName', x => num(x.saleQuantity))),
            card('Món bị huỷ', list('ORDER_ITEM_CANCELLATION_REPORT', 'productName', x => num(x.cancelledQuantity))),
            card('Nguyên liệu tiêu hao', list('DAILY_INGREDIENT_CONSUMPTION', 'ingredientName', x => num(x.totalConsumption))),
            card('Sắp hết (hiện tại)', list('LOW_STOCK_INGREDIENTS', 'ingredientName', x => {
                const v = [Number(x.currentStock), Number(x.minStock)];
                return `${num(Math.min(...v))} / ${num(Math.max(...v))}`;
            })),
            card('Doanh thu các cửa hàng', [...(r.DAILY_SHOP_REVENUE_RANKING ?? [])].sort((x, y) => total(y) - total(x)).map(s => [titleCase(s.shopName), money(total(s))])),
        ];
        out.innerHTML = `<div class="${GRID}">${rings.join('')}</div><div class="${GRID}">${lists.join('')}</div>`;
    }
}

customElements.define('daily-report', DailyReport);
