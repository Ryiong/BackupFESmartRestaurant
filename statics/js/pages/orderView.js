import '../components/MenuPicker.js';
import { Categories, Products, Orders } from '../services/ResourceServices.js';
import { badge, money, num, table, dateTime, esc, formModal } from './ui.js';

export const ORDER_STATUS = {
    PENDING: ['Chờ thanh toán', 'warning'],
    PAID: ['Đã thanh toán', 'success'],
    CANCELLED: ['Đã huỷ', 'danger'],
    MERGED: ['Đã gộp', 'muted'],
};
export const orderBadge = order => badge(...(ORDER_STATUS[order.orderStatus] ?? [order.orderStatus]));
export const activeItems = order => (order.itemResponses ?? []).filter(i => i.itemStatus !== 'INACTIVE');
export const orderTotal = order => Number(order.totalPrice ?? activeItems(order).reduce((sum, i) => sum + Number(i.totalPrice), 0));

export const hhmm = value => value ? new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
const goneText = i => `Đã xoá${i.deletedByUserName ? ` bởi ${esc(i.deletedByUserName)}` : ''}${i.deletedAt ? ` · ${hhmm(i.deletedAt)}` : ''}`;

export const itemTable = (order, action = () => '') => table(['Món', 'SL', 'Thành tiền', 'Gọi lúc', ''],
    (order.itemResponses ?? []).map(i => {
        const gone = i.itemStatus === 'INACTIVE';
        return [
            `<span class="text-sm! ${gone ? 'line-through opacity-60' : ''}">${esc(i.productName)}</span>${i.note ? `<br><span class="text-primary-on-tint!">${esc(i.note)}</span>` : ''}`,
            num(i.quantity), money(i.totalPrice),
            `${dateTime(i.createdAt)}${i.userName ? `<br><span class="text-primary-on-tint!">${esc(i.userName)}</span>` : ''}`,
            gone ? `${badge('Đã huỷ', 'danger')}<br><span class="text-app-on-danger!">${goneText(i)}</span>` : action(i),
        ];
    }), 'Chưa có món');

// danh sách món gọn cho khung chi tiết bên cạnh sơ đồ bàn
export const compactItems = (order, action = () => '') => `<ul class="flex flex-col divide-y divide-primary-tint rounded-2xl border border-primary-tint">${(order.itemResponses ?? []).map(i => {
    const gone = i.itemStatus === 'INACTIVE';
    return `<li class="flex items-start justify-between gap-3 px-3 py-2 text-sm">
        <div class="min-w-0"><p class="${gone ? 'line-through opacity-60' : ''}"><b>${num(i.quantity)} ×</b> ${esc(i.productName)}</p>
            ${i.note ? `<p class="text-primary-on-tint!">${esc(i.note)}</p>` : ''}
            <p class="text-xs! text-primary-on-tint!">${hhmm(i.createdAt)}${i.userName ? ` · ${esc(i.userName)}` : ''}</p>
            ${gone ? `<p class="text-xs! text-app-on-danger!">${goneText(i)}</p>` : ''}</div>
        <div class="flex shrink-0 flex-col items-end gap-1"><b>${money(i.totalPrice)}</b>${gone ? badge('Đã huỷ', 'danger') : action(i)}</div>
    </li>`;
}).join('') || '<li class="px-3 py-2 text-sm">Chưa có món</li>'}</ul>`;

export async function addDishes(shop, tableItem, done) {
    const categories = await Categories.list(shop.id, 'ACTIVE');
    const menu = await Promise.all(categories.map(async c => ({ ...c, products: await Products.list(c.id, 'ACTIVE') })));

    const element = formModal({
        title: `Gọi món · ${tableItem.name}`,
        body: '<menu-picker></menu-picker>',
        ok: 'Gửi bếp',
        wide: 'xl',
        async submit() {
            const { items } = picker;
            if (!items.length) throw new Error('Hãy chọn số lượng cho ít nhất một món');
            await Orders.add(shop.id, tableItem.id, items);
            done();
        },
    });
    const picker = element.querySelector('menu-picker');
    picker.menu = menu;
    return element;
}
