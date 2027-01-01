import { authorized } from './HttpClient.js';

export async function all(path, query = {}) {
    const items = [];
    let page = 0, total = 1;
    while (page < total) {
        const data = await authorized('GET', path, { query: { ...query, page, size: 100 } });
        items.push(...data.content);
        total = data.totalPages ?? data.page?.totalPages ?? 1;
        page++;
    }
    return items;
}

const crud = (base, parent) => ({
    list: (parentId, status) => all(`${base}/${parent}/${parentId}`, status ? { status } : {}),
    create: (parentId, body) => authorized('POST', parent === 'area' ? `${base}/area/${parentId}` : `${base}/${parentId}`, { body }),
    update: (id, body) => authorized('PUT', `${base}/${id}`, { body }),
    remove: id => authorized('DELETE', `${base}/${id}`),
    activate: id => authorized('PATCH', `${base}/${id}/activate`),
});

export const Areas = crud('/area', 'shop');
export const Tables = crud('/tables', 'area');
export const Categories = crud('/category', 'shop');
export const Products = crud('/product', 'category');
export const Ingredients = crud('/ingredient', 'shop');

export const Documents = {
    list: shopId => all(`/inventory-document/shop/${shopId}`, { sort: 'createdAt,desc' }),
    get: id => authorized('GET', `/inventory-document/${id}`),
    create: (shopId, body) => authorized('POST', `/inventory-document/${shopId}`, { body }),
    approve: (shopId, id) => authorized('PUT', `/inventory-document/${shopId}/approve`, { body: { id } }),
    reject: (shopId, id, rejectReason) => authorized('PUT', `/inventory-document/${shopId}/reject`, { body: { id, rejectReason } }),
};

export const Recipes = {
    list: recipeId => authorized('GET', `/recipe-ingredients/${recipeId}`),
    create: (recipeId, body) => authorized('POST', `/recipe-ingredients/${recipeId}`, { body }),
    update: (recipeId, body) => authorized('PUT', `/recipe-ingredients/${recipeId}`, { body }),
    remove: (recipeId, ids) => authorized('DELETE', `/recipe-ingredients/${recipeId}`, { body: ids }),
};

export const Orders = {
    byDate: (shopId, date) => authorized('GET', `/order/${shopId}`, { query: { date } }),
    current: (tableId, options) => authorized('GET', `/order/table/${tableId}`, options),
    add: (shopId, tableId, itemRequests) => authorized('POST', `/order/${shopId}`, { body: { tableId, itemRequests } }),
    removeItems: (shopId, tableId, orderItemIds) => authorized('DELETE', `/order/${shopId}`, { body: { tableId, orderItemIds } }),
    pay: (shopId, orderId) => authorized('POST', `/order/${shopId}/payment/${orderId}`),
    move: (shopId, fromId, toId) => authorized('POST', `/order/${shopId}/move-table`, { query: { fromId, toId } }),
    merge: (shopId, fromId, toId) => authorized('POST', `/order/${shopId}/merge-table`, { query: { fromId, toId } }),
};
