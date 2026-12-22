import { BaseComponent } from './BaseComponent.js';
import { ASSETS } from '../utils/format.js';
import { setArt } from '../utils/appearance.js';

const BADGES = {
    active: ['Hoạt động', 'bg-app-success text-app-on-success'],
    pending: ['Chờ duyệt', 'bg-primary-tint text-primary-on-tint'],
    rejected: ['Từ chối', 'bg-app-danger text-app-on-danger'],
    locked: ['Đã khoá', 'bg-app-danger text-app-on-danger'],
};

class PageLayout extends BaseComponent {
    static get observedAttributes() {
        return ['heading', 'shop-name', 'status'];
    }

    attributeChangedCallback() {
        if (this._rendered) this.syncHeader();
    }

    render() {
        const children = [...this.childNodes];
        this.classList.add('flex', 'flex-col', 'min-h-dvh');
        this.innerHTML = `
        <header class="sticky top-0 z-10 flex h-16 items-center justify-between gap-3 bg-app-white px-3 sm:px-6 shadow-sm">
            <p data-part="title" class="truncate font-bold text-primary-surface"></p>
            <div class="flex shrink-0 items-center gap-2">
                <button type="button" data-part="qr" hidden aria-label="QR chấm công" title="QR chấm công" class="flex cursor-pointer items-center gap-2 rounded-lg bg-primary-surface2 px-2.5 py-1.5 text-primary-accent hover:brightness-95">
                    <img src="${ASSETS}/qr.svg" alt="" class="size-4"><span class="hidden font-bold! text-inherit! sm:inline">QR chấm công</span>
                </button>
                <span data-part="badge" class="shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold uppercase"></span>
            </div>
        </header>
        <div data-part="content" class="flex flex-1 flex-col gap-4 p-3 sm:p-6"></div>`;
        this.querySelector('[data-part="content"]').append(...children);
    }

    afterRender() {
        this.querySelector('[data-part="qr"]').addEventListener('click',
            () => this.dispatchEvent(new CustomEvent('attendance-qr', { bubbles: true })));
        this.syncHeader();
    }

    // cùng file với hình ở status-panel, chưa có file thì dùng shop.svg
    badgeIcon(status) {
        const image = document.createElement('img');
        image.alt = '';
        image.className = 'size-3 shrink-0';
        image.onerror = () => {
            image.onerror = null;
            setArt(image, `${ASSETS}/shop.svg`);
        };
        setArt(image, `${ASSETS}/state-${status}.svg`);
        return image;
    }

    syncHeader() {
        const shop = this.getAttribute('shop-name');
        const heading = this.getAttribute('heading') || '';
        this.querySelector('[data-part="title"]').textContent = shop ? `${shop} / ${heading}` : heading;

        this.querySelector('[data-part="qr"]').hidden = !shop || this.getAttribute('status') !== 'active';

        const badge = this.querySelector('[data-part="badge"]');
        const [text, color] = BADGES[this.getAttribute('status')] ?? ['', ''];
        badge.hidden = !text;
        badge.className = `inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold uppercase ${color}`;
        if (text) badge.replaceChildren(this.badgeIcon(this.getAttribute('status')), text);
    }
}

customElements.define('page-layout', PageLayout);