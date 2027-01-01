import { authorized } from '../services/HttpClient.js';
import { ASSETS } from '../utils/format.js';
import { LocalAgent } from '../services/LocalAgent.js';
import { ShopPage, badge, button, section, table, modal, formModal, confirmModal, esc } from './ui.js';

// khu vực lấy theo tên trong api; id dùng khi quán chưa có máy in ở khu vực đó
const PRINTER_AREAS = { KITCHEN: { id: 1, label: 'Bếp' }, BAR: { id: 2, label: 'Quầy bar' } };
// BE chưa có API liệt kê quy tắc in, InitConfig của BE tạo theo thứ tự
export const PRINT_RULES = {
    KITCHEN_ORDER: { id: 1, area: 'KITCHEN', label: 'Phiếu bếp' },
    VOID_ITEM: { id: 2, area: 'KITCHEN', label: 'Phiếu huỷ món' },
    PROVISIONAL_BILL: { id: 3, area: 'BAR', label: 'Phiếu tạm tính' },
    RECEIPT: { id: 4, area: 'BAR', label: 'Hoá đơn' },
};
const INSTALLER_URL = '/statics/app/SmartRestaurantPrinterSetup.exe';

function printerPicker(host, shopId, onPick) {
    const element = modal(`
        <h2 class="text-xl!">Chọn máy in trong máy</h2>
        <div data-part="list" class="flex flex-col gap-2" aria-live="polite"></div>
        <div class="flex justify-end gap-2">${button('Đóng', 'close')}${button('Tải lại', 'reload')}</div>`);
    const list = element.querySelector('[data-part="list"]');
    const load = async () => {
        list.innerHTML = '<p>Đang tìm máy in...</p>';
        try {
            const names = await LocalAgent.printers(host, shopId);
            list.innerHTML = names.length
                ? names.map(name => `<button type="button" data-printer="${esc(name)}" class="rounded-xl border border-app-control px-4 py-2 text-left cursor-pointer hover:bg-primary-tint">${esc(name)}</button>`).join('')
                : '<p>Máy tính chưa cài máy in nào.</p>';
        } catch (error) {
            list.innerHTML = `<p class="text-app-danger!">${esc(error.message)}</p>`;
        }
    };
    element.addEventListener('click', e => {
        const printer = e.target.closest('[data-printer]');
        if (printer) {
            onPick(printer.dataset.printer);
            element.close();
        } else if (e.target.closest('[data-act="reload"]')) load();
    });
    load();
}

const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* bỏ qua */ } };

class PrintersPage extends ShopPage {
    afterRender() {
        super.afterRender();
        Object.assign(this.actions, {
            register: () => this.register(),
            connect: () => this.run(() => this.connect()),
            addPrinter: () => this.addPrinter(),
            test: id => this.test(id),
            removePrinter: id => confirmModal('Xoá máy in', 'Máy in sẽ bị xoá khỏi cửa hàng.', async () => {
                await authorized('DELETE', `/printer/${id}`);
                this.reload();
            }, 'Xoá'),
        });
    }

    get hostKey() { return `sr:host:${this.shop.id}`; }

    async fetch() {
        const shopId = this.shop.id;
        const [server, printers] = await Promise.all([
            authorized('GET', `/host-device/${shopId}`).catch(error => {
                if (error.status === 404) return null; // chưa đăng ký máy chủ
                if (error.status === 403) return undefined; // không có quyền xem máy chủ
                throw error;
            }),
            authorized('GET', `/printer/${shopId}`),
        ]);
        const host = server === undefined ? read(this.hostKey, null) : server;
        return { host, printers: printers ?? [] };
    }

    draw({ host, printers }) {
        const ready = host?.status === 'READY';
        this.innerHTML = section('Máy chủ in', 'Làm các bước này trên chính máy tính ở quán sẽ chạy chương trình in.',
            host ? badge(ready ? 'Sẵn sàng' : 'Chờ kết nối', ready ? 'success' : 'warning') : badge('Chưa đăng ký'))
            + `<ol class="flex flex-col gap-3 rounded-2xl border border-primary-tint bg-app-white p-4">
                <li class="flex flex-wrap items-center justify-between gap-3"><span>1. Đăng ký máy chủ${host ? ` · <b>${esc(host.name)}</b>` : ''}</span>${button(host ? 'Đăng ký lại' : 'Đăng ký', 'register', { tone: host ? 'plain' : 'primary' })}</li>
                <li class="flex flex-wrap items-center justify-between gap-3"><span>2. Tải, cài đặt và mở chương trình máy chủ in (Windows) trên máy này</span><a href="${INSTALLER_URL}" download class="flex cursor-pointer items-center gap-2 rounded-xl bg-primary-surface2 px-3 py-1.5 text-sm font-bold text-primary-accent hover:brightness-95"><img src="${ASSETS}/download.svg" alt="" class="size-4">Tải chương trình</a></li>
                <li class="flex flex-wrap items-center justify-between gap-3"><span>3. Kết nối và kích hoạt</span>${button('Kết nối', 'connect', { tone: host && !ready ? 'primary' : 'plain' })}</li>
            </ol>`
            + section('Máy in', 'Mỗi máy in thuộc một khu vực: bếp hoặc quầy bar.', button('+ Thêm máy in', 'addPrinter', { tone: 'primary' }))
            + table(['Tên', 'Kết nối', 'Khu vực', ''], printers.map(p => [
                esc(p.name), esc(p.type === 'LAN' ? `LAN ${p.ipAddress}:${p.port}` : `USB ${p.systemName}`),
                esc(PRINTER_AREAS[p.printerArea?.name]?.label ?? p.printerArea?.name ?? ''),
                `<div class="flex flex-wrap justify-end gap-2">${Object.entries(PRINT_RULES).filter(([, r]) => r.area === p.printerArea?.name)
                    .map(([key, r]) => button(`In thử ${r.label.toLowerCase()}`, 'test', { id: `${p.id}:${key}` })).join('')}${button('Xoá', 'removePrinter', { id: p.id, tone: 'danger' })}</div>`,
            ]), 'Chưa có máy in');
    }

    register() {
        const host = this.data.host;
        this.form({
            title: host ? 'Đăng ký lại máy chủ' : 'Đăng ký máy chủ in',
            body: host ? '<p>Máy chủ cũ sẽ bị thay thế và cần thêm lại máy in.</p>' : '',
            fields: [{ name: 'name', label: 'Tên máy chủ', value: host?.name ?? 'Máy thu ngân', required: true }],
            submit: async ({ name }) => {
                const created = await authorized('POST', `/host-device/${this.shop.id}/register`, { body: { name } });
                write(this.hostKey, created);
                // Đổi token khi đăng ký lại và thay đổi file prop
                LocalAgent.connect(created)
                    .then(connected => { write(this.hostKey, connected); this.reload(); })
                    .catch(error => console.warn(error.message));
            },
        });
    }

    async connect() {
        const host = this.data.host;
        if (!host) throw new Error('Hãy đăng ký máy chủ trước');
        const connected = await LocalAgent.connect(host);
        if (connected !== host) write(this.hostKey, connected);
    }

    addPrinter() {
        if (this.data.host?.status !== 'READY') {
            return confirmModal('Chưa có máy chủ in', 'Hãy đăng ký và kết nối máy chủ in trước khi thêm máy in.', async () => {}, 'Đã hiểu');
        }
        const element = formModal({
            title: 'Thêm máy in',
            fields: [
                { name: 'name', label: 'Tên hiển thị', required: true },
                { name: 'printerAreaId', label: 'Khu vực in', type: 'select', options: Object.entries(PRINTER_AREAS).map(([name, area]) =>
                    [String(this.data.printers.find(p => p.printerArea?.name === name)?.printerArea.id ?? area.id), area.label]) },
                { name: 'type', label: 'Kết nối', type: 'select', options: [['USB', 'USB'], ['LAN', 'LAN / Wi-Fi']] },
                { name: 'systemName', label: 'Tên máy in trong hệ điều hành (USB)' },
                { name: 'ipAddress', label: 'Địa chỉ IP (LAN)', placeholder: '192.168.1.50' },
                { name: 'port', label: 'Cổng (LAN)', type: 'number', value: 9100 },
            ],
            submit: async ({ name, printerAreaId, type, systemName, ipAddress, port }) => {
                const body = { name, type, printerAreaId: Number(printerAreaId) };
                if (type === 'USB') {
                    if (!systemName) throw new Error('Hãy nhập tên máy in trong hệ điều hành');
                    body.systemName = systemName;
                } else {
                    if (!ipAddress) throw new Error('Hãy nhập địa chỉ IP');
                    Object.assign(body, { ipAddress, port: Number(port) });
                }
                await authorized('POST', `/printer/${this.shop.id}`, { body });
                this.reload();
            },
        });
        const form = element.querySelector('form');
        const sync = () => ['systemName', 'ipAddress', 'port'].forEach(field => {
            const usb = form.elements.type.value === 'USB';
            form.elements[field].closest('label').hidden = (field === 'systemName') !== usb;
        });
        const systemName = form.elements.systemName;
        systemName.insertAdjacentHTML('afterend', button('Chọn máy in…', 'pickPrinter'));
        systemName.nextElementSibling.addEventListener('click', () => printerPicker(this.data.host, this.shop.id, name => {
            systemName.value = name;
            form.elements.name.value ||= name;
        }));
        form.elements.type.addEventListener('change', sync);
        sync();
    }

    test(id) {
        const [printerId, key] = id.split(':');
        this.run(() => authorized('POST', `/printer/${printerId}/test-print`, { query: { printRuleId: PRINT_RULES[key].id } }));
    }
}

customElements.define('printers-page', PrintersPage);
