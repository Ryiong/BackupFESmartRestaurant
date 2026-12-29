import { attendanceQrDialog } from './attendanceQr.js';
import { authorized } from '../services/HttpClient.js';
import { all } from '../services/ResourceServices.js';
import { isoDate } from '../services/DashboardServices.js';
import { ShopPage, badge, button, chips, section, table, money, notice, confirmModal, formModal, esc } from './ui.js';
import { switches, picked } from './perms.js';

const TABS = [['staff', 'Nhân viên'], ['shifts', 'Ca làm'], ['schedule', 'Lịch làm'], ['review', 'Duyệt công'], ['salary', 'Tính lương']]
    .map(([id, text]) => ({ id, text }));
const REVIEW = { PENDING: ['Chờ duyệt', 'warning'], APPROVED: ['Đã duyệt', 'success'], REJECTED: ['Từ chối', 'danger'] };

const hm = time => String(time ?? '').slice(0, 5);
const shiftText = s => `${s.name} (${hm(s.startTime)}–${hm(s.endTime)})`;
const listOf = data => Array.isArray(data) ? data : data?.content ?? [];

export function toCsv(rows) {
    // chặn công thức khi mở bằng Excel
    const cell = value => `"${String(value ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
    return '﻿' + rows.map(row => row.map(cell).join(',')).join('\r\n');
}

class StaffPage extends ShopPage {
    tab = 'staff';
    date = isoDate(new Date());
    from = `${isoDate(new Date()).slice(0, 8)}01`;
    to = isoDate(new Date());
    pendingOnly = true;

    afterRender() {
        super.afterRender();
        const find = id => this.data.items.find(i => i.id === id);
        const call = (method, path, options) => this.run(() => authorized(method, path, options));
        Object.assign(this.actions, {
            tab: id => { this.tab = id; this.reload(); },
            addStaff: () => this.editStaff({}),
            editStaff: id => this.editStaff(find(id)),
            attendanceQr: () => attendanceQrDialog(this.shop),
            endStaff: id => confirmModal('Cho nghỉ việc', `${find(id).user.name} sẽ ngừng làm việc tại cửa hàng. Email này sẽ không dùng lại được để thêm nhân viên mới.`, async () => {
                await authorized('DELETE', `/employment/${id}`);
                this.reload();
            }, 'Cho nghỉ'),
            goRoles: () => {
                document.querySelector('shop-settings').tab = 'roles';
                this.dispatchEvent(new CustomEvent('page-go', { detail: 'shop-settings', bubbles: true }));
            },
            addShift: () => this.editShift({}),
            editShift: id => this.editShift(find(id)),
            removeShift: id => call('DELETE', `/shift/${id}`),
            activateShift: id => call('PATCH', `/shift/${id}/activate`),
            assign: () => this.assign(),
            changeShift: id => this.changeShift(find(id)),
            cancelSchedule: id => call('DELETE', `/work-schedule/${id}`),
            approve: id => this.run(() => this.review(find(id), { status: 'APPROVED' })),
            reject: id => formModal({
                title: 'Từ chối công', ok: 'Từ chối',
                fields: [{ name: 'rejectReason', label: 'Lý do', type: 'textarea', required: true }],
                submit: async values => {
                    await this.review(find(id), { status: 'REJECTED', ...values });
                    this.reload();
                },
            }),
            approveAll: () => this.approveAll(),
            filter: id => { this.pendingOnly = id === 'pending'; this.draw(this.data); },
            thisMonth: () => this.setRange(0),
            lastMonth: () => this.setRange(-1),
            csv: () => this.exportCsv(),
        });
        this.addEventListener('change', e => {
            const { name, value } = e.target;
            if (['date', 'from', 'to'].includes(name) && value) {
                this[name] = value;
                this.reload();
            }
        });
    }

    employments(status = 'ACTIVE') {
        return all(`/employment/shop/${this.shop.id}`, { status });
    }

    roles() {
        // máy chủ chỉ cho chủ quán xem vai trò, nhân viên nhận null
        return all(`/role/roles/${this.shop.id}`, { status: 'ACTIVE' }).catch(error => {
            if (error.status === 403) return null;
            throw error;
        });
    }

    shifts() {
        return all(`/shift/shop/${this.shop.id}`);
    }

    attendance(employmentId, startDate, endDate) {
        return authorized('GET', `/work-schedule/${this.shop.id}/attendance/${employmentId}`, { query: { startDate, endDate } }).then(listOf);
    }

    async fetch() {
        const tab = this.tab;
        const shopId = this.shop.id;
        if (tab === 'staff') {
            const [active, ended, roles] = await Promise.all([this.employments(), this.employments('TERMINATED'), this.roles()]);
            return { tab, items: [...active, ...ended], roles };
        }
        if (tab === 'shifts') {
            return { tab, items: await this.shifts() };
        }
        if (tab === 'schedule') {
            const [items, employments, shifts] = await Promise.all([
                authorized('GET', `/work-schedule/${shopId}`, { query: { date: this.date, size: 100 } }).then(listOf),
                this.employments(), this.shifts(),
            ]);
            return { tab, items: items.filter(w => w.status !== 'CANCELLED'), employments, shifts: shifts.filter(s => s.status === 'ACTIVE') };
        }
        const employments = await this.employments();
        if (tab === 'review') {
            const lists = await Promise.all(employments.map(e => this.attendance(e.id, this.from, this.to)));
            const items = lists.flatMap((list, i) => list.map(w => ({ ...w, employment: w.employment ?? employments[i] })));
            return { tab, items: items.sort((a, b) => String(b.date).localeCompare(String(a.date))) };
        }
        const items = await Promise.all(employments.map(async e => {
            const schedules = await this.attendance(e.id, this.from, this.to);
            return {
                ...e,
                shifts: schedules.filter(w => w.attendanceStatus === 'APPROVED').length,
                waiting: schedules.filter(w => w.attendanceStatus === 'PENDING' && this.checked(w)).length,
                pay: await authorized('POST', `/work-schedule/${shopId}/attendance/${e.id}/salaray`, { query: { startDate: this.from, endDate: this.to } }),
            };
        }));
        return { tab, items };
    }

    tabBar() {
        return `<div>${chips(TABS, this.tab, 'tab')}</div>`;
    }

    draw(data) {
        this.innerHTML = `${this.tabBar()}${this[`${data.tab}View`](data)}`;
    }

    checked(w) {
        const types = (w.attendances ?? []).map(a => a.type);
        return types.includes('CHECK_IN') && types.includes('CHECK_OUT');
    }

    setRange(offset) {
        const now = new Date();
        const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
        const last = offset === 0 ? now : new Date(now.getFullYear(), now.getMonth(), 0);
        this.from = isoDate(first);
        this.to = isoDate(last);
        this.reload();
    }

    range() {
        return `${button('Tháng trước', 'lastMonth')}${button('Tháng này', 'thisMonth')}
            <label class="flex items-center gap-2 text-sm whitespace-nowrap">Từ <input type="date" name="from" value="${this.from}" class="w-44!"></label>
            <label class="flex items-center gap-2 text-sm whitespace-nowrap">Đến <input type="date" name="to" value="${this.to}" class="w-44!"></label>`;
    }

    actionsCell(...buttons) {
        return `<div class="flex flex-wrap justify-end gap-2">${buttons.join('')}</div>`;
    }

    staffView({ items, roles }) {
        return section('Nhân viên', 'Tạo tài khoản và gán vai trò cho nhân viên.', roles ? button('+ Thêm nhân viên', 'addStaff', { tone: 'primary' }) : '')
            + (!roles || roles.length ? '' : notice('Cửa hàng chưa có vai trò. Hãy tạo vai trò trong Cài đặt cửa hàng trước khi thêm nhân viên.', button('Tạo vai trò', 'goRoles', { tone: 'primary' })))
            + table(['Nhân viên', 'Liên hệ', 'Vai trò', 'Lương tháng', 'Trạng thái', ''], items.map(e => [
                esc(e.user?.name), `${esc(e.user?.email)}<br>${esc(e.user?.phoneNumber)}`,
                esc((e.user?.roleResponses ?? []).map(r => r.name).join(', ')), money(e.salary),
                e.status === 'ACTIVE' ? badge('Đang làm', 'success') : badge('Đã nghỉ'),
                e.status === 'ACTIVE' ? this.actionsCell(roles ? button('Sửa', 'editStaff', { id: e.id }) : '', button('Cho nghỉ', 'endStaff', { id: e.id, tone: 'danger' })) : '',
            ]), 'Chưa có nhân viên');
    }

    shiftsView({ items }) {
        return section('Ca làm', 'Khung giờ dùng để phân lịch.', button('+ Thêm ca', 'addShift', { tone: 'primary' }))
            + table(['Ca', 'Giờ', 'Trạng thái', ''], items.map(s => [
                esc(s.name), `${hm(s.startTime)} – ${hm(s.endTime)}`,
                s.status === 'ACTIVE' ? badge('Đang dùng', 'success') : badge('Đã tắt'),
                this.actionsCell(button('Sửa', 'editShift', { id: s.id }), s.status === 'ACTIVE'
                    ? button('Tắt', 'removeShift', { id: s.id, tone: 'danger' }) : button('Bật lại', 'activateShift', { id: s.id })),
            ]), 'Chưa có ca làm');
    }

    scheduleView({ items, employments, shifts }) {
        const missing = !shifts.length ? ['Chưa có ca làm đang dùng. Hãy tạo ca làm trước khi phân lịch.', button('Tạo ca làm', 'tab', { id: 'shifts', tone: 'primary' })]
            : !employments.length ? ['Chưa có nhân viên đang làm. Hãy thêm nhân viên trước khi phân lịch.', button('Thêm nhân viên', 'tab', { id: 'staff', tone: 'primary' })] : null;
        return section('Lịch làm', 'Phân ca cho nhân viên theo ngày.',
            `<input type="date" name="date" value="${this.date}" aria-label="Ngày" class="w-44!">${button('QR chấm công', 'attendanceQr')}${button('+ Phân ca', 'assign', { tone: 'primary' })}`)
            + (missing ? notice(...missing) : '')
            + table(['Nhân viên', 'Ca', 'Giờ', ''], items.map(w => [
                esc(w.employment?.user?.name), esc(w.shift?.name), `${hm(w.shift?.startTime)} – ${hm(w.shift?.endTime)}`,
                this.actionsCell(button('Đổi ca', 'changeShift', { id: w.id }), button('Huỷ', 'cancelSchedule', { id: w.id, tone: 'danger' })),
            ]), 'Chưa phân ca cho ngày này');
    }

    reviewView({ items }) {
        const time = (w, type) => {
            const at = w.attendances?.find(a => a.type === type)?.createdAt;
            return at ? new Date(at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—';
        };
        const waiting = items.filter(w => w.attendanceStatus === 'PENDING');
        const ready = waiting.filter(w => this.checked(w));
        const shown = this.pendingOnly ? waiting : items;
        const filters = chips([{ id: 'pending', text: `Chờ duyệt (${waiting.length})` }, { id: 'all', text: 'Tất cả' }], this.pendingOnly ? 'pending' : 'all', 'filter');
        return section('Duyệt công', 'Chỉ công đã duyệt mới được tính lương.',
            this.range() + (ready.length ? button(`Duyệt ${ready.length} công đủ giờ`, 'approveAll', { tone: 'primary' }) : ''))
            + `<div>${filters}</div>`
            + table(['Ngày', 'Nhân viên', 'Ca', 'Vào', 'Ra', 'Trạng thái', ''], shown.map(w => [
                new Date(`${w.date}T00:00`).toLocaleDateString('vi-VN'), esc(w.employment?.user?.name), esc(w.shift?.name),
                time(w, 'CHECK_IN'), time(w, 'CHECK_OUT'), badge(...(REVIEW[w.attendanceStatus] ?? ['Chưa chấm'])),
                this.actionsCell(

                    w.attendanceStatus === 'PENDING' ? button('Duyệt', 'approve', { id: w.id, tone: 'primary' }) : '',
                    w.attendanceStatus === 'PENDING' ? button('Từ chối', 'reject', { id: w.id, tone: 'danger' }) : ''),
            ]), this.pendingOnly ? 'Không có công nào đang chờ duyệt' : 'Không có ca nào trong khoảng này');
    }

    salaryView({ items }) {
        const waiting = items.reduce((sum, e) => sum + e.waiting, 0);
        return section('Tính lương', 'Lương tháng × số ca đã duyệt ÷ 30 (máy chủ tính).', this.range() + button('Xuất CSV', 'csv'))
            + (waiting ? notice(`Còn ${waiting} công đã chấm đủ giờ nhưng chưa duyệt, chưa được tính vào lương.`, button('Đi tới Duyệt công', 'tab', { id: 'review', tone: 'primary' })) : '')
            + table(['Nhân viên', 'Lương tháng', 'Ca đã duyệt', 'Thực nhận'], items.map(e => [
                esc(e.user?.name), money(e.salary), e.shifts, `<b>${money(e.pay)}</b>`,
            ]), 'Chưa có nhân viên');
    }

    approveAll() {
        const ready = this.data.items.filter(w => w.attendanceStatus === 'PENDING' && this.checked(w));
        confirmModal('Duyệt tất cả', `Duyệt ${ready.length} công đã có đủ giờ vào và giờ ra.`, async () => {
            const byStaff = new Map();
            ready.forEach(w => byStaff.set(w.employment.id, [...(byStaff.get(w.employment.id) ?? []), w]));
            await Promise.all([...byStaff].map(([id, list]) => authorized('POST', `/work-schedule/${this.shop.id}/update-attendance-status/${id}`,
                { body: list.map(w => ({ id: w.id, status: 'APPROVED' })) })));
            this.reload();
        }, 'Duyệt');
    }

    exportCsv() {
        const rows = [['Nhân viên', 'Email', 'Lương tháng', 'Ca đã duyệt', 'Thực nhận'],
            ...this.data.items.map(e => [e.user?.name, e.user?.email, e.salary, e.shifts, e.pay])];
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
        link.download = `bang-luong_${this.from}_${this.to}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
    }

    review(schedule, action) {
        return authorized('POST', `/work-schedule/${this.shop.id}/update-attendance-status/${schedule.employment.id}`,
            { body: [{ id: schedule.id, ...action }] });
    }

    editStaff(employment) {
        const creating = !employment.id;
        const mine = (employment.user?.roleResponses ?? []).map(r => r.name);
        const roles = this.data.roles;
        this.form({
            title: creating ? 'Thêm nhân viên' : `Sửa · ${employment.user.name}`,
            fields: [
                ...(creating ? [
                    { name: 'name', label: 'Họ tên', required: true },
                    { name: 'email', label: 'Email', type: 'email', required: true },
                    { name: 'phoneNumber', label: 'Số điện thoại', type: 'tel', required: true },
                    { name: 'password', label: 'Mật khẩu (ít nhất 8 ký tự)', type: 'password', required: true },
                ] : []),
                { name: 'salary', label: 'Lương tháng (đ)', type: 'number', min: 1, value: employment.salary, required: true },

                ...(creating ? [{ name: 'workFrom', label: 'Ngày vào làm', type: 'date', value: isoDate(new Date()), required: true }] : []),
                { name: 'roleId', label: 'Vai trò', type: 'select', value: roles.find(r => mine.includes(r.name))?.id, options: roles.map(r => [r.id, r.name]) },
            ],
            submit: ({ salary, workFrom, roleId, ...account }) => {
                if (!roleId) throw new Error('Hãy tạo vai trò trong Cài đặt cửa hàng trước');
                const body = { salary: Number(salary), workFrom, roleId: Number(roleId) };
                return creating
                    ? authorized('POST', `/employment/${this.shop.id}`, { body: { ...body, registerRequest: account } })
                    : authorized('PUT', `/employment/${employment.id}`, { body });
            },
        });
    }

    editShift(shift) {
        this.form({
            title: shift.id ? 'Sửa ca' : 'Thêm ca',
            fields: [
                { name: 'name', label: 'Tên ca', value: shift.name, required: true },
                { name: 'startTime', label: 'Bắt đầu', type: 'time', value: hm(shift.startTime), required: true },
                { name: 'endTime', label: 'Kết thúc', type: 'time', value: hm(shift.endTime), required: true },
            ],
            submit: body => authorized(shift.id ? 'PUT' : 'POST', `/shift/${shift.id ?? this.shop.id}`, { body }),
        });
    }

    assign() {
        const { employments, shifts, items } = this.data;
        const element = this.form({
            title: `Phân ca ngày ${new Date(`${this.date}T00:00`).toLocaleDateString('vi-VN')}`,
            fields: [{ name: 'shiftId', label: 'Ca', type: 'select', options: shifts.map(s => [s.id, shiftText(s)]) }],
            body: `<p>Nhân viên</p>${switches(employments.map(e => [e.id, e.user?.name]))}`,
            submit: ({ shiftId }, form) => {
                const ids = picked(form);
                if (!shiftId) throw new Error('Hãy tạo ca làm trước ở tab Ca làm');
                if (!ids.length) throw new Error('Hãy chọn ít nhất một nhân viên');
                return authorized('POST', `/work-schedule/${this.shop.id}`, {
                    query: { date: this.date },
                    body: ids.map(employmentId => ({ shiftId: Number(shiftId), employmentId })),
                });
            },
        });
        const select = element.querySelector('[name="shiftId"]');
        const sync = () => element.querySelectorAll('[data-pick]').forEach(input => {
            const mine = items.filter(w => w.employment?.id === Number(input.dataset.pick));
            const assigned = mine.some(w => w.shift?.id === Number(select.value));

            if (!input.disabled) input.dataset.wanted = input.checked ? '1' : '';
            input.disabled = assigned;
            input.checked = assigned || input.dataset.wanted === '1';
            const label = input.closest('label');
            label.querySelector('small')?.remove();
            if (!mine.length) return;
            const note = document.createElement('small');
            note.className = 'ml-auto text-primary-on-tint';
            note.textContent = assigned ? 'Đã phân ca này' : `Đang có: ${mine.map(w => w.shift?.name).join(', ')}`;
            input.before(note);
        });
        select.addEventListener('change', sync);
        sync();
    }

    changeShift(schedule) {
        this.form({
            title: `Đổi ca · ${schedule.employment?.user?.name ?? ''}`,
            fields: [{ name: 'shiftId', label: 'Ca mới', type: 'select', value: schedule.shift?.id, options: this.data.shifts.map(s => [s.id, shiftText(s)]) }],
            submit: ({ shiftId }) => authorized('PATCH', `/work-schedule/${this.shop.id}`,
                { query: { workScheduleId: schedule.id }, body: { shiftId: Number(shiftId) } }),
        });
    }
}

customElements.define('staff-page', StaffPage);
