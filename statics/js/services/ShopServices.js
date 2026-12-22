import { authorized } from './HttpClient.js';

export const ShopServices = {
    getMine() {
        return authorized('GET', '/shop/me');
    },
    
    create(data) {
        return authorized('POST', '/shop', { body: data });
    },
    update(id, data) {
        return authorized('PUT', `/shop/${id}`, { body: data });
    },
};