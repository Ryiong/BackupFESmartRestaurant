import { Areas, Tables, Orders } from './ResourceServices.js';
import { isoDate } from './DashboardServices.js';

const startedAt = order => {
    const times = (order.itemResponses ?? []).map(i => new Date(i.createdAt).getTime()).filter(Number.isFinite);
    return times.length ? Math.min(...times) : NaN;
};

// đơn chưa thanh toán từ những ngày trước: hỏi đơn đang mở của từng bàn đang phục vụ, cũ nhất lên đầu
export async function staleOrders(shopId) {
    const areas = await Areas.list(shopId, 'ACTIVE');
    const tables = (await Promise.all(areas.map(async area =>
        (await Tables.list(area.id, 'ACTIVE')).map(table => ({ ...table, areaName: area.name })))))
        .flat().filter(table => table.orderStatus === 'OCCUPIED');
    const today = new Date().setHours(0, 0, 0, 0);
    const open = await Promise.all(tables.map(async table => {
        try {
            const order = await Orders.current(table.id);
            return { table, order, startedAt: startedAt(order) };
        } catch {
            return null;
        }
    }));
    return open.filter(o => o && o.startedAt < today).sort((a, b) => a.startedAt - b.startedAt)
        .map(o => ({ ...o, date: isoDate(new Date(o.startedAt)) }));
}
