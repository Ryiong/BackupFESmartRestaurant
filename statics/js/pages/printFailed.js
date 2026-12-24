import { authorized } from '../services/HttpClient.js';
import { button, modal, esc } from './ui.js';
import { PRINT_RULES } from './PrintersPage.js';
import { beep } from '../utils/device.js';
import { getAppearance } from '../utils/appearance.js';

let element = null;
let failures = [];

// đơn đã lưu nhưng chưa in được: gom vào một popup, bấm In lại cho từng phiếu
export function printFailed(shopId, failure) {
    const same = f => f.orderId === failure.orderId && f.printRuleId === failure.printRuleId;
    failures = [...failures.filter(f => !same(f)), failure];
    if (getAppearance().sound) beep();
    draw(shopId);
}

function draw(shopId) {
    if (!element?.isConnected) {
        element = modal('<div data-part="list" class="flex flex-col gap-3"></div>', { wide: true });
        element.addEventListener('modal-close', () => { failures = []; element = null; });
        element.addEventListener('click', async e => {
            const target = e.target.closest('[data-reprint]');
            if (!target) return;
            const failure = failures[Number(target.dataset.reprint)];
            target.disabled = true;
            try {
                await authorized('POST', `/order/${shopId}/receipt/${failure.orderId}`, { query: { printRuleId: failure.printRuleId } });
                failures = failures.filter(f => f !== failure);
                if (failures.length) draw(shopId);
                else element.close();
            } catch (error) {
                failure.error = error.message;
                draw(shopId);
            }
        });
    }
    const label = id => Object.values(PRINT_RULES).find(r => r.id === id)?.label ?? 'Phiếu';
    element.querySelector('[data-part="list"]').innerHTML = `
        <h2 class="text-xl!">Chưa in được</h2>
        <p>Đơn đã được lưu. Kiểm tra máy in rồi bấm In lại, không cần gọi món lại.</p>
        <div class="flex max-h-[50dvh] flex-col gap-2 overflow-y-auto">${failures.map((f, i) => `
            <div class="flex items-center justify-between gap-3 rounded-2xl bg-primary-tint p-3">
                <div><b>${esc(label(f.printRuleId))}</b><p class="text-sm">${esc(f.message)}</p>${f.error ? `<p class="text-sm text-app-danger!">${esc(f.error)}</p>` : ''}</div>
                ${f.printRuleId ? `<button type="button" data-reprint="${i}" class="shrink-0 rounded-full border border-primary-accent bg-app-white px-4 py-2 text-sm font-semibold cursor-pointer disabled:opacity-40">In lại</button>` : ''}
            </div>`).join('')}</div>
        <div class="flex justify-end">${button('Đóng', 'close')}</div>`;
}
