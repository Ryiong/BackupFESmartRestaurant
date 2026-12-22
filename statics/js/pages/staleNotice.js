import { button, esc } from './ui.js';

const dayMonth = ms => {
    const d = new Date(ms);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

// cảnh báo đơn từ ngày trước chưa thanh toán; shownDate là ngày đang xem ở trang Đơn hàng (nếu có)
export function staleNotice(stale, shownDate = '') {
    if (!stale.length) return '';
    const where = stale.slice(0, 3).map(o => `${esc(o.table.name)} (${dayMonth(o.startedAt)})`).join(', ') + (stale.length > 3 ? '…' : '');
    const oldest = stale[0].date;
    return `
    <div role="alert" class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-app-danger bg-app-danger/15 px-4 py-3 text-sm">
        <p class="min-w-0 flex-1"><b>${stale.length} đơn từ ngày trước chưa được thanh toán.</b> ${where}. Hãy thanh toán hoặc xử lý để bàn được trả lại.</p>
        ${oldest !== shownDate ? button('Xem đơn cũ nhất', 'stale', { id: oldest, tone: 'danger' }) : ''}
    </div>`;
}
