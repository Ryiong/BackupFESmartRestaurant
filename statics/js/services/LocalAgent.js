/**
 * Đường dẫn và định dạng dữ liệu của print local app.
 */
import { Client } from '@stomp/stompjs';
import { authorized } from './HttpClient.js';

const AGENT_URL = 'http://127.0.0.1:9999';
const WS_URL = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
const WAIT = 10000;

const offline = () => new Error('Không gọi được chương trình máy chủ in. Hãy mở chương trình trên máy này rồi thử lại.');

async function call(path, options = {}) {
    const response = await fetch(`${AGENT_URL}${path}`, { signal: AbortSignal.timeout(5000), ...options })
        .catch(() => { throw offline(); });
    if (!response.ok) {
        throw new Error(`Chương trình máy chủ in từ chối (mã ${response.status})`);
    }
}

// local app gửi {id, command, t: [tên máy in]}; vẫn nhận cả mảng trần hoặc bọc trong data / payload
function printerNames(body) {
    const data = JSON.parse(body);
    const list = [data, data?.t, data?.data, data?.payload].find(Array.isArray);
    if (!list) {
        throw new Error('Chương trình máy chủ in trả về dữ liệu không đúng định dạng');
    }
    return list.map(p => typeof p === 'string' ? p : p?.systemName ?? p?.name).filter(Boolean);
}

let queue = Promise.resolve();

export const LocalAgent = {
    // Gửi data host-device để local app ghi lại file props, rồi kích hoạt nếu đang chờ
    async connect(host) {
        await call('/host-device/sign-up', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: host.token, hostId: host.id }),
        });
        if (host.status === 'READY') return host;
        const activated = await authorized('PATCH', `/host-device/${host.id}`);
        return { ...host, ...activated, status: activated?.status ?? 'READY' };
    },

    // Đảm bảo lấy dữ liệu của shop cuối cùng khi đổi shop liên tục
    sync(shopId, isCurrent) {
        queue = queue.then(async () => {
            if (!isCurrent()) return;
            const host = await authorized('GET', `/host-device/${shopId}`);
            if (isCurrent()) {
                await this.connect(host);
            }
        }).catch(error => {
            // chưa đăng ký máy chủ, không có quyền, hoặc máy này không chạy local app: bỏ qua
            console.warn('Không đồng bộ được máy chủ in:', error.message);
        });
        return queue;
    },

    // nhờ BE gửi lệnh GET_PRINTERS tới local app rồi nghe trả lời ở /host/{id}/printers
    printers(host, shopId) {
        return new Promise((resolve, reject) => {
            const client = new Client({
                brokerURL: WS_URL,
                reconnectDelay: 0,
                connectHeaders: { Authorization: `Bearer ${host.token}` },
            });
            const timer = setTimeout(() => finish(reject, new Error('Chương trình máy chủ in không gửi danh sách máy in')), WAIT);
            function finish(done, value) {
                clearTimeout(timer);
                client.deactivate();
                done(value);
            }
            client.onConnect = () => {
                client.subscribe(`/host/${host.id}/printers`, frame => {
                    try {
                        finish(resolve, printerNames(frame.body));
                    } catch (error) {
                        finish(reject, error);
                    }
                });
                // Chờ đăng ký tránh lọt mess
                setTimeout(() => authorized('GET', `/printer/host/${shopId}`).catch(error => finish(reject, error)), 300);
            };
            client.onStompError = client.onWebSocketClose = () => finish(reject, new Error('Không kết nối được tới máy chủ để nhận danh sách máy in'));
            client.activate();
        });
    },
};
