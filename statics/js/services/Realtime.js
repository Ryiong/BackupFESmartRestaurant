import { Client } from '@stomp/stompjs';
import { refresh, session } from './HttpClient.js';
import { RequestCache } from './RequestCache.js';

/**
 * Nghe sự kiện của cửa hàng qua WebSocket, thay cho việc hỏi lại liên tục.
 * Phát trên window:
 *  - 'shop-changed': dữ liệu đơn/bàn đã đổi (cả khi vừa nối lại), detail = { payment }, nơi nghe tự gọi API
 *  - 'print-failed': đơn đã lưu nhưng chưa in được, detail = { orderId, printRuleId, message }
 */
const URL = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

let client = null;
// loại sự kiện -> nhóm dữ liệu đã giữ phải tải lại
const STALE = {
    ORDERS: ['orders'],
    PAYMENT: ['orders', 'stock', 'today'],
    STAFF: ['staff'],
    STOCK: ['stock'],
};

let shopId = null;
let timer = null;
let payment = false;
let ready = Promise.resolve();

// nhiều sự kiện dồn dập chỉ tải lại một lần
function changed(paid, groups = []) {
    payment ||= paid;
    // xoá dữ liệu cũ ngay, không đợi hết thời gian gom
    RequestCache.invalidate(groups);
    clearTimeout(timer);
    timer = setTimeout(() => {
        dispatchEvent(new CustomEvent('shop-changed', { detail: { payment } }));
        payment = false;
    }, 300);
}

export const Realtime = {
    get connected() {
        return Boolean(client?.connected);
    },

    // xong khi đã đăng ký nghe (hoặc chờ quá lâu); tải dữ liệu sau đó thì không lọt mất thay đổi nào
    watch(id) {
        if (id === shopId) return ready;
        this.stop();
        shopId = id;
        const startedAt = Date.now();
        let joined = false;
        let done;
        ready = new Promise(resolve => {
            done = resolve;
            setTimeout(resolve, 1500);
        });
        const own = new Client({
            brokerURL: URL,
            reconnectDelay: 5000,
            // mỗi lần nối (lại) lấy access token mới nhất
            beforeConnect: async () => {
                if (expired(session.accessToken)) await refresh().catch(() => {});
                own.connectHeaders = { Authorization: `Bearer ${session.accessToken}` };
            },
            onConnect: () => {
                own.subscribe(`/shop/${id}`, frame => {
                    const event = JSON.parse(frame.body);
                    if (event.type === 'PRINT_FAILED') dispatchEvent(new CustomEvent('print-failed', { detail: event }));
                    else changed(event.type === 'PAYMENT', STALE[event.type] ?? []);
                });
                RequestCache.live = true;
                // bù những thay đổi trong lúc mất kết nối; nối ngay lần đầu thì dữ liệu vừa tải xong, không cần
                if (joined || Date.now() - startedAt > 1500) changed(true);
                joined = true;
                done();
            },
            onWebSocketClose: () => {
                // kết nối cũ đóng muộn sau khi đã đổi quán thì bỏ qua
                if (client === own) RequestCache.live = false;
            },
        });
        client = own;
        own.activate();
        return ready;
    },

    stop() {
        clearTimeout(timer);
        client?.deactivate();
        client = null;
        shopId = null;
        RequestCache.live = false;
    },
};

function expired(token) {
    try {
        const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        return payload.exp * 1000 < Date.now() + 30000;
    } catch {
        return true;
    }
}
