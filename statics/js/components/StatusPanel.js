import { BaseComponent } from './BaseComponent.js';
import './CustomButton.js';
import { ASSETS } from '../utils/format.js';
import { setArt } from '../utils/appearance.js';

const STATES = {
    loading: { title: 'Đang tải...', text: '', art: 'none' },
    error: { title: 'Không tải được dữ liệu', text: '' },
    none: {
        title: 'Chưa có cửa hàng nào',
        text: 'Hiện tại bạn chưa có cửa hàng nào. Hãy tạo cửa hàng ngay'
    },
    pending: {
        title: 'Đang chờ duyệt',
        text: 'Cửa hàng sẽ được đưa vào hoạt động và các tính năng sẽ được mở khoá sau khi quản trị viên phê duyệt cửa hàng',
        link: ['shop-settings', 'Xem thông tin cửa hàng'],
    },
    rejected: {
        title: 'Cửa hàng bị từ chối',
        text: 'Tất cả các chức năng không khả dụng. Vui lòng mở cài đặt cửa hàng để điều chỉnh thông tin theo lý do để quản trị viên xét duyệt lại',
        link: ['shop-settings', 'Chỉnh sửa thông tin cửa hàng'],
    },
    locked: {
        title: 'Cửa hàng đã bị khoá',
        text: 'Tất cả các chức năng không khả dụng. Vui lòng liên hệ quản trị viên',
        link: ['shop-settings', 'Xem thông tin cửa hàng'],
    },
    active: {
        title: 'Cửa hàng đang hoạt động',
        text: 'Mọi tính năng đã được mở khoá. Bắt đầu bằng việc sắp xếp bàn cho quán của bạn',
        link: ['tables', 'Đi đến điều phối bàn'],
    },
};

class StatusPanel extends BaseComponent {
    static get observedAttributes() {
        return ['status', 'reason'];
    }

    attributeChangedCallback() {
        if (this._rendered) this.update();
    }

    render() {
        this.classList.add('flex', 'flex-1', 'flex-col', 'items-center', 'justify-center', 'gap-3', 'text-center');
        this.innerHTML = `
        <div data-part="icon" class="empty:hidden"></div>
        <h2 data-part="title"></h2>
        <p data-part="text" class="max-w-3xl text-lg! text-primary-on-tint!"></p>
        <p data-part="reason" class="text-lg! text-primary-on-tint!"></p>
        <button type="button" data-part="link" class="font-bold text-primary-accent underline underline-offset-4 transition-transform duration-800 ease-bouncy hover:scale-105 cursor-pointer" hidden></button>
        <custom-button text="Tạo cửa hàng đầu tiên" variant="create"></custom-button>`;
    }

    afterRender() {
        this.querySelector('custom-button').addEventListener('click', () =>
            this.dispatchEvent(new CustomEvent('shop-create', { bubbles: true }))
        );
        this.querySelector('[data-part="link"]').addEventListener('click', e =>
            this.dispatchEvent(new CustomEvent('panel-link', { detail: e.currentTarget.dataset.target, bubbles: true }))
        );
        this.update();
    }

    update() {
        const status = this.getAttribute('status');
        const state = STATES[status] ?? STATES.loading;
        const reason = this.getAttribute('reason');
        const part = name => this.querySelector(`[data-part="${name}"]`);

        const art = state.art ?? (STATES[status] ? status : 'none');
        if (this.art !== art) {
            this.art = art;
            const image = document.createElement('img');
            image.alt = '';
            image.className = 'h-[min(14rem,30dvh)] max-w-full';
            image.onerror = () => {
                image.onerror = null;
                setArt(image, `${ASSETS}/shop.svg`);
            };
            setArt(image, `${ASSETS}/state-${art}.svg`);
            part('icon').replaceChildren(image);
        }
        part('title').textContent = state.title;
        part('text').textContent = status === 'error' ? reason ?? '' : state.text;
        part('reason').textContent = `Lý do: ${reason}`;
        part('reason').hidden = !reason || status === 'error';
        const link = part('link');
        link.hidden = !state.link;
        if (state.link) [link.dataset.target, link.textContent] = state.link;
        this.querySelector('custom-button').hidden = status !== 'none';
    }
}

customElements.define('status-panel', StatusPanel);