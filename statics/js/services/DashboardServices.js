import { authorized } from './HttpClient.js';

export const isoDate = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(n => String(n).padStart(2, '0')).join('-');

async function report(shopId, types, date) {
    const list = await authorized('POST', `/dashboard/overview/${shopId}`, {
        body: { types, fromDate: date, toDate: date },
    });
    return Object.fromEntries(list.map(item => [item.type, item.t]));
}

const revenueOf = data => Number(data?.cashRevenue ?? 0) + Number(data?.bankingRevenue ?? 0);

async function all(path) {
    const items = [];
    let page = 0, total = 1;
    while (page < total) {
        const data = await authorized('GET', path, { query: { status: 'ACTIVE', page, size: 100 } });
        items.push(...data.content);
        total = data.totalPages ?? data.page?.totalPages ?? 1;
        page++;
    }
    return items;
}

export const DashboardServices = {
    today(shopId) {
        return report(shopId, [
            'DAILY_SALES_REVENUE', 'DAILY_ORDER_STATISTICS', 'DAILY_ATTENDANCE_STATISTICS', 'DAILY_SELLING_PRODUCTS_RANKING',
        ], isoDate(new Date()));
    },
    // BE chỉ trả doanh thu từng ngày một nên mỗi ngày là một request
    revenueByDay(shopId, from, to) {
        const start = new Date(`${from}T00:00`);
        const days = Math.round((new Date(`${to}T00:00`) - start) / 86400000) + 1;
        return Promise.all(Array.from({ length: days }, async (_, i) => {
            const date = new Date(start);
            date.setDate(date.getDate() + i);
            const data = await report(shopId, ['DAILY_SALES_REVENUE'], isoDate(date));
            return { date, value: revenueOf(data.DAILY_SALES_REVENUE) };
        }));
    },
    async lowStock(shopId) {
        const [data, ingredients] = await Promise.all([
            report(shopId, ['LOW_STOCK_INGREDIENTS'], isoDate(new Date())),
            all(`/ingredient/shop/${shopId}`).catch(() => []),
        ]);
        const units = new Map(ingredients.map(i => [i.id, i.unit]));
        return data.LOW_STOCK_INGREDIENTS.map(i => {
            const pair = [Number(i.minStock), Number(i.currentStock)];
            return { name: i.ingredientName, current: Math.min(...pair), min: Math.max(...pair), unit: units.get(i.ingredientId) ?? '' };
        });
    },
    async tables(shopId) {
        const areas = await all(`/area/shop/${shopId}`);
        const tables = (await Promise.all(areas.map(area => all(`/tables/area/${area.id}`)))).flat();
        const busy = tables.filter(t => t.orderStatus === 'OCCUPIED').length;
        return { busy, total: tables.length };
    },
    async products(shopId) {
        const categories = await all(`/category/shop/${shopId}`);
        const products = await Promise.all(categories.map(c => all(`/product/category/${c.id}`)));
        return { count: products.flat().length, categories: categories.length };
    },
    revenueOf,
};
