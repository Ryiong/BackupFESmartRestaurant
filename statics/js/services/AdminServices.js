import { authorized } from './HttpClient.js';

const PAGE_SIZE = 100;

export const AdminServices = {
    async getShops() {
        const shops = [];
        let page = 0, total = 1;
        while (page < total) {
            const data = await authorized('GET', '/shop', { query: { page, size: PAGE_SIZE, sort: 'id,desc' } });
            shops.push(...data.content);
            total = data.totalPages ?? data.page?.totalPages ?? 1;
            page++;
        }
        return shops;
    },
    getShop(id) {
        return authorized('GET', `/shop/${id}`);
    },
    approveShop(id) {
        return authorized('PATCH', `/shop/${id}/approve`);
    },
    rejectShop(id, reason) {
        return authorized('PATCH', `/shop/${id}/reject`, { body: { reason } });
    },
    lockShop(id, reason) {
        return authorized('PATCH', `/shop/${id}/lock`, { body: { reason } });
    },
    unlockShop(id) {
        return authorized('PATCH', `/shop/${id}/unlock`);
    },
};
