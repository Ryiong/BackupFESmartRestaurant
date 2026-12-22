import qrcode from '../utils/qrcode.js';
import { modal, button, esc } from './ui.js';

export const customerOrderUrl = (shopId, tableId) => {
    const url = new URL('/templates/customer/order.html', location.origin);
    url.searchParams.set('shop', shopId);
    url.searchParams.set('table', tableId);
    return url.toString();
};

function makeQr(url) {
    const qr = qrcode(0, 'M');
    qr.addData(url, 'Byte');
    qr.make();
    return qr;
}

function download(qr, name) {
    const count = qr.getModuleCount();
    const cell = 10;
    const quiet = 4;
    const size = (count + quiet * 2) * cell;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size + 56;
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#000';
    for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) if (qr.isDark(r, c)) g.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
    }
    g.textAlign = 'center';
    g.font = 'bold 28px sans-serif';
    g.fillText(name, size / 2, size + 20);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `qr-${name.replace(/\s+/g, '-').toLowerCase()}.png`;
    link.click();
}

export function qrDialog({ tableName, url }) {
    const qr = makeQr(url);
    const local = /^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(new URL(url).hostname);
    const element = modal(`
        <h2 class="text-xl!">QR gọi món · ${esc(tableName)}</h2>
        <div class="mx-auto w-56 rounded-2xl border border-primary-tint bg-app-white p-3 [&>svg]:h-auto [&>svg]:w-full">${qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>
        <input readonly value="${esc(url)}" aria-label="Đường dẫn gọi món" class="text-xs">
        ${local ? '<p class="rounded-xl bg-app-warning/20 p-3 text-sm">Địa chỉ đang là localhost nên điện thoại của khách không quét vào được. Khi chạy thật, hãy mở trang quản lý bằng tên miền của cửa hàng rồi mở lại QR.</p>' : ''}
        <p data-part="status" role="status" class="text-sm empty:hidden"></p>
        <div class="flex flex-wrap justify-end gap-2">${button('Đóng', 'close')}${button('Sao chép link', 'copy')}${button('Tải PNG', 'download', { tone: 'primary' })}</div>`);
    const status = element.querySelector('[data-part="status"]');
    element.addEventListener('click', async e => {
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (act === 'download') download(qr, tableName);
        if (act === 'copy') {
            try {
                await navigator.clipboard.writeText(url);
                status.textContent = 'Đã sao chép link';
            } catch {
                element.querySelector('input').select();
                status.textContent = 'Hãy nhấn Ctrl+C để sao chép';
            }
        }
    });
    return element;
}
