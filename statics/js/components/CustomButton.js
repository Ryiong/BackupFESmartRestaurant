import { BaseComponent } from "./BaseComponent.js";
import { escapeHTML } from "../utils/format.js";
import { loadIcon } from "../utils/icon.js";

const SIZES = {
    sm: 'py-1.5 px-3 text-sm',
    md: 'py-2.5 px-5 text-base',
    lg: 'py-3.5 px-7 text-lg',
};

class CustomButton extends BaseComponent {
    static get observedAttributes() {
        return ['disabled', 'text', 'icon-size', 'size', 'full', 'icon', 'loading'];
    }


    attributeChangedCallback(name) {
        if (!this._rendered) return;
        if (name === 'text') {
            this.querySelector('.btn-text').textContent = this.getAttribute('text') || 'Submit';
        } else if (name === 'icon-size') {
            this.syncIconSize();
        } else {
            this.syncState();
        }
    }

    render() {
        const text = escapeHTML(this.getAttribute('text') || 'Submit');
        const variant = escapeHTML(this.getAttribute('variant') || 'agree');
        const type = escapeHTML(this.getAttribute('type') || 'button');
        const size = SIZES[this.getAttribute('size')] || SIZES.md;
        const iconHTML = this.getAttribute('icon')
            ? `<span class="btn-icon text-current" aria-hidden="true" style="display:inline-flex; flex-shrink:0; width:var(--icon-size, 20px); height:var(--icon-size, 20px);"></span>`
            : '';

        this.innerHTML = `
        <button type="${type}" class="flex justify-center items-center-safe gap-2 ${size} w-full rounded-full cursor-pointer transition-all duration-800 ease-bouncy hover:scale-101 active:scale-95 disabled:opacity-50 disabled:cursor-default disabled:pointer-events-none btn-${variant}"> 
            ${iconHTML}
            <span class="btn-text font-bold text-current">${text}</span>
        </button>
        `;
    }

    afterRender() {
        this.syncState();
        this.syncIconSize();
        this.renderIcon();
    }

    syncIconSize() {
        const size = (this.getAttribute('icon-size') || '').trim();
        if (!size) {
            this.style.removeProperty('--icon-size');
            return;
        }
        this.style.setProperty('--icon-size', /^\d+(\.\d+)?$/.test(size) ? `${size}px` : size);
    }

    syncState() {
        const full = this.hasAttribute('full');
        this.style.display = full ? 'block' : 'inline-block';
        this.style.width = full ? '100%' : '';

        const btn = this.querySelector('button');
        const isLoading = this.hasAttribute('loading');
        btn.disabled = isLoading || this.hasAttribute('disabled');
        btn.classList.toggle('is-loading', isLoading);
        btn.setAttribute('aria-busy', String(isLoading));
    }

    async renderIcon() {
        const slot = this.querySelector('.btn-icon');
        if (!slot) return;
        slot.innerHTML = await loadIcon(this.getAttribute('icon'));
        const svg = slot.querySelector('svg');
        svg?.setAttribute('width', '100%');
        svg?.setAttribute('height', '100%');
    }
}

customElements.define('custom-button', CustomButton);