import '../components/PageLayout.js';
import '../components/StatusPanel.js';
import '../forms/ShopForm.js';
import '../components/AppSettings.js';
import '../components/AppModal.js';
import '../components/ShopOverview.js';
import '../pages/ShopSettings.js';
import '../pages/TablesPage.js';
import '../pages/OrdersPage.js';
import '../pages/MenuPage.js';
import '../pages/StoragePage.js';
import '../pages/StaffPage.js';
import '../pages/PrintersPage.js';
import './Navigation.js';
import { Realtime } from '../services/Realtime.js';
import { LocalAgent } from '../services/LocalAgent.js';
import { printFailed } from '../pages/printFailed.js';
import { attendanceQrDialog } from '../pages/attendanceQr.js';
import { AuthServices } from '../services/AuthServices.js';
import { ShopServices } from '../services/ShopServices.js';
import { LOGIN_URL, ADMIN_URL } from '../config.js';

const SHOP_KEY = 'sr:shopId';
const ROLES = { ROLE_OWNER: 'Chủ cửa hàng', ROLE_ADMIN: 'Quản trị viên', ROLE_STAFF: 'Nhân viên' };

const navigation = document.querySelector('app-navigation');
const panel = document.querySelector('status-panel');
const createForm = document.querySelector('shop-form:not([mode])');
const editForm = document.querySelector('shop-form[mode="edit"]');
const createModal = document.querySelector('app-modal[data-modal="create"]');

let shops = [];
let selected = null;

const toLogin = () => location.replace(LOGIN_URL);
addEventListener('session-expired', () => {
    Realtime.stop();
    toLogin();
});
addEventListener('shop-changed', e => document.querySelector('shop-overview').update(e.detail.payment));
addEventListener('print-failed', e => printFailed(selected.id, e.detail));

function readShopId() {
    try { return Number(localStorage.getItem(SHOP_KEY)); } catch { return null; }
}

function saveShopId(id) {
    try { localStorage.setItem(SHOP_KEY, id); } catch { /* bỏ qua */ }
}

function statusOf(shop) {
    if (!shop) return 'none';
    if (shop.status === 'PENDING' && shop.statusReason) return 'rejected';
    return shop.status.toLowerCase();
}

function setStatus(status, reason) {
    navigation.setAttribute('shop-status', status);
    panel.setAttribute('status', status);
    panel.setAttribute('reason', reason ?? '');
    const data = document.querySelector('[data-when="active"]');
    data.hidden = status !== 'active';
    panel.hidden = status === 'active' && data.childElementCount > 0;
    document.querySelectorAll('page-layout').forEach(page => {
        page.setAttribute('status', status);
        page.setAttribute('shop-name', selected?.name ?? '');
    });
}

function selectShop(id) {
    selected = shops.find(shop => shop.id === id) ?? shops[0] ?? null;
    if (selected) saveShopId(selected.id);
    navigation.setShops(shops, selected?.id);
    editForm.fill(selected ?? {});
    notify('edit', '');
    setStatus(statusOf(selected), selected?.statusReason);
    if (statusOf(selected) === 'active') {
        const { id } = selected;
        LocalAgent.sync(id, () => selected?.id === id);
        Realtime.watch(id).then(() => {
            if (selected?.id === id) loadOverview();
        });
    } else {
        Realtime.stop();
    }
}

// trang -> quyền mà nhân viên cần có; 'shop-settings' chỉ dành cho chủ quán
const PAGE_PERMS = {
    overview: 'PERM_DASHBOARD_OVERVIEW', tables: 'PERM_TABLE_VIEW', orders: 'PERM_ORDER_VIEW', menu: 'PERM_CATEGORY_VIEW',
    storage: 'PERM_INGREDIENT_VIEW', staff: 'PERM_EMPLOYMENT_VIEW', printers: 'PERM_PRINTER_VIEW',
};

function staffPages(user) {
    const granted = new Set((user.roleResponses ?? []).flatMap(role => role.permissions ?? []).map(p => p.name));
    return ['settings', ...Object.keys(PAGE_PERMS).filter(id => granted.has(PAGE_PERMS[id]))];
}

async function loadStaffShop() {
    try {
        return [await ShopServices.getOfStaff()];
    } catch (error) {
        if (error.status !== 403) throw error;
        throw new Error('Vai trò của bạn chưa có quyền xem cửa hàng. Hãy nhờ chủ quán bật quyền "Cửa hàng: Xem".');
    }
}

function loadOverview() {
    if (!navigation.isAllowed('overview')) return;
    document.querySelector('shop-overview').load(selected.id);
}

const PAGES = { 'shop-settings': 'shop-settings', tables: 'tables-page', orders: 'orders-page', menu: 'menu-page', storage: 'storage-page', staff: 'staff-page', printers: 'printers-page' };

let page = null;
document.addEventListener('page-change', e => {
    if (selected && PAGES[e.detail]) document.querySelector(PAGES[e.detail]).load(selected);
    if (e.detail === 'overview' && page && page !== 'overview' && statusOf(selected) === 'active') loadOverview();
    page = e.detail;
});

function notify(name, text, isError = false) {
    const element = document.querySelector(`[data-message="${name}"]`);
    element.textContent = text;
    element.classList.toggle('text-app-danger', isError);
}

function openCreate() {
    createForm.fill();
    notify('create', '');
    createModal.open();
}

async function save(form, name, task) {
    notify(name, '');
    form.loading = true;
    try {
        await task();
    } catch (error) {
        notify(name, error.message, true);
    } finally {
        form.loading = false;
    }
}

document.addEventListener('shop-create', openCreate);
document.addEventListener('attendance-qr', () => attendanceQrDialog(selected));
document.addEventListener('shop-select', e => {
    selectShop(e.detail);
    navigation.open('overview');
});
document.addEventListener('panel-link', e => navigation.open(e.detail));
document.addEventListener('page-go', e => navigation.open(e.detail));
createForm.addEventListener('form-action', e => {
    if (e.detail === 'cancel') {
        createModal.close();
    }
});
createForm.addEventListener('form-submit', () => save(createForm, 'create', async () => {
    const shop = await ShopServices.create(createForm.data);
    shops = [...shops, shop];
    createForm.fill();
    selectShop(shop.id);
    createModal.close();
    navigation.open('overview');
}));
editForm.addEventListener('form-submit', () => save(editForm, 'edit', async () => {
    const updated = await ShopServices.update(selected.id, editForm.data);
    shops = shops.map(shop => shop.id === updated.id ? updated : shop);
    selectShop(updated.id);
    notify('edit', 'Đã lưu thay đổi');
}));

async function start() {
    if (!AuthServices.isLoggedIn()) return toLogin();
    try {
        const user = await AuthServices.me();
        if (user.type === 'ADMIN') return location.replace(ADMIN_URL);
        const role = user.roleResponses?.[0]?.name;
        navigation.setAttribute('user-name', user.name);
        navigation.setAttribute('user-role', ROLES[role] ?? role ?? '');
        if (user.type === 'STAFF') {
            navigation.restrict(staffPages(user));
            shops = await loadStaffShop();
        } else {
            shops = await ShopServices.getMine();
        }
        selectShop(readShopId());
    } catch (error) {
        if (error.status === 401) {
            AuthServices.clearSeason();
            return toLogin();
        }
        // thông báo lỗi nằm ở Tổng quan nên phải mở được trang này, kể cả khi không có quyền xem báo cáo
        if (navigation.granted) navigation.restrict(['overview', 'settings']);
        panel.setAttribute('status', 'error');
        panel.setAttribute('reason', error.message);
    }
}

start();