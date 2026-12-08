import { http } from './HttpClient.js';
import { getShopId } from './ShopService.js';

const TYPES = ['DAILY_ORDER_STATISTICS', 'DAILY_ATTENDANCE_STATISTICS', 'DAILY_SELLING_PRODUCTS_RANKING',
    'ORDER_ITEM_CANCELLATION_REPORT', 'DAILY_INGREDIENT_CONSUMPTION', 'LOW_STOCK_INGREDIENTS', 'DAILY_SHOP_REVENUE_RANKING'];

/** POST /dashboard/overview/{shopId} -> { LOẠI: dữ liệu } */
export async function getReports(date) {
    const shopId = await getShopId();
    const list = await http('POST', `/dashboard/overview/${shopId}`, { types: TYPES, fromDate: date, toDate: date });
    return Object.fromEntries((list ?? []).map(r => [r.type, r.t]));
}
