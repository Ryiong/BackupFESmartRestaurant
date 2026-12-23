/**
 * Giảm số request:
 *  - các request đọc giống hệt nhau đang chạy thì dùng chung một request
 *  - dữ liệu được backend báo thay đổi (bàn, đơn, doanh thu) thì giữ lại tới khi có sự kiện, chỉ khi WebSocket đang nối
 *  - thực đơn, nguyên liệu không có sự kiện nên chỉ giữ 1 phút
 * Mọi thao tác ghi của chính trình duyệt này đều xoá dữ liệu đã giữ.
 */
const LIVE_AGE = 5 * 60000; // phòng khi kết nối chết mà chưa phát hiện
const SHORT_AGE = 60000;

const saved = new Map();
const pending = new Map();
const version = { data: 0, revenue: 0 };
let live = false;

function policy(method, path, body) {
    if (path.startsWith('/dashboard/')) {
        const revenueOnly = body?.types?.join() === 'DAILY_SALES_REVENUE';
        return { read: true, group: revenueOnly ? 'revenue' : 'data', age: revenueOnly ? LIVE_AGE : 0, needsLive: true };
    }
    if (method !== 'GET') return { read: false };
    if (/^\/(area\/shop|tables\/area|order)\//.test(path)) return { read: true, group: 'data', age: LIVE_AGE, needsLive: true };
    if (/^\/(category|product|ingredient)\//.test(path)) return { read: true, group: 'data', age: SHORT_AGE };
    return { read: true, group: 'data', age: 0 };
}

export const RequestCache = {
    // revenue: chỉ true khi có thanh toán hoặc không chắc đã đổi gì
    invalidate({ revenue = false } = {}) {
        for (const group of revenue ? ['data', 'revenue'] : ['data']) {
            version[group]++;
            for (const map of [saved, pending]) {
                for (const [key, entry] of map) if (entry.group === group) map.delete(key);
            }
        }
    },

    set live(value) {
        if (live === value) return;
        live = value;
        this.invalidate({ revenue: true });
    },

    async run(method, path, { body, query } = {}, send) {
        const rule = policy(method, path, body);
        if (!rule.read) {
            const revenue = path.includes('/payment/');
            this.invalidate({ revenue });
            try {
                return await send();
            } finally {
                this.invalidate({ revenue });
            }
        }
        const key = JSON.stringify([method, path, query, body]);
        const hit = saved.get(key);
        if (hit && Date.now() < hit.until) return structuredClone(hit.value);

        let entry = pending.get(key);
        if (!entry) {
            const started = version[rule.group];
            const keep = rule.age > 0 && (live || !rule.needsLive);
            entry = { group: rule.group };
            entry.promise = send().then(value => {
                // có thay đổi trong lúc đang tải thì không giữ lại
                if (keep && started === version[rule.group]) {
                    saved.set(key, { group: rule.group, value, until: Date.now() + rule.age });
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
