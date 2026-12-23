import { Orders } from '../services/ResourceServices.js';
import { isoDate } from '../services/DashboardServices.js';
import { ShopPage, button, chips, table, modal, money, dateTime, confirmModal, esc } from './ui.js';
import { authorized } from '../services/HttpClient.js';
import { PRINT_RULES } from './PrintersPage.js';
import { ORDER_STATUS, orderBadge, orderTotal, activeItems, itemTable } from './orderView.js';
import { staleOrders } from '../services/StaleOrders.js';
import { staleNotice } from './staleNotice.js';

class OrdersPage extends ShopPage {
    date = isoDate(new Date());
    status = 'ALL';
    stale = [];

    afterRender() {
        super.afterRender();
        Object.assign(this.actions, {
            status: id => { this.status = id; this.draw(this.data); },
            view: id => this.view(this.data.find(o => o.id === id)),
            stale: day => { this.date = day; this.status = 'ALL'; this.reload(); },
        });
        addEventListener('shop-changed', () => {
            // trang đang ẩn thì thôi, mở lại trang là tải mới
            if (this.shop && this.checkVisibility() && !document.querySelector('dialog[open]')) this.reload();
        });
        this.addEventListener('change', e => {
            if (e.target.name === 'date' && e.target.value) {
                this.date = e.target.value;
                this.reload();
            }
        });
    }

    async fetch() {
        const [orders, stale] = await Promise.all([
            Orders.byDate(this.shop.id, this.date),
            staleOrders(this.shop.id).catch(() => []),
        ]);
        this.stale = stale;
        return orders;
    }

    draw(orders) {
        const rows = orders.filter(o => this.status === 'ALL' || o.orderStatus === this.status)
            .sort((a, b) => b.id - a.id);
        const statuses = [{ id: 'ALL', text: 'Tất cả' }, ...Object.entries(ORDER_STATUS).map(([id, [text]]) => ({ id, text }))];
        this.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-3">
            ${chips(statuses, this.status, 'status')}
            <label class="flex shrink-0 items-center gap-2 text-sm whitespace-nowrap">Ngày <input type="date" name="date" value="${this.date}" class="w-44!"></label>
        </div>` + staleNotice(this.stale, this.date) + table(['Mã đơn', 'Bàn', 'Số món', 'Tổng tiền', 'Trạng thái', ''],
            rows.map(o => [`#${o.id}`, esc(o.table?.name ?? ''), this.itemCount(o),
                money(orderTotal(o)), orderBadge(o), button('Xem', 'view', { id: o.id })]),
            'Không có đơn hàng trong ngày này');
    }

    itemCount(order) {
        const gone = (order.itemResponses ?? []).filter(i => i.itemStatus === 'INACTIVE').length;
        return `${activeItems(order).reduce((n, i) => n + i.quantity, 0)}${gone ? `<br><span class="text-app-on-danger!">${gone} món đã xoá</span>` : ''}`;
    }

    view(order) {
        const element = modal(`
            <h2 class="text-xl!">Đơn #${order.id} · ${esc(order.table?.name ?? '')}</h2>
            <p>${orderBadge(order)} ${order.paidAt ? `Thanh toán lúc ${dateTime(order.paidAt)}` : ''}</p>
            ${itemTable(order)}
            <p class="text-right">Tổng cộng: <b>${money(orderTotal(order))}</b></p>
            <div class="flex justify-end gap-2">${button('Đóng', 'close')}${button('In hoá đơn', 'print')}${order.orderStatus === 'PENDING' ? button('Thanh toán', 'pay', { tone: 'primary' }) : ''}</div>`, { wide: true });
        element.addEventListener('click', e => {
            if (e.target.closest('[data-act="print"]')) {
                const rule = order.orderStatus === 'PENDING' ? PRINT_RULES.PROVISIONAL_BILL : PRINT_RULES.RECEIPT;
                this.run(() => authorized('POST', `/order/${this.shop.id}/receipt/${order.id}`, { query: { printRuleId: rule.id } }));
                element.close();
            }
            if (!e.target.closest('[data-act="pay"]')) return;
            confirmModal('Thanh toán', `Xác nhận đã thu ${money(orderTotal(order))}?`, async () => {
                await Orders.pay(this.shop.id, order.id);
                element.close();
                this.reload();
            }, 'Đã thu tiền');
        });
    }
}

customElements.define('orders-page', OrdersPage);
