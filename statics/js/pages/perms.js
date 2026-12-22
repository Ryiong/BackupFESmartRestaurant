import { esc } from './ui.js';

const ACTIONS = { VIEW: 'Xem', CREATE: 'Thêm', UPDATE: 'Sửa', DELETE: 'Xoá', ACTIVATE: 'Bật lại', APPROVE: 'Duyệt', REJECT: 'Từ chối', TERMINATE: 'Cho nghỉ', PAYMENT: 'Thanh toán', PRINT: 'In', MERGE: 'Gộp', MOVE: 'Chuyển', REGISTER: 'Đăng ký', EXPLAIN: 'Giải trình', STATUS: 'Duyệt' };
const OBJECTS = { ORDER_ITEM: 'món trong đơn', ORDER_TABLE: 'bàn của đơn', ORDER: 'đơn hàng', AREA: 'khu vực', TABLE: 'bàn', CATEGORY: 'danh mục', PRODUCT: 'món', RECIPE_INGREDIENT: 'công thức', INGREDIENT: 'nguyên liệu', INVENTORY: 'phiếu kho', EMPLOYMENT: 'nhân viên', SHIFT: 'ca làm', WORK_SCHEDULE_ATTENDANCE: 'công nhân viên', WORK_SCHEDULE_UPDATE: 'công', WORK_SCHEDULE: 'lịch làm', HOST_DEVICE: 'máy chủ in', PRINTER_SYSTEM: 'máy in của máy chủ', PRINTER: 'máy in' };
const SPECIAL = { PERM_CHECK_ATTENDANCE: 'Chấm công', PERM_SHOP_SET_LOCATION: 'Đặt vị trí cửa hàng' };
export function permissionLabel(name) {
    if (SPECIAL[name]) return SPECIAL[name];
    const key = name.replace(/^PERM_/, '');
    const object = Object.keys(OBJECTS).find(o => key.startsWith(`${o}_`));
    const action = ACTIONS[key.split('_').pop()];
    return object && action ? `${action} ${OBJECTS[object]}` : key;
}

export const switches = (items, selected = []) => `<fieldset class="flex max-h-[35dvh] flex-col gap-2 overflow-y-auto">${items.map(([id, text]) => `
    <label class="flex items-center justify-between gap-3 text-sm">${esc(text)}<input type="checkbox" data-pick="${id}" ${selected.includes(id) ? 'checked' : ''}></label>`).join('')}</fieldset>`;
export const picked = form => [...form.querySelectorAll('[data-pick]:checked:not(:disabled)')].map(input => Number(input.dataset.pick));
