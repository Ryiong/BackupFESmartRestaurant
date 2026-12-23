import { authorized } from '../services/HttpClient.js';
import { ASSETS } from '../utils/format.js';
import { ShopPage, badge, button, section, table, modal, formModal, confirmModal, esc } from './ui.js';

// BE không có API liệt kê, mã này do InitConfig của BE tạo theo thứ tự
export const PRINTER_AREAS = [['1', 'Bếp'], ['2', 'Quầy bar']];
export const PRINT_RULES = {
    KITCHEN_ORDER: { id: 1, areaId: 1, label: 'Phiếu bếp' },
    VOID_ITEM: { id: 2, areaId: 1, label: 'Phiếu huỷ món' },
    PROVISIONAL_BILL: { id: 3, areaId: 2, label: 'Phiếu tạm tính' },
    RECEIPT: { id: 4, areaId: 2, label: 'Hoá đơn' },
};
const AGENT_URL = 'http://127.0.0.1:9999';
const INSTALLER_URL = '/statics/app/SmartRestaurantPrinterSetup.exe';

/** Trình duyệt không đọc được máy in của máy tính, phải hỏi chương trình máy chủ in */
async function localPrinters() {
    const response = await fetch(`${AGENT_URL}/printers`, { signal: AbortSignal.timeout(5000) })
        .catch(() => { throw new Error('Không gọi được chương trình máy chủ in. Hãy mở chương trình trên máy này.'); });
    if (!response.ok) throw new Error(`Chương trình máy chủ in chưa hỗ trợ liệt kê máy in (mã ${response.status})`);
    const data = await response.json();
    return (Array.isArray(data) ? data : data?.data ?? []).map(p => typeof p === 'string' ? p : p?.name).filter(Boolean);
}

function printerPicker(onPick) {
    const element = modal(`
        <h2 class="text-xl!">Chọn máy in trong máy</h2>
        <div data-part="list" class="flex flex-col gap-2" aria-live="polite"></div>
        <div class="flex justify-end gap-2">${button('Đóng', 'close')}${button('Tải lại', 'reload')}</div>`);
    const list = element.querySelector('[data-part="list"]');
    const load = async () => {
        list.innerHTML = '<p>Đang tìm máy in...</p>';
        try {
            const names = await localPrinters();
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
        return { host, printers: (printers ?? []).map(p => ({ ...p, areaId: p.printerArea?.id })) };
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
                esc(PRINTER_AREAS.find(([id]) => Number(id) === p.areaId)?.[1] ?? ''),
                `<div class="flex flex-wrap justify-end gap-2">${Object.entries(PRINT_RULES).filter(([, r]) => r.areaId === p.areaId)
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
            },
        });
    }

    async connect() {
        const host = this.data.host;
        if (!host) throw new Error('Hãy đăng ký máy chủ trước');
        try {
            const response = await fetch(`${AGENT_URL}/host-device/sign-up`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: host.token, hostId: host.id }),
            });
            if (!response.ok) throw new Error(`Chương trình máy chủ in từ chối (mã ${response.status})`);
        } catch (error) {
            throw error.message.startsWith('Chương trình') ? error
                : new Error('Không gọi được chương trình máy chủ in. Hãy mở chương trình trên máy này rồi thử lại.');
        }
        if (host.status !== 'READY') {
            const activated = await authorized('PATCH', `/host-device/${host.id}`);
            write(this.hostKey, { ...host, ...activated, status: activated?.status ?? 'READY' });
        }
    }

    addPrinter() {
        if (this.data.host?.status !== 'READY') {
            return confirmModal('Chưa có máy chủ in', 'Hãy đăng ký và kết nối máy chủ in trước khi thêm máy in.', async () => {}, 'Đã hiểu');
        }
        const element = formModal({
            title: 'Thêm máy in',
            fields: [
                { name: 'name', label: 'Tên hiển thị', required: true },
                { name: 'printerAreaId', label: 'Khu vực in', type: 'select', options: PRINTER_AREAS },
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
        systemName.nextElementSibling.addEventListener('click', () => printerPicker(name => {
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
