import '../utils/appearance.js';
import '../components/MenuPicker.js';
import { QrMenuServices } from '../services/QrMenuServices.js';
import { modal, button, money, esc } from '../pages/ui.js';
import { fillIcons } from '../utils/icon.js';

// quá thời gian này coi như lượt khách khác, không hiện món đã gọi cũ
const HISTORY_TTL = 4 * 3600000;

const params = new URLSearchParams(location.search);
const shopId = Number(params.get('shop'));
const tableId = Number(params.get('table'));
const HISTORY = `sr:qr:${shopId}:${tableId}`;

const $ = selector => document.querySelector(selector);
const picker = $('menu-picker');
const send = $('#send');
const message = $('#message');
let menu = [];
let history = readHistory();

function readHistory() {
    try {
        const saved = JSON.parse(localStorage.getItem(HISTORY));
        return saved && Date.now() - saved.at < HISTORY_TTL ? saved : null;
    } catch {
        return null;
    }
}

function notify(text, tone = '') {
    message.textContent = text;
    message.classList.toggle('text-app-danger!', tone === 'error');
    message.classList.toggle('text-app-on-success!', tone === 'success');
}

function showHistory() {
    $('#table-name').textContent = history?.table ?? '';
    $('#history-button').hidden = !history;
}

function remember(order) {
    // đơn mới (bàn đã thanh toán đơn trước) thì bỏ danh sách cũ
    const items = history?.orderId === order.id ? history.items : [];
    history = {
        orderId: order.id,
        table: order.table?.name,
        at: Date.now(),
        items: [...items, ...order.itemResponses.map(i => ({ name: i.productName, quantity: i.quantity, note: i.note, total: Number(i.totalPrice) }))],
    };
    try {
        localStorage.setItem(HISTORY, JSON.stringify(history));
    } catch { }
    showHistory();
}

const lines = items => `<ul class="flex max-h-[50dvh] flex-col divide-y divide-primary-tint overflow-y-auto">${items.map(i => `
    <li class="flex items-start justify-between gap-3 py-2">
        <div class="min-w-0"><p><b>${i.quantity} ×</b> ${esc(i.name)}</p>${i.note ? `<p class="text-primary-on-tint!">${esc(i.note)}</p>` : ''}</div>
        <b class="shrink-0 text-sm">${money(i.total)}</b>
    </li>`).join('')}</ul>
    <p class="text-right">Tạm tính: <b>${money(items.reduce((sum, i) => sum + i.total, 0))}</b></p>`;

function confirmOrder() {
    const chosen = picker.items;
    const products = new Map(picker.products.map(p => [p.id, p]));
    const element = modal(`
        <h2 class="text-xl!">Xác nhận gọi món</h2>
        ${lines(chosen.map(i => ({ ...i, name: products.get(i.productId).name, total: i.quantity * Number(products.get(i.productId).price) })))}
        <div class="flex justify-end gap-2">${button('Xem lại', 'close')}${button('Gửi bếp', 'ok', { tone: 'primary' })}</div>`);
    element.querySelector('[data-act="ok"]').addEventListener('click', () => {
        element.close();
        submit(chosen);
    }, { once: true });
}

async function submit(items) {
    send.disabled = true;
    picker.inert = true;
    notify('Đang gửi đơn...');
    try {
        remember(await QrMenuServices.order(tableId, items));
        picker.menu = menu;
        notify('Đã gửi món tới bếp. Bạn có thể gọi thêm bất cứ lúc nào.', 'success');
    } catch (error) {
        // mất mạng thì không biết đơn đã tới máy chủ chưa
        notify(error.status === 0 ? 'Mất kết nối khi gửi đơn. Hãy hỏi nhân viên trước khi gửi lại để tránh trùng món.'
            : `Chưa gửi được đơn: ${error.message}. Hãy gọi nhân viên hỗ trợ.`, 'error');
        send.disabled = false;
    }
    picker.inert = false;
}

async function load() {
    notify('Đang tải thực đơn...');
    try {
        menu = await QrMenuServices.menu(shopId);
        picker.hidden = send.hidden = false;
        // để danh sách món chiếm hết chiều cao còn lại của màn hình điện thoại
        picker.querySelector('[data-part="list"]').classList.replace('h-[48dvh]', 'flex-1');
        picker.querySelector('[data-part="list"]').classList.add('min-h-0');
        picker.menu = menu;
        notify('');
    } catch (error) {
        notify(error.message, 'error');
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'ml-2 cursor-pointer underline';
        retry.textContent = 'Thử lại';
        retry.addEventListener('click', load);
        message.append(retry);
    }
}

picker.addEventListener('menu-change', () => {
    send.disabled = !picker.items.length;
    notify('');
});
send.addEventListener('click', confirmOrder);
$('#history-button').addEventListener('click', () => modal(`
    <h2 class="text-xl!">Món đã gọi từ máy này</h2>
    ${lines(history.items)}
    <div class="flex justify-end">${button('Đóng', 'close')}</div>`));

fillIcons(document);
showHistory();
if (shopId > 0 && tableId > 0) load();
else notify('Hãy quét mã QR đặt trên bàn để gọi món.', 'error');
