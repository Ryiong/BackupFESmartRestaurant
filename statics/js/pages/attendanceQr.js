import qrcode from '../utils/qrcode.js';
import { modal, button, esc } from './ui.js';

const LIFETIME = 60; // giây mỗi mã còn hiệu lực

/** Backend đọc qrExpiredAt là LocalDateTime: giờ địa phương, không kèm múi giờ */
const localDateTime = date => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);

export const attendanceUrl = (shopId, expiredAt) => {
    const url = new URL('/templates/attendance.html', location.origin);
    url.searchParams.set('shop', shopId);
    url.searchParams.set('exp', localDateTime(expiredAt));
    return url.toString();
};

export function attendanceQrDialog(shop) {
    const element = modal(`
        <h2 class="text-xl!">QR chấm công · ${esc(shop.name)}</h2>
        <div data-part="qr" class="mx-auto w-64 rounded-2xl border border-primary-tint bg-white p-3 [&>svg]:h-auto [&>svg]:w-full"></div>
        <p data-part="countdown" class="text-center text-sm"></p>
        <div class="flex justify-end">${button('Đóng', 'close')}</div>`);
    const box = element.querySelector('[data-part="qr"]');
    const countdown = element.querySelector('[data-part="countdown"]');
    let expiredAt = 0;

    const tick = () => {
        let left = Math.ceil((expiredAt - Date.now()) / 1000);
        // đổi mã khi còn một nửa thời gian, để người vừa quét vẫn kịp gửi
        if (left <= LIFETIME / 2) {
            expiredAt = Date.now() + LIFETIME * 1000;
            const qr = qrcode(0, 'M');
            qr.addData(attendanceUrl(shop.id, new Date(expiredAt)), 'Byte');
            qr.make();
            box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
            left = LIFETIME;
        }
        countdown.textContent = `Mã mới sau ${left - LIFETIME / 2} giây`;
    };
    tick();
    const timer = setInterval(tick, 1000);
    element.addEventListener('modal-close', () => clearInterval(timer));
    return element;
}
