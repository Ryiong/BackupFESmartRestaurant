import { http } from './HttpClient.js';
import { getShopId } from './ShopService.js';
import { HOST_AGENT_URL, PRINT_RULES } from '../config.js';

const read = k => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bỏ qua */ } };
const hostKey = id => `sr:hostDevice:${id}`;
const printerKey = id => `sr:printers:${id}`;

export const getHost = shopId => read(hostKey(shopId));
export const listPrinters = shopId => read(printerKey(shopId)) ?? [];

export async function registerHost(name) {
    const shopId = await getShopId();
    const host = await http('POST', `/host-device/${shopId}/register`, { name });
    if (getHost(shopId)?.id !== host.id) write(printerKey(shopId), []);
    write(hostKey(shopId), host);
    return host;
}

export async function signUpAgent({ id, token }) {
    let res;
    try {
        res = await fetch(`${HOST_AGENT_URL}/host-device/sign-up`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, hostId: id }),
        });
    } catch {
        throw new Error('Không gọi được chương trình máy chủ in. Hãy mở chương trình trên máy này rồi thử lại.');
    }
    if (!res.ok) throw new Error(`Chương trình máy chủ in từ chối (mã ${res.status})`);
}

export async function activateHost(hostId) {
    const shopId = await getShopId();
    const host = await http('PATCH', `/host-device/${hostId}`);
    write(hostKey(shopId), { ...getHost(shopId), ...host });
    return host;
}

export async function addPrinter(body) {
    const shopId = await getShopId();
    const p = await http('POST', `/printer/${shopId}`, body);
    write(printerKey(shopId), [...listPrinters(shopId), { ...p, areaId: body.printerAreaId }]);
    return p;
}

export async function removePrinter(id) {
    const shopId = await getShopId();
    await http('DELETE', `/printer/${id}`);
    write(printerKey(shopId), listPrinters(shopId).filter(p => String(p.id) !== String(id)));
}

export const testPrint = (printerId, printRuleId) =>
    http('POST', `/printer/${printerId}/test-print`, undefined, { query: { printRuleId } });

export async function printOrder(orderId, rule) {
    const shopId = await getShopId();
    await http('POST', `/order/${shopId}/receipt/${orderId}`, undefined, { query: { printRuleId: PRINT_RULES[rule].id } });
}
