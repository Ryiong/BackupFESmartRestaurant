// API công khai cho khách quét QR, không gửi token
import { request } from './HttpClient.js';

const SIZE = 100;
const totalPages = data => data?.totalPages ?? data?.page?.totalPages ?? 1;

export const QrMenuServices = {
    // product_page áp dụng cho mọi danh mục trong cùng một trang danh mục
    async menu(shopId) {
        const groups = [];
        for (let page = 0, pages = 1; page < pages; page++) {
            const load = productPage => request('GET', `/category/qr-menu/${shopId}`, {
                query: { category_page: page, category_size: SIZE, product_page: productPage, product_size: SIZE },
            });
            const first = await load(0);
            pages = totalPages(first);
            const list = first.content.map(c => ({ id: c.id, name: c.name, products: [...c.products.content] }));
            const more = Math.max(1, ...first.content.map(c => totalPages(c.products)));
            for (let productPage = 1; productPage < more; productPage++) {
                const next = await load(productPage);
                next.content.forEach(c => list.find(g => g.id === c.id)?.products.push(...c.products.content));
            }
            groups.push(...list);
        }
        return groups;
    },
    order: (tableId, itemRequests) => request('POST', '/order', { body: { tableId, itemRequests } }),
};
