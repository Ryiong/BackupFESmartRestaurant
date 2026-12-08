// <settings-hub>: mọi panel nằm chung một trang cuộn; hàng tiêu đề ghim phía trên để nhảy tới từng mục.
import './AppearancePanel.js';
import './hr/LocationPanel.js';
import './hr/RolePanel.js';
import './hr/StaffPanel.js';
import './hr/ShiftPanel.js';
import './hr/SchedulePanel.js';
import './hr/AttendancePanel.js';
import './hr/PayrollPanel.js';
import './PrinterPanel.js';
import { hr, ymd, addDays } from '../services/HrService.js';
import { esc } from './hr/ui.js';
import { logout } from '../services/HttpClient.js';
import { getCurrentShop, getShopLocation } from '../services/ShopService.js';

const STEPS = [
    { group: 'Cửa hàng', key: 'location', tag: 'hr-location', icon: 'location', label: 'Cửa hàng & vị trí', desc: 'Thông tin cửa hàng, toạ độ và bán kính cho phép chấm công.' },
    { group: 'Cửa hàng', key: 'printers', tag: 'app-printers', icon: 'receipt', label: 'Máy in', desc: 'Máy chủ in tại quán và các máy in nhiệt.' },
    { group: 'Nhân sự', key: 'roles', tag: 'hr-roles', icon: 'shield', label: 'Vai trò & phân quyền', desc: 'Tạo các vai trò của cửa hàng và chọn quyền cho từng vai trò.' },
    { key: 'staff', tag: 'hr-staff', icon: 'users', label: 'Nhân viên', desc: 'Đăng ký nhân viên, cấp tài khoản – mật khẩu và gán vai trò.' },
    { key: 'shifts', tag: 'hr-shifts', icon: 'clock', label: 'Ca kíp', desc: 'Định nghĩa các ca làm việc và khung giờ.' },
    { key: 'schedule', tag: 'hr-schedule', icon: 's_calendar', label: 'Xếp lịch', desc: 'Phân ca cho nhân viên theo ngày.' },
    { key: 'attendance', tag: 'hr-attendance', icon: 'fingerprint', label: 'Chấm công', desc: 'Theo dõi giờ vào/ra và duyệt công.' },
    { key: 'payroll', tag: 'hr-payroll', icon: 'wallet', label: 'Tính công', desc: 'Tổng hợp công đã duyệt theo tháng và ước tính lương.' },
    { group: 'Ứng dụng', key: 'appearance', tag: 'app-appearance', icon: 'setting', label: 'Giao diện', desc: 'Hoạt ảnh, màu chủ đạo và cỡ chữ cho thiết bị này.' },
];

class SettingsHub extends HTMLElement {
    summary = {};

    connectedCallback() {
        if (this.dataset.ready) return;
        this.dataset.ready = '1';
        this.classList.add('block');
        this.innerHTML = `
        <nav aria-label="Các mục cài đặt" class="sticky top-0 z-20 -mx-4 border-b border-primary-100 bg-white px-4 py-2 md:-mx-5 md:px-5">
            <ul data-steps class="flex gap-1 overflow-x-auto scrollbar-none"></ul>
        </nav>
        <div class="pb-6">
            ${STEPS.map(s => `
            <section data-section="${s.key}" aria-labelledby="h-${s.key}" class="border-b border-primary-100 py-6">
                <h2 id="h-${s.key}" class="text-xl font-bold">${esc(s.label)}</h2>
                <p class="mb-4 text-sm text-secondary-700">${esc(s.desc)}</p>
                <${s.tag}></${s.tag}>
            </section>`).join('')}
            <p-button data-act="logout" label="Đăng xuất" icon="logout" variant="danger" class="mt-6"></p-button>
        </div>`;
        this.nav = this.querySelector('nav');
        this.steps = this.querySelector('[data-steps]');
        this.sections = [...this.querySelectorAll('[data-section]')];
        this.active = STEPS[0].key;

        this.addEventListener('click', e => {
            if (e.target.closest('[data-act=logout]')) return logout();
            const link = e.target.closest('a[href^="#"]');
            const key = link?.getAttribute('href').slice(1);
            if (!STEPS.some(s => s.key === key)) return;
            e.preventDefault();
            history.replaceState(null, '', `#${key}`);
            this.go(key, true);
        });
        // Panel đang nhập dở thì không tự nạp lại, tránh mất chữ.
        this.addEventListener('input', e => { const s = e.target.closest('[data-section]'); if (s) s.dataset.dirty = '1'; });
        this.onHash = () => this.go(location.hash.slice(1), true);
        this.onScroll = () => this.spy();
        this.onChanged = () => {
            // Một thao tác ghi có thể phát nhiều sự kiện; gom lại để không bắn loạt request.
            clearTimeout(this.timer);
            const source = document.activeElement?.closest('[data-section]') ?? this.querySelector(`[data-section="${this.active}"]`);
            delete source?.dataset.dirty;
            this.timer = setTimeout(() => {
                this.refreshSummary();
                this.sections.filter(s => s !== source && !s.dataset.dirty).forEach(s => s.lastElementChild.reload?.());
            }, 300);
        };
        window.addEventListener('hashchange', this.onHash);
        window.addEventListener('scroll', this.onScroll, { passive: true });
        window.addEventListener('hr:changed', this.onChanged);
        this.drawSteps();
        this.refreshSummary();
        this.keepAtHash();
    }

    disconnectedCallback() {
        window.removeEventListener('hashchange', this.onHash);
        window.removeEventListener('scroll', this.onScroll);
        window.removeEventListener('hr:changed', this.onChanged);
        this.resize?.disconnect();
        clearTimeout(this.timer);
        delete this.dataset.ready;
    }

    go(key, smooth = false) {
        const el = this.querySelector(`[data-section="${CSS.escape(key)}"]`);
        if (!el) return;
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - this.nav.offsetHeight, behavior: smooth && !calm ? 'smooth' : 'instant' });
    }

    /** Mở bằng link #mục: các panel nạp dần làm trang cao thêm, nên giữ đúng vị trí tới khi người dùng tự cuộn. */
    keepAtHash() {
        const key = location.hash.slice(1);
        if (!STEPS.some(s => s.key === key)) return;
        this.resize = new ResizeObserver(() => this.go(key));
        this.resize.observe(this);
        const stop = () => this.resize.disconnect();
        ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(t => window.addEventListener(t, stop, { once: true, passive: true }));
        setTimeout(stop, 4000);
    }

    spy() {
        const line = this.nav.getBoundingClientRect().bottom + 40;
        const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
        const el = atEnd ? this.sections.at(-1) : this.sections.filter(s => s.getBoundingClientRect().top <= line).at(-1);
        const key = (el ?? this.sections[0]).dataset.section;
        if (key === this.active) return;
        this.active = key;
        this.drawSteps();
    }

    async refreshSummary() {
        try {
            const [roles, staff, shifts, week, shop] = await Promise.all([hr.listRoles(), hr.listStaff(), hr.listShifts(), hr.listScheduleRange(ymd(), addDays(ymd(), 6)), getCurrentShop().catch(() => null)]);
            this.summary = {
                location: getShopLocation(shop) ? 1 : 0, roles: roles.length, staff: staff.filter(s => s.status === 'ACTIVE').length,
                shifts: shifts.filter(s => s.status === 'ACTIVE').length, schedule: week.length,
            };
        } catch { this.summary = {}; }
        this.drawSteps();
    }

    drawSteps() {
        const left = this.steps.scrollLeft;
        this.steps.innerHTML = STEPS.map(s => {
            const on = s.key === this.active, n = this.summary[s.key];
            const badge = ['roles', 'staff', 'shifts'].includes(s.key) && n !== undefined
                ? `<span class="rounded-full bg-neutral-100 px-2 text-xs font-bold">${n}</span>` : '';
            return `<li class="shrink-0"><a href="#${s.key}" ${on ? 'aria-current="true"' : ''}
                class="sr-press flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold whitespace-nowrap ${on ? 'bg-primary-100 text-primary-900' : 'text-secondary-700 hover:bg-primary-50'}">${esc(s.label)}${badge}</a></li>`;
        }).join('');
        this.steps.scrollLeft = left;
        // Chỉ cuộn ngang hàng tiêu đề, không đụng tới cuộn dọc của trang.
        const cur = this.steps.querySelector('[aria-current]');
        if (cur) {
            const a = cur.getBoundingClientRect(), box = this.steps.getBoundingClientRect();
            if (a.left < box.left || a.right > box.right) this.steps.scrollLeft += a.left - box.left - 8;
        }
    }
}

customElements.define('settings-hub', SettingsHub);
