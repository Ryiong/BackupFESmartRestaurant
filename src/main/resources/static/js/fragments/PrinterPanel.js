// Cài đặt máy chủ in: đăng ký -> tải & chạy chương trình -> kết nối -> kích hoạt -> thêm máy in.
import { HrPanel, esc, INPUT_CLS, CARD, chip, field, notice } from './hr/ui.js';
import { getShopId } from '../services/ShopService.js';
import * as print from '../services/PrintService.js';
import { HOST_APP_URL, PRINTER_AREAS, PRINT_RULES } from '../config.js';

class PrinterPanel extends HrPanel {
    build() { this.type = 'USB'; }

    async load() {
        const shopId = await getShopId();
        this.host = print.getHost(shopId);
        this.printers = print.listPrinters(shopId);
    }

    draw() {
        const h = this.host, ready = h?.status === 'READY';
        const rules = areaId => Object.values(PRINT_RULES).filter(r => r.areaId === Number(areaId));
        this.innerHTML = `
        <div class="grid gap-4 xl:grid-cols-2">
            <section class="${CARD} grid content-start gap-3">
                <div class="flex items-center justify-between gap-2"><h3 class="font-bold">Máy chủ in</h3>
                    ${h ? chip(ready ? 'Sẵn sàng' : 'Chờ kết nối', ready ? 'green' : 'amber') : chip('Chưa đăng ký')}</div>
                ${notice('Làm các bước này <b>trên chính máy tính ở quán</b> sẽ chạy chương trình in.', 'sky')}
                ${field('Tên máy chủ', `<input data-f="hostName" class="${INPUT_CLS}" value="${esc(h?.name ?? '')}" placeholder="Máy thu ngân">`)}
                <p-button data-act="register" label="${h ? 'Đăng ký lại' : '1. Đăng ký máy chủ'}" icon="add"></p-button>
                ${h ? `
                    ${HOST_APP_URL ? `<a class="text-sm font-bold text-primary-700 underline" href="${esc(HOST_APP_URL)}" download>2. Tải chương trình máy chủ in</a>`
                        : '<p class="text-sm text-secondary-700">2. Mở chương trình máy chủ in trên máy này (chưa cấu hình link tải).</p>'}
                    <p-button data-act="connect" label="3. Kết nối và kích hoạt" icon="check" variant="solid"></p-button>` : ''}
            </section>
            <section class="${CARD} grid content-start gap-3">
                <h3 class="font-bold">Thêm máy in</h3>
                ${ready ? '' : notice('Cần kích hoạt máy chủ in trước.')}
                ${field('Tên hiển thị', `<input data-f="name" class="${INPUT_CLS}">`)}
                ${field('Khu vực in', `<select data-f="printerAreaId" class="${INPUT_CLS}">${PRINTER_AREAS.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>`)}
                ${field('Kết nối', `<select data-f="type" class="${INPUT_CLS}"><option value="USB" ${this.type === 'USB' ? 'selected' : ''}>USB</option><option value="LAN" ${this.type === 'LAN' ? 'selected' : ''}>LAN / Wi-Fi</option></select>`)}
                ${this.type === 'USB'
                    ? field('Tên máy in trong hệ điều hành', `<input data-f="systemName" class="${INPUT_CLS}">`)
                    : field('Địa chỉ IP', `<input data-f="ipAddress" class="${INPUT_CLS}" placeholder="192.168.1.50">`) + field('Cổng', `<input data-f="port" type="number" class="${INPUT_CLS}" value="9100">`)}
                <p-button data-act="add" label="Thêm máy in" icon="add" variant="solid" ${ready ? '' : 'disabled'}></p-button>
            </section>
        </div>
        <section class="${CARD} mt-4">
            <h3 class="mb-1 font-bold">Máy in đã thêm trên trình duyệt này</h3>
            ${this.printers.length ? `<ul class="divide-y divide-primary-50">${this.printers.map(p => `
                <li class="flex flex-wrap items-center justify-between gap-2 py-3">
                    <span class="text-sm"><b>${esc(p.name)}</b> · ${esc(p.type === 'LAN' ? `${p.ipAddress}:${p.port}` : p.systemName)}</span>
                    <span class="flex flex-wrap gap-2">
                        ${rules(p.areaId).map(r => `<p-button data-act="test" data-id="${esc(p.id)}" data-rule="${r.id}" label="In thử ${esc(r.label.toLowerCase())}"></p-button>`).join('')}
                        <p-button data-act="remove" data-id="${esc(p.id)}" label="Xoá" icon="delete" variant="danger"></p-button>
                    </span></li>`).join('')}</ul>` : '<p class="text-sm text-secondary-700">Chưa có máy in nào.</p>'}
        </section>`;
    }

    val(name) { return this.querySelector(`[data-f="${name}"]`)?.value.trim() ?? ''; }

    onChange(e) {
        if (!e.target.matches('[data-f="type"]')) return;
        const keep = ['hostName', 'name', 'printerAreaId'].map(k => [k, this.val(k)]);
        this.type = e.target.value;
        this.draw();
        keep.forEach(([k, v]) => { this.querySelector(`[data-f="${k}"]`).value = v; });
    }

    actions() {
        return {
            register: () => {
                const name = this.val('hostName');
                if (!name) return;
                if (this.host && !confirm('Đăng ký lại sẽ thay máy chủ cũ và cần thêm lại máy in. Tiếp tục?')) return;
                this.run(() => print.registerHost(name), 'Đã đăng ký máy chủ in');
            },
            connect: () => this.run(async () => {
                await print.signUpAgent(this.host);
                if (this.host.status !== 'READY') await print.activateHost(this.host.id);
            }, 'Đã kết nối máy chủ in'),
            add: () => {
                const body = { name: this.val('name'), type: this.type, printerAreaId: Number(this.val('printerAreaId')) };
                if (this.type === 'USB') body.systemName = this.val('systemName');
                else Object.assign(body, { ipAddress: this.val('ipAddress'), port: Number(this.val('port')) });
                this.run(() => print.addPrinter(body), 'Đã thêm máy in');
            },
            test: el => this.run(() => print.testPrint(el.dataset.id, el.dataset.rule), 'Đã gửi lệnh in thử'),
            remove: el => { if (confirm('Xoá máy in này?')) this.run(() => print.removePrinter(el.dataset.id), 'Đã xoá máy in'); },
        };
    }
}

customElements.define('app-printers', PrinterPanel);
