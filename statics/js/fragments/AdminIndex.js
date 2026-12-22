import '../components/PageLayout.js';
import '../components/AppModal.js';
import '../components/DataTable.js';
import '../forms/ReasonForm.js';
import '../components/AppSettings.js';
import './Navigation.js';
import { AdminServices } from '../services/AdminServices.js';
import { AuthServices } from '../services/AuthServices.js';
import { LOGIN_URL, SHOP_URL } from '../config.js';
import { escapeHTML } from '../utils/format.js';
import { fillIcons } from '../utils/icon.js';
import { donutChart } from '../utils/charts.js';

const $ = selector => document.querySelector(selector);

const SHOP_STATUS = {
    active: ['Đang hoạt động', 'bg-app-success text-app-on-success', 'var(--color-app-success-ov)'],
    pending: ['Chờ duyệt', 'bg-primary-control text-primary-accent', 'var(--color-app-warning-ov)'],
    rejected: ['Bị từ chối', 'bg-app-danger text-app-on-danger', 'var(--color-app-danger-ov)'],
    locked: ['Đã khoá', 'bg-app-cancel text-app-black', 'var(--color-primary-on-tint)'],
};
const USER_STATUS = {
    ACTIVE: ['Hoạt động', 'bg-app-success text-app-on-success'],
    PENDING: ['Chưa kích hoạt', 'bg-primary-control text-primary-accent'],
    LOCKED: ['Đã khoá', 'bg-app-danger text-app-on-danger'],
    DELETED: ['Đã xoá', 'bg-app-cancel text-app-black'],
};
let shops = [];

const statusOf = shop => shop.status === 'PENDING' && shop.statusReason ? 'rejected' : shop.status.toLowerCase();
const chip = ([text, color]) => `<span class="inline-block whitespace-nowrap rounded-lg px-2 py-1 text-xs font-bold ${color}">${escapeHTML(text)}</span>`;
const action = (name, id, text, color = 'border border-app-control') =>
    `<button type="button" data-do="${name}" data-id="${id}" class="whitespace-nowrap rounded-lg px-2.5 py-1 text-xs! font-bold cursor-pointer hover:opacity-80 ${color}">${text}</button>`;
const twoLines = (first, second) => `<p class="font-semibold">${escapeHTML(first)}</p><p class="text-xs! text-primary-on-tint!">${escapeHTML(second ?? '')}</p>`;
const hours = shop => `${shop.openTime?.slice(0, 5) ?? '—'} - ${shop.closeTime?.slice(0, 5) ?? '—'}`;
const matches = (query, ...values) => values.join(' ').toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'));

const shopTable = $('#shop-table');
shopTable.columns = [
    { label: 'Cửa hàng', cell: s => twoLines(s.name, s.address) },
    { label: 'Số điện thoại', cell: s => escapeHTML(s.phoneNumber ?? '—') },
    { label: 'Giờ hoạt động', cell: s => escapeHTML(hours(s)) },
    { label: 'Trạng thái', cell: s => chip(SHOP_STATUS[statusOf(s)]) },
    {
        label: 'Thao tác', cell: s => {
            const status = statusOf(s);
            const buttons = [action('view', s.id, 'Chi tiết')];
            if (status === 'pending' || status === 'rejected') {
                buttons.push(action('approve', s.id, 'Duyệt', 'bg-app-success text-app-on-success'));
            }
            if (status === 'pending') {
                buttons.push(action('reject', s.id, 'Từ chối', 'bg-app-danger text-app-on-danger'));
            }
            if (status === 'active') {
                buttons.push(action('lock', s.id, 'Khoá'));
            }
            if (status === 'locked') {
                buttons.push(action('unlock', s.id, 'Mở khoá'));
            }
            return `<div class="flex gap-1.5">${buttons.join('')}</div>`;
        }
    },
];

const columns = labels => labels.map(label => ({ label, cell: () => '' }));
$('#user-table').columns = columns(['Người dùng', 'Số điện thoại', 'Vai trò', 'Ngày tạo', 'Trạng thái', 'Thao tác']);
$('#log-table').columns = columns(['Thời gian', 'Người thực hiện', 'Hành động', 'Đối tượng', 'Chi tiết']);

function showShops(reset) {
    const query = $('#shop-search').value;
    const status = $('#shop-status').value;
    shopTable.setRows(shops.filter(s => (!status || statusOf(s) === status) && matches(query, s.name, s.address, s.phoneNumber)), reset);
}

function showOverview() {
    const counts = Object.fromEntries(Object.keys(SHOP_STATUS).map(k => [k, 0]));
    shops.forEach(s => counts[statusOf(s)]++);
    $('#total-shops').textContent = shops.length;
    $('#total-pending').textContent = counts.pending;

    const parts = Object.entries(SHOP_STATUS).map(([key, [name, , color]]) => ({ name, color, value: counts[key] }))
        .filter(p => p.value);
    $('#shop-donut').innerHTML = donutChart(parts, 'Tổng cửa hàng');
    $('#shop-legend').innerHTML = parts.map(p => `
        <li class="flex items-center gap-2 text-sm">
            <span class="size-2.5 shrink-0 rounded-full" style="background:${p.color}"></span>
            <span class="flex-1 text-sm!">${p.name}</span>
            <b>${p.value}</b><span>(${Math.round(p.value / shops.length * 100)}%)</span>
        </li>`).join('');
}

async function reload() {
    shops = await AdminServices.getShops();
    showShops();
    showOverview();
}

const reasonModal = $('#reason-modal'), reasonForm = $('reason-form');
const confirmModal = $('#confirm-modal'), detailModal = $('#detail-modal');
let pending = null;

function toast(text, isError = false) {
    const element = $('#toast');
    element.textContent = text;
    element.className = `fixed! bottom-4 right-4 z-50 w-auto! rounded-xl px-4 py-2 text-sm font-bold shadow-lg ${isError ? 'bg-app-danger text-app-on-danger' : 'bg-app-success text-app-on-success'}`;
    element.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => element.hidden = true, 2500);
}

async function run(task, message) {
    try {
        await task();
        toast(message);
        return true;
    } catch (error) {
        toast(error.message, true);
        return false;
    } finally {
        await reload().catch(fail);
    }
}

function askReason(title, task, message) {
    pending = { task, message };
    reasonForm.open(title);
    reasonModal.open();
}

function askConfirm(text, task, message) {
    pending = { task, message };
    $('#confirm-text').textContent = text;
    confirmModal.open();
}

function showDetail(shop) {
    const rows = [
        ['Địa chỉ', shop.address], ['Số điện thoại', shop.phoneNumber],
        ['Giờ hoạt động', hours(shop)], ['Trạng thái', SHOP_STATUS[statusOf(shop)][0]],
    ];
    if (shop.statusReason) rows.push(['Lý do', shop.statusReason]);
    $('#detail-title').textContent = shop.name;
    $('#detail-list').innerHTML = rows.map(([k, v]) => `<dt class="text-primary-on-tint">${k}</dt><dd class="font-semibold">${escapeHTML(v ?? '—')}</dd>`).join('');
    detailModal.open();
}

const HANDLERS = {
    view: async shop => {
        try {
            showDetail(await AdminServices.getShop(shop.id));
        } catch (error) {
            toast(error.message, true);
        }
    },
    approve: shop => askConfirm(`Duyệt cửa hàng "${shop.name}"?`, () => AdminServices.approveShop(shop.id), 'Đã duyệt cửa hàng'),
    reject: shop => askReason(`Từ chối "${shop.name}"`, reason => AdminServices.rejectShop(shop.id, reason), 'Đã từ chối cửa hàng'),
    lock: shop => askReason(`Khoá "${shop.name}"`, reason => AdminServices.lockShop(shop.id, reason), 'Đã khoá cửa hàng'),
    unlock: shop => askConfirm(`Mở khoá cửa hàng "${shop.name}"?`, () => AdminServices.unlockShop(shop.id), 'Đã mở khoá cửa hàng'),
};

document.addEventListener('click', e => {
    const button = e.target.closest('[data-do]');
    if (!button) {
        return;
    }
    HANDLERS[button.dataset.do](shops.find(x => x.id === Number(button.dataset.id)));
});
document.querySelectorAll('[data-close]').forEach(button =>
    button.addEventListener('click', () => button.closest('app-modal').close()));

reasonForm.addEventListener('form-action', e => {
    if (e.detail === 'cancel') {
        reasonModal.close();
    }
});
reasonForm.addEventListener('form-submit', async () => {
    const { task, message } = pending;
    reasonForm.loading = true;
    if (await run(() => task(reasonForm.values.reason.trim()), message)) {
        reasonModal.close();
    }
    reasonForm.loading = false;
});
$('#confirm-ok').addEventListener('click', async () => {
    const { task, message } = pending;
    confirmModal.close();
    await run(task, message);
});

[['#shop-search', 'input'], ['#shop-status', 'change']]
    .forEach(([selector, event]) => $(selector).addEventListener(event, () => showShops(true)));

fillIcons(document);

function fail(error) {
    if (error.status === 401) {
        AuthServices.clearSeason();
        return location.replace(LOGIN_URL);
    }
    document.body.classList.remove('invisible');
    toast(error.message, true);
}

async function start() {
    if (!AuthServices.isLoggedIn()) {
        return location.replace(LOGIN_URL);
    }
    const user = await AuthServices.me();
    if (user.type !== 'ADMIN') {
        return location.replace(SHOP_URL);
    }

    $('app-navigation').setAttribute('user-name', user.name);
    $('app-navigation').setAttribute('user-role', 'Quản trị viên');
    $('page-layout[data-page="overview"]').setAttribute('heading', `Xin chào, ${user.name}!`);
    document.body.classList.remove('invisible');
    await reload();
}

addEventListener('session-expired', () => location.replace(LOGIN_URL));

start().catch(fail);
