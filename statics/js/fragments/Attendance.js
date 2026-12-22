import '../utils/appearance.js';
import '../forms/LoginForm.js';
import { AuthServices } from '../services/AuthServices.js';
import { authorized } from '../services/HttpClient.js';
import { escapeHTML as esc } from '../utils/format.js';
import { fillIcons } from '../utils/icon.js';

const EARLY = 30 * 60000; // backend cho chấm sớm/muộn 30 phút

const params = new URLSearchParams(location.search);
const shopId = Number(params.get('shop'));
const content = document.querySelector('#content');
const message = document.querySelector('#message');
let me = null;
let shifts = [];

function notify(text, tone = '') {
    message.textContent = text;
    message.classList.toggle('text-app-danger!', tone === 'error');
    message.classList.toggle('text-app-on-success!', tone === 'success');
}

const isoDate = date => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const hm = value => String(value ?? '').slice(0, 5);
const clock = value => new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

/** Khung giờ được chấm của một ca, ca qua đêm kết thúc vào ngày hôm sau */
function windowOf({ date, shift }) {
    const start = new Date(`${date}T${shift.startTime}`);
    const end = new Date(`${date}T${shift.endTime}`);
    if (end <= start) end.setDate(end.getDate() + 1);
    return { from: start.getTime() - EARLY, to: end.getTime() + EARLY };
}

async function myShifts() {
    const today = new Date();
    const yesterday = new Date(today.getTime() - 86400000);
    const lists = await Promise.all([yesterday, today].map(day =>
        authorized('GET', `/work-schedule/${shopId}`, { query: { date: isoDate(day) } })));
    return lists.flatMap(list => list ?? [])
        .filter(w => w.employment?.user?.email === me.email)
        // ca hôm qua chỉ hiện khi vẫn còn trong giờ chấm
        .filter(w => w.date === isoDate(today) || Date.now() <= windowOf(w).to)
        .sort((a, b) => windowOf(a).from - windowOf(b).from);
}

function card(w) {
    const at = type => w.attendances?.find(a => a.type === type)?.createdAt;
    const [checkIn, checkOut] = [at('CHECK_IN'), at('CHECK_OUT')];
    const { from, to } = windowOf(w);
    const open = Date.now() >= from && Date.now() <= to;
    const action = checkIn && checkOut ? '<p class="text-center text-app-on-success!">Đã chấm đủ vào và ra</p>'
        : `<button type="button" data-schedule="${w.id}" ${open ? '' : 'disabled'} class="min-h-12 w-full rounded-full bg-primary-surface2 font-bold! text-primary-accent uppercase cursor-pointer disabled:opacity-40 disabled:pointer-events-none">${checkIn ? 'Chấm công ra' : 'Chấm công vào'}</button>
           ${open ? '' : `<p class="text-center text-xs! text-primary-on-tint!">Chấm được từ ${clock(from)} đến ${clock(to)}</p>`}`;
    return `
        <article class="flex flex-col gap-2 rounded-3xl bg-app-white p-4 shadow-md">
            <h3>${esc(w.shift.name)}</h3>
            <p>${new Date(`${w.date}T00:00`).toLocaleDateString('vi-VN')} · ${hm(w.shift.startTime)} – ${hm(w.shift.endTime)}</p>
            <p>Vào: <b>${checkIn ? clock(checkIn) : '—'}</b> · Ra: <b>${checkOut ? clock(checkOut) : '—'}</b></p>
            ${action}
        </article>`;
}

async function load() {
    content.innerHTML = '<p class="py-6 text-center">Đang tải ca làm...</p>';
    try {
        me = await AuthServices.me();
        shifts = await myShifts();
        content.innerHTML = `<p class="text-center">Xin chào <b>${esc(me.name)}</b></p>`
            + (shifts.map(card).join('') || '<p class="py-6 text-center">Hôm nay bạn chưa được phân ca ở cửa hàng này.</p>')
            + '<button type="button" data-logout class="cursor-pointer text-primary-on-tint underline">Đăng xuất</button>';
    } catch (error) {
        if (error.status === 401) {
            AuthServices.clearSeason();
            return showLogin();
        }
        content.innerHTML = '<button type="button" data-retry class="cursor-pointer underline">Thử lại</button>';
        notify(error.status === 403 ? 'Tài khoản chưa được cấp quyền xem lịch làm. Hãy nhờ chủ quán cấp quyền.' : error.message, 'error');
    }
}

function showLogin() {
    content.innerHTML = '<login-form></login-form>';
    // trang này chỉ để chấm công, không có đăng ký
    content.querySelector('login-form a')?.closest('p').remove();
}

const position = () => new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Trình duyệt không lấy được vị trí. Hãy mở trang bằng https.'));
    navigator.geolocation.getCurrentPosition(
        ({ coords }) => resolve(coords),
        () => reject(new Error('Không lấy được vị trí, hãy cho phép quyền truy cập vị trí')),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
});

async function check(button) {
    button.disabled = true;
    notify('Đang lấy vị trí...');
    try {
        const { latitude, longitude } = await position();
        const result = await authorized('POST', '/attendance/check-attendance', {
            body: { shopId, workScheduleId: Number(button.dataset.schedule), latitude, longitude },
        });
        const done = result?.type === 'CHECK_OUT' ? 'ra' : 'vào';
        await load();
        notify(`Đã chấm công ${done} lúc ${clock(result?.createdAt ?? Date.now())}`, 'success');
    } catch (error) {
        button.disabled = false;
        notify(error.message, 'error');
    }
}

content.addEventListener('click', e => {
    const button = e.target.closest('[data-schedule]');
    if (button) check(button);
    if (e.target.closest('[data-retry]')) {
        notify('');
        load();
    }
    if (e.target.closest('[data-logout]')) {
        AuthServices.logout().catch(() => {}).finally(() => {
            notify('');
            showLogin();
        });
    }
});

content.addEventListener('form-submit', async e => {
    const form = e.target;
    notify('');
    form.loading = true;
    try {
        await AuthServices.login({ email: e.detail.email.trim(), password: e.detail.password });
        await load();
    } catch (error) {
        notify(error.message, 'error');
        form.loading = false;
    }
});

fillIcons(document);

// mã QR có hạn, chỉ kiểm tra lúc mở trang để còn thời gian đăng nhập
const expiredAt = new Date(params.get('exp')).getTime();
if (!shopId || !params.get('exp')) notify('Hãy quét mã QR chấm công tại cửa hàng.', 'error');
else if (!(Date.now() <= expiredAt)) notify('Mã QR đã hết hạn, hãy quét lại mã mới.', 'error');
else if (AuthServices.isLoggedIn()) load();
else showLogin();
