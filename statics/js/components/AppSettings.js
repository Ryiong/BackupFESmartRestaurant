import { BaseComponent } from './BaseComponent.js';
import { getAppearance, saveAppearance, DEFAULTS, THEMES, SIZES, FONTS, COLORS } from '../utils/appearance.js';
import { beep, canStayAwake, syncWakeLock } from '../utils/device.js';

const SIDEBAR_KEY = 'sr:sidebar-collapsed';
const START_PAGES = [['overview', 'Tổng quan'], ['tables', 'Điều phối bàn'], ['orders', 'Đơn hàng']];
const CHART_DAYS = [['7', '7 ngày'], ['14', '14 ngày'], ['31', '31 ngày']];

const choice = (name, value, label, extra = '') => `
    <label class="flex cursor-pointer items-center gap-2 rounded-lg border border-app-control px-3 py-1.5 text-sm has-checked:border-app-agree has-checked:ring-2 has-checked:ring-app-agree has-focus-visible:outline-2">
        <input type="radio" name="${name}" value="${value}" class="sr-only">${extra}${label}
    </label>`;

const group = (title, name, options) => `
    <fieldset>
        <legend class="mb-2 text-sm font-semibold">${title}</legend>
        <div class="flex flex-wrap gap-2">${options.map(([value, label, extra]) => choice(name, value, label, extra)).join('')}</div>
    </fieldset>`;

const toggle = (name, label) => `
    <label class="flex cursor-pointer items-center justify-between gap-3 text-sm font-semibold">
        ${label}
        <input type="checkbox" role="switch" name="${name}" >
    </label>`;

class AppSettings extends BaseComponent {
    render() {
        this.classList.add('block', 'w-full', 'pl-5', 'pr-5');
        // trang quản trị không có bán hàng, in phiếu hay biểu đồ của quán
        const admin = Boolean(document.querySelector('app-navigation[variant="admin"]'));
        const shopSettings = admin ? '' : `
            ${group('Trang mở đầu tiên', 'startPage', START_PAGES)}
            ${group('Biểu đồ doanh thu mặc định', 'chartDays', CHART_DAYS)}
            <div class="flex flex-col gap-2">
                ${toggle('sound', 'Âm báo khi chưa in được phiếu')}
                <button type="button" data-part="test-sound" class="btn-cancel cursor-pointer self-start rounded-full px-4 py-1 text-sm">Nghe thử</button>
            </div>`;
        this.innerHTML = `
        <form class="flex flex-col gap-6 rounded-2xl bg-app-white p-5">
            ${group('Giao diện', 'theme', Object.entries(THEMES))}
            ${group('Màu chủ đạo', 'color', Object.entries(COLORS).map(([key, [name, side, , accent]]) =>
                [key, name, `<i class="size-4 rounded-full border-2" style="background:${accent};border-color:${side}"></i>`]))}
            ${group('Phông chữ', 'font', Object.entries(FONTS).map(([key, [name]]) => [key, name]))}
            ${group('Kích thước hiển thị', 'size', Object.entries(SIZES).map(([key, [name]]) => [key, name]))}
            ${toggle('motion', 'Hiệu ứng chuyển động')}
            ${toggle('collapsed', 'Thu gọn thanh menu')}
            ${toggle('awake', canStayAwake() ? 'Giữ màn hình luôn sáng' : 'Giữ màn hình luôn sáng (trình duyệt không hỗ trợ)')}
            ${shopSettings}
            <button type="button" data-part="reset" class="btn-cancel cursor-pointer self-start rounded-full px-5 py-2 font-bold">Khôi phục mặc định</button>
        </form>`;
    }

    afterRender() {
        this.sync();
        this.addEventListener('change', ({ target }) => {
            if (target.name === 'collapsed') {
                return this.collapse(target.checked);
            }
            saveAppearance({
                [target.name]: target.type === 'checkbox' ? target.checked : target.value
            });
            if (target.name === 'awake') syncWakeLock();
        });
        this.querySelector('[data-part="test-sound"]')?.addEventListener('click', beep);
        this.querySelector('[data-part="reset"]').addEventListener('click', () => {
            saveAppearance(DEFAULTS);
            syncWakeLock();
            this.collapse(false);
            this.sync();
        });
        document.addEventListener('sidebar-toggle', e => {
            this.querySelector('[name="collapsed"]').checked = e.detail;
        });
    }

    collapse(value) {
        const sidebar = document.querySelector('custom-sidebar');
        if (sidebar) {
            sidebar.toggle(value);
        }
        else {
            try {
                localStorage.setItem(SIDEBAR_KEY, value ? '1' : '0');
            } catch {  }
        }
        this.querySelector('[name="collapsed"]').checked = value;
    }

    sync() {
        const current = getAppearance();
        this.querySelectorAll('input[type="radio"]').forEach(input => input.checked = current[input.name] === input.value);
        ['motion', 'sound', 'awake'].forEach(name => {
            const input = this.querySelector(`[name="${name}"]`);
            if (input) input.checked = current[name];
        });
        this.querySelector('[name="awake"]').disabled = !canStayAwake();
        let collapsed = false;
        try {
            collapsed = localStorage.getItem(SIDEBAR_KEY) === '1';
        } catch {  }
        this.querySelector('[name="collapsed"]').checked = collapsed;
    }
}

customElements.define('app-settings', AppSettings);
