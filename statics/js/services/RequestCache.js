/**
 * Giảm số request:
 *  - các request đọc giống hệt nhau đang chạy thì dùng chung một request
 *  - dữ liệu của quán được giữ tới khi backend báo nhóm đó thay đổi, chỉ khi WebSocket đang nối
 *  - doanh thu ngày đã qua không đổi nữa, thanh toán chỉ làm mới doanh thu hôm nay
 * Thao tác ghi của chính trình duyệt này cũng xoá dữ liệu đã giữ.
 */
const LIVE_AGE = 5 * 60000; // phòng khi kết nối chết mà chưa phát hiện
const PAST_AGE = 60 * 60000;

// nhóm thay đổi: orders (bàn, đơn), staff (nhân viên, ca, chấm công), stock (thực đơn, kho), today (doanh thu hôm nay)
const GROUPS = [
    [/^\/(area\/shop|tables\/area|order)\//, ['orders']],
    [/^\/(employment|shift|work-schedule|role)\//, ['staff']],
    [/^\/(category|product|ingredient|recipe-ingredients|inventory-document)\//, ['stock']],
];
const REPORTS = {
    DAILY_SALES_REVENUE: ['today'],
    LOW_STOCK_INGREDIENTS: ['stock'],
};

const saved = new Map();
const pending = new Map();
const version = { orders: 0, staff: 0, stock: 0, today: 0 };
let live = false;

const today = () => {
    const d = new Date();
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
};

// trả null nếu là thao tác ghi
function policy(method, path, body) {
    if (path.startsWith('/dashboard/')) {
        const types = body?.types ?? [];
        if (types.join() === 'DAILY_SALES_REVENUE' && body.fromDate < today()) {
            return { groups: [], age: PAST_AGE, needsLive: false };
        }
        return { groups: REPORTS[types.join()] ?? ['orders', 'staff', 'stock'], age: LIVE_AGE, needsLive: true };
    }
    // POST nhưng chỉ tính lương, không ghi gì
    const salary = method === 'POST' && path.endsWith('/salaray');
    if (method !== 'GET' && !salary) return null;
    const groups = GROUPS.find(([pattern]) => pattern.test(path))?.[1];
    return groups ? { groups, age: LIVE_AGE, needsLive: true } : { groups: [], age: 0 };
}

export const RequestCache = {
    invalidate(groups) {
        for (const group of groups) version[group]++;
        for (const map of [saved, pending]) {
            for (const [key, entry] of map) if (entry.groups.some(g => groups.includes(g))) map.delete(key);
        }
    },

    clear() {
        for (const group in version) version[group]++;
        saved.clear();
        pending.clear();
    },

    set live(value) {
        if (live === value) return;
        live = value;
        // mất kết nối thì không còn biết dữ liệu nào đã đổi
        if (!value) this.clear();
    },

    async run(method, path, { body, query } = {}, send) {
        const rule = policy(method, path, body);
        if (!rule) {
            const groups = ['orders', 'staff', 'stock', ...(path.includes('/payment/') ? ['today'] : [])];
            this.invalidate(groups);
            try {
                return await send();
            } finally {
                this.invalidate(groups);
            }
        }
        const key = JSON.stringify([method, path, query, body]);
        const hit = saved.get(key);
        if (hit && (live || !rule.needsLive) && Date.now() < hit.until) return structuredClone(hit.value);

        let entry = pending.get(key);
        if (!entry) {
            const versions = () => rule.groups.map(g => version[g]).join();
            const started = versions();
            const keep = rule.age > 0 && (live || !rule.needsLive);
            entry = { groups: rule.groups };
            entry.promise = send().then(value => {
                // có thay đổi trong lúc đang tải thì không giữ lại
                if (keep && started === versions()) {
                    saved.set(key, { groups: rule.groups, value, until: Date.now() + rule.age });
                }
                return value;
            }).finally(() => {
                if (pending.get(key) === entry) pending.delete(key);
            });
            pending.set(key, entry);
        }
        return structuredClone(await entry.promise);
    },
};
