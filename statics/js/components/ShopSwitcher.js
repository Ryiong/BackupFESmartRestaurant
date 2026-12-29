import { BaseComponent } from './BaseComponent.js';
import { escapeHTML } from '../utils/format.js';
import { fillIcons, loadIcon } from '../utils/icon.js';

const ITEM = 'flex w-full shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-left text-app-black cursor-pointer outline-none hover:bg-app-agree hover:text-app-white focus:bg-app-agree focus:text-app-white';

const BADGES = { pending: 'Chờ duyệt', rejected: 'Từ chối', locked: 'Đã khoá' };

const badge = shop => BADGES[shop.status === 'PENDING' && shop.statusReason ? 'rejected' : shop.status?.toLowerCase()] ?? '';

class ShopSwitcher extends BaseComponent {
    shops = [];
    selectedId = null;

    render() {
        this.classList.add('block', 'relative');
        this.innerHTML = `
        <button type="button" data-part="trigger" aria-expanded="false" class="flex w-full items-center gap-2 rounded-xl bg-primary-surface px-3 py-2 text-left cursor-pointer text-primary-on-accent transition-all hover:scale-95 active:scale-90 duration-800 ease-bouncy">
            <span data-part="icon" aria-hidden="true" class="text-app-white inline-flex size-7 shrink-0"></span>
            <span class="min-w-0 flex-1 text-current group-data-collapsed/sidebar:hidden">
                <span data-part="name" class="block truncate font-bold text-xs text-current"></span>
                <span data-part="address" class="block truncate text-[0.65rem] text-current"></span>
            </span>
            <span data-icon="chevron" aria-hidden="true" class="size-5 shrink-0 text-inherit"></span>
        </button>
        <div data-part="popup" role="menu" aria-label="Đổi cửa hàng" hidden class="absolute left-0 top-full z-50 mt-1.5 w-60 origin-top-left animate-[sr-pop-in_.16s_ease-out] rounded-xl border border-app-black/10 bg-app-white/85 p-1.5 shadow-2xl backdrop-blur-xl group-data-collapsed/sidebar:left-full group-data-collapsed/sidebar:top-0 group-data-collapsed/sidebar:mt-0 group-data-collapsed/sidebar:ml-4">
            <button type="button" role="menuitem" data-part="create" class="${ITEM}">
                <span aria-hidden="true" class="w-4 shrink-0 text-center text-sm! text-current!">+</span>
                <span class="text-sm! text-current!">Thêm cửa hàng mới</span>
            </button>
            <div data-part="group" role="group" aria-label="Cửa hàng của bạn">
                <div role="separator" class="mx-2 my-1 h-px bg-app-black/10"></div>
                <p class="px-2 py-1 text-[0.65rem]! font-semibold text-primary-on-tint!">Cửa hàng của bạn</p>
                <div data-part="list" class="flex max-h-60 flex-col overflow-y-auto"></div>
            </div>
        </div>
        `;
    }

    afterRender() {
        fillIcons(this);
        this.part('trigger').setAttribute('aria-haspopup', 'menu');
        this.part('trigger').addEventListener('click', () => this.toggle());
        this.part('create').addEventListener('click', () => this.emit('shop-create'));
        this.part('list').addEventListener('click', e => {
            const option = e.target.closest('[data-id]');
            if (option) this.emit('shop-select', Number(option.dataset.id));
        });
        this.onOutside = e => { if (!this.contains(e.target)) this.toggle(false); };
        this.addEventListener('keydown', e => {
            const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
            if (step) {
                e.preventDefault();
                if (this.part('popup').hidden) {
                    this.toggle(true);
                }
                const items = [...this.part('popup').querySelectorAll('button')];
                const index = items.indexOf(document.activeElement);
                const next = index < 0 ? (step > 0 ? 0 : items.length - 1) : (index + step + items.length) % items.length;
                items[next].focus();
            }
            if (e.key === 'Escape') {
                this.toggle(false);
                this.part('trigger').focus();
            }
        });
        loadIcon('shop').then(svg => {
            this.part('icon').innerHTML = svg;
            const icon = this.part('icon').querySelector('svg');
            icon?.setAttribute('width', '100%');
            icon?.setAttribute('height', '100%');
        });
        this.setShops(this.shops, this.selectedId);
    }

    disconnectedCallback() {
        document.removeEventListener('click', this.onOutside);
    }

    part(name) {
        return this.querySelector(`[data-part="${name}"]`);
    }

    toggle(open = this.part('popup').hidden) {
        this.part('popup').hidden = !open;
        this.part('trigger').setAttribute('aria-expanded', String(open));
        document[open ? 'addEventListener' : 'removeEventListener']('click', this.onOutside);
    }

    emit(name, detail) {
        this.toggle(false);
        this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
    }

    disableCreate() {
        this.part('create').hidden = true;
        this.part('create').style.display = 'none';
    }

    setShops(shops = [], selectedId = null) {
        this.shops = shops;
        this.selectedId = selectedId;
        const selected = shops.find(s => s.id === selectedId);
        const name = selected?.name ?? 'Chưa có cửa hàng';

        this.part('name').textContent = name;
        this.part('address').textContent = selected?.address || 'Địa chỉ quán ăn';
        this.part('trigger').title = name;
        this.part('group').hidden = !shops.length;
        this.part('list').innerHTML = shops.map(shop => `
        <button type="button" role="menuitemradio" data-id="${Number(shop.id)}" aria-checked="${shop.id === selectedId}" class="${ITEM}">
            <span aria-hidden="true" class="w-4 shrink-0 text-center text-current!">
                ${shop.id === selectedId ? '✓' : ''}
            </span>
            <span class="min-w-0 flex-1 truncate text-sm! text-current!">
                ${escapeHTML(shop.name)}
            </span>
            <span class="shrink-0 text-[0.65rem]! text-current! opacity-60">
                ${badge(shop)}
            </span>
        </button>
        `).join('');
    }
}

customElements.define('shop-switcher', ShopSwitcher);