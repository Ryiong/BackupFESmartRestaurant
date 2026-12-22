import { BaseComponent } from "./BaseComponent.js";
import { escapeHTML } from "../utils/format.js";
import { loadIcon } from "../utils/icon.js";

const VARIANTS = {
    default: 'text-primary-on-accent hover:bg-primary-surface aria-[current=page]:bg-primary-surface2 aria-[current=page]:text-primary-accent aria-[current=page]:font-bold',
    danger: 'justify-center bg-app-danger text-app-on-danger font-bold hover:bg-app-danger-ov',
};

class SidebarItem extends BaseComponent {
    static get observedAttributes() {
        return ['text', 'icon', 'active', 'disabled'];
    }

    attributeChangedCallback(name) {
        if (!this._rendered) return;
        if (name === 'text') this.syncText();
        else if (name === 'icon') this.renderIcon();
        else this.syncState();
    }

    render() {
        const href = this.getAttribute('href');
        const variant = VARIANTS[this.getAttribute('variant')] || VARIANTS.default;
        const classes = `flex items-center gap-3 w-full min-h-10 px-3 rounded-xl text-left cursor-pointer transition-colors group-data-collapsed/sidebar:justify-center group-data-collapsed/sidebar:px-0 disabled:opacity-40 disabled:pointer-events-none aria-disabled:opacity-40 aria-disabled:pointer-events-none ${variant}`;
        const content = `
            <span data-part="icon" aria-hidden="true" class="inline-flex shrink-0 size-5 text-current"></span>
            <span data-part="text" class="truncate text-xs text-current font-semibold font-[inherit] group-data-collapsed/sidebar:sr-only"></span>`;

        this.classList.add('block');
        this.innerHTML = href
            ? `<a href="${escapeHTML(href)}" class="${classes}">${content}</a>`
            : `<button type="button" class="${classes}">${content}</button>`;
    }

    afterRender() {
        this.control.addEventListener('click', () => {
            const action = this.getAttribute('action');
            if (action) this.dispatchEvent(new CustomEvent('sidebar-action', { detail: action, bubbles: true }));
        });
        this.syncText();
        this.syncState();
        this.renderIcon();
    }

    get control() {
        return this.firstElementChild;
    }

    syncText() {
        const text = this.getAttribute('text') || '';
        this.querySelector('[data-part="text"]').textContent = text;
        this.control.title = text;
    }

    syncState() {
        const disabled = this.hasAttribute('disabled');
        if (this.control.matches('button')) {
            this.control.disabled = disabled;
        } else {
            this.control.setAttribute('aria-disabled', String(disabled));
            this.control.tabIndex = disabled ? -1 : 0;
        }
        if (this.hasAttribute('active')) this.control.setAttribute('aria-current', 'page');
        else this.control.removeAttribute('aria-current');
    }

    async renderIcon() {
        const name = this.getAttribute('icon');
        const slot = this.querySelector('[data-part="icon"]');
        slot.innerHTML = (name && await loadIcon(name)) || await loadIcon('dot');
        const svg = slot.querySelector('svg');
        svg?.setAttribute('width', '100%');
        svg?.setAttribute('height', '100%');
    }
}

customElements.define('sidebar-item', SidebarItem);