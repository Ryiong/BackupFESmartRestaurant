/**
 * Giảm số request:
 *  - các request đọc giống hệt nhau đang chạy thì dùng chung một request
 *  - dữ liệu của quán được giữ 1 phút, chuyển qua lại giữa các mục không gọi lại API
 *  - doanh thu ngày đã qua không đổi nữa nên giữ lâu hơn
 * Thao tác ghi của chính trình duyệt này xoá dữ liệu đã giữ; thay đổi từ máy khác thấy sau tối đa 1 phút.
 * Gọi với { fresh: true } khi bắt buộc phải lấy dữ liệu mới (vd: đơn của bàn trước khi thanh toán).
 */
const KEEP_AGE = 60000;
const PAST_AGE = 60 * 60000;

// nhóm thay đổi: orders (bàn, đơn), staff (nhân viên, ca, chấm công), stock (thực đơn, kho), printers, today (doanh thu hôm nay)
const GROUPS = [
    [/^\/(area\/shop|tables\/area|order)\//, ['orders']],
    [/^\/(employment|shift|work-schedule|role)\//, ['staff']],
    [/^\/(category|product|ingredient|recipe-ingredients|inventory-document)\//, ['stock']],
    // không giữ /printer/host/{id} vì đó là lệnh hỏi máy in
    [/^\/(printer|host-device)\/\d+$/, ['printers']],
];
const REPORTS = {
    DAILY_SALES_REVENUE: ['today'],
    LOW_STOCK_INGREDIENTS: ['stock'],
};

const saved = new Map();
const pending = new Map();
const version = { orders: 0, staff: 0, stock: 0, printers: 0, today: 0 };

const today = () => {
    const d = new Date();
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
};

// trả null nếu là thao tác ghi
function policy(method, path, body) {
    if (path.startsWith('/dashboard/')) {
        const types = body?.types ?? [];
        if (types.join() === 'DAILY_SALES_REVENUE' && body.fromDate < today()) {
            return { groups: [], age: PAST_AGE };
        }
        return { groups: REPORTS[types.join()] ?? ['orders', 'staff', 'stock'], age: KEEP_AGE };
    }
    // POST nhưng chỉ tính lương, không ghi gì
    const salary = method === 'POST' && path.endsWith('/salaray');
    if (method !== 'GET' && !salary) return null;
    const groups = GROUPS.find(([pattern]) => pattern.test(path))?.[1];
    return groups ? { groups, age: KEEP_AGE } : { groups: [], age: 0 };
}

export const RequestCache = {
    invalidate(groups) {
        for (const group of groups) version[group]++;
        for (const map of [saved, pending]) {
            for (const [key, entry] of map) if (entry.groups.some(g => groups.includes(g))) map.delete(key);
        }
    },

    async run(method, path, { body, query, fresh } = {}, send) {
        const rule = policy(method, path, body);
        if (!rule) {
            const groups = ['orders', 'staff', 'stock', 'printers', ...(path.includes('/payment/') ? ['today'] : [])];
            this.invalidate(groups);
            try {
                return await send();
            } finally {
                this.invalidate(groups);
            }
        }
        const key = JSON.stringify([method, path, query, body]);
        const hit = saved.get(key);
        if (!fresh && hit && Date.now() < hit.until) return structuredClone(hit.value);

        let entry = fresh ? null : pending.get(key);
        if (!entry) {
            const versions = () => rule.groups.map(g => version[g]).join();
            const started = versions();
            const keep = rule.age > 0;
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
