import { esc } from './ui.js';

// tên quyền có dạng PERM_<CHỨC NĂNG>_<THAO TÁC>
const ACTIONS = {
    TEST_PRINT: 'In thử', VIEW: 'Xem', ACTION: 'Thêm, sửa', CREATE: 'Thêm', UPDATE: 'Sửa', DELETE: 'Xoá', ACTIVATE: 'Bật lại',
    APPROVE: 'Duyệt', REJECT: 'Từ chối', TERMINATE: 'Cho nghỉ', PAYMENT: 'Thanh toán', PRINT: 'In phiếu', MERGE: 'Gộp', MOVE: 'Chuyển',
    REGISTER: 'Đăng ký', EXPLAIN: 'Giải trình', STATUS: 'Duyệt', PREDICT: 'Dự đoán', OVERVIEW: 'Xem',
};
const GROUPS = [
    ['Bán hàng', { ORDER: 'Đơn hàng', ORDER_TABLE: 'Chuyển, gộp bàn', AREA: 'Khu vực', TABLE: 'Bàn' }],
    ['Thực đơn và kho', { CATEGORY: 'Danh mục', PRODUCT: 'Món', RECIPE_INGREDIENT: 'Công thức', INGREDIENT: 'Nguyên liệu', INVENTORY: 'Phiếu kho', TOTAL_CONSUMPTION: 'Tiêu thụ nguyên liệu' }],
    ['Nhân sự', { EMPLOYMENT: 'Nhân viên', SHIFT: 'Ca làm', WORK_SCHEDULE: 'Lịch làm', WORK_SCHEDULE_ATTENDANCE: 'Chấm công, lương' }],
    ['Cửa hàng và thiết bị', { DASHBOARD: 'Tổng quan', SHOP: 'Cửa hàng', HOST_DEVICE: 'Máy chủ in', PRINTER: 'Máy in' }],
];
// quyền không theo dạng trên
const SPECIAL = {
    PERM_CHECK_ATTENDANCE: ['WORK_SCHEDULE_ATTENDANCE', 'Tự chấm công'],
    PERM_SHOP_SET_LOCATION: ['SHOP', 'Đặt vị trí'],
};
const OBJECTS = GROUPS.flatMap(([, objects]) => Object.keys(objects)).sort((a, b) => b.length - a.length);

function parse(name) {
    if (SPECIAL[name]) return { object: SPECIAL[name][0], label: SPECIAL[name][1] };
    const key = name.replace(/^PERM_/, '');
    const object = OBJECTS.find(o => key.startsWith(`${o}_`));
    const action = object ? key.slice(object.length + 1) : '';
    return { object, action, label: ACTIONS[action] ?? (action || key) };
}

const check = (attrs, text, tone = '') => `<label class="flex items-center justify-between gap-3 text-sm ${tone}"><span>${text}</span><input type="checkbox" class="shrink-0" ${attrs}></label>`;

export function permissionPicker(permissions, selected = []) {
    const items = permissions.map(p => ({ ...p, key: p.name.replace(/^PERM_/, ''), ...parse(p.name) }));
    const rank = i => i.action === 'VIEW' ? 0 : 1; // Xem đứng đầu mỗi dòng
    const row = (title, list) => `
        <div data-row class="flex flex-col rounded-2xl border border-app-control bg-app-white p-3">
            <b class="border-b border-app-control pb-2 text-sm">${esc(title)}</b>
            ${list.sort((a, b) => rank(a) - rank(b)).map(i => check(
        `data-pick="${i.id}" data-key="${esc(i.key)}" ${i.action === 'VIEW' ? 'data-view' : ''} ${selected.includes(i.id) ? 'checked' : ''}`,
        esc(i.label), 'pt-3')).join('')}
        </div>`;
    const group = (title, rows) => rows.length ? `
        <section data-group class="flex flex-col gap-3 rounded-3xl bg-primary-tint p-4">
            <div class="flex items-center justify-between gap-3"><b class="text-base">${esc(title)}</b>${check('data-all="group"', 'Tất cả')}</div>
            <div class="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] items-start gap-3">${rows.join('')}</div>
        </section>` : '';
    const groups = GROUPS.map(([title, objects]) => group(title, Object.entries(objects)
        .map(([object, name]) => [name, items.filter(i => i.object === object)])
        .filter(([, list]) => list.length)
        .map(([name, list]) => row(name, list))));
    const others = items.filter(i => !i.object);
    if (others.length) groups.push(group('Khác', [row('Quyền khác', others)]));
    // đánh dấu "Tất cả" sau khi popup đã hiện
    setTimeout(() => document.querySelectorAll('[data-perms]').forEach(sync));
    return `<div data-perms class="flex flex-col gap-3">
        <div class="flex items-center justify-end gap-4"><span data-count class="text-sm"></span>${check('data-all="perms"', 'Chọn tất cả')}</div>
        <div class="flex max-h-[50dvh] flex-col gap-6 overflow-y-auto">${groups.join('')}</div>
    </div>`;
}

function sync(picker) {
    const boxes = scope => [...scope.querySelectorAll('[data-pick]')];
    const mark = (all, list) => {
        const on = list.filter(box => box.checked).length;
        all.checked = on === list.length;
        all.indeterminate = on > 0 && on < list.length;
        return on;
    };
    picker.querySelectorAll('[data-group]').forEach(g => mark(g.querySelector('[data-all]'), boxes(g)));
    const list = boxes(picker);
    picker.querySelector('[data-count]').textContent = `Đã chọn ${mark(picker.querySelector('[data-all="perms"]'), list)}/${list.length}`;
}

addEventListener('change', e => {
    const input = e.target;
    const picker = input.closest?.('[data-perms]');
    if (!picker) return;
    if (input.dataset.all) {
        (input.closest('[data-group]') ?? picker).querySelectorAll('[data-pick]').forEach(box => box.checked = input.checked);
    } else {
        // không chọn Xem thì bỏ các thao tác cùng dòng
        const row = input.closest('[data-row]');
        const view = row.querySelector('[data-view]');
        if (view && input === view && !view.checked) row.querySelectorAll('[data-pick]').forEach(box => box.checked = false);
        else if (view && input.checked) view.checked = true;
    }
    sync(picker);
});

export const switches = (items, selected = []) => `<fieldset class="flex max-h-[35dvh] flex-col gap-2 overflow-y-auto">${items.map(([id, text]) => `
    <label class="flex items-center justify-between gap-3 text-sm">${esc(text)}<input type="checkbox" data-pick="${id}" ${selected.includes(id) ? 'checked' : ''}></label>`).join('')}</fieldset>`;
export const picked = form => [...form.querySelectorAll('[data-pick]:checked:not(:disabled)')].map(input => Number(input.dataset.pick));
