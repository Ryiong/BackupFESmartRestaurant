import { getReports } from '../services/ReportService.js';
import { esc, money, titleCase, INPUT_CLS } from '../utils/format.js';

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const num = v => Number(v || 0).toLocaleString('vi-VN');
const card = (title, rows) => `<section class="rounded-2xl bg-white p-5 shadow-sm"><h3 class="mb-2 font-bold">${title}</h3>
    ${rows.length ? `<ul class="divide-y divide-primary-50 text-sm">${rows.map(([k, v]) => `<li class="flex justify-between gap-3 py-2"><span>${esc(k)}</span><b class="tabular-nums">${esc(v)}</b></li>`).join('')}</ul>`
        : '<p class="text-sm text-secondary-700">Không có dữ liệu.</p>'}</section>`;

class DailyReport extends HTMLElement {
    connectedCallback() {
        if (this.dataset.ready) return;
        this.dataset.ready = '1';
        this.innerHTML = `<div class="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 class="text-lg font-bold">Báo cáo trong ngày</h2>
            <input type="date" aria-label="Ngày báo cáo" class="${INPUT_CLS} w-auto!" value="${today()}" max="${today()}"></div>
            <div data-out class="grid gap-4 md:grid-cols-2 xl:grid-cols-3"></div>`;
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
        out.innerHTML = [
            card('Đơn hàng', [['Đang chờ', num(o.pending)], ['Đã thanh toán', num(o.completed)], ['Đã huỷ', num(o.cancelled)]]),
            card('Chấm công', [['Đúng giờ đủ ca', num(a.validCount)], ['Đi muộn', num(a.lateCount)], ['Về sớm', num(a.earlyLeaveCount)]]),
            card('Món bán chạy', list('DAILY_SELLING_PRODUCTS_RANKING', 'productName', x => num(x.saleQuantity))),
            card('Món bị huỷ', list('ORDER_ITEM_CANCELLATION_REPORT', 'productName', x => num(x.cancelledQuantity))),
            card('Nguyên liệu tiêu hao', list('DAILY_INGREDIENT_CONSUMPTION', 'ingredientName', x => num(x.totalConsumption))),
            card('Sắp hết (hiện tại)', list('LOW_STOCK_INGREDIENTS', 'ingredientName', x => {
                const v = [Number(x.currentStock), Number(x.minStock)];
                return `${num(Math.min(...v))} / ${num(Math.max(...v))}`;
            })),
            card('Doanh thu các cửa hàng', [...(r.DAILY_SHOP_REVENUE_RANKING ?? [])].sort((x, y) => total(y) - total(x)).map(s => [titleCase(s.shopName), money(total(s))])),
        ].join('');
    }
}

customElements.define('daily-report', DailyReport);
