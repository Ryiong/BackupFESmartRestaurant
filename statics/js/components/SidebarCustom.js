import { BaseComponent } from "./BaseComponent.js";
import "./SidebarGroup.js";
import "./SidebarItem.js";
import { fillIcons } from "../utils/icon.js";

const STORAGE_KEY = 'sr:sidebar-collapsed';
const NARROW = '(max-width: 900px)';

class CustomSidebar extends BaseComponent {
    static get observedAttributes() {
        return ['collapsed'];
    }

    attributeChangedCallback() {
        if (this._rendered) this.syncState();
    }

    render() {
        const children = [...this.childNodes];

        this.classList.add('group/sidebar', 'flex', 'flex-col', 'shrink-0', 'h-dvh', 'gap-3', 'p-3',
            'w-54', 'data-collapsed:w-24', 'max-sm:data-collapsed:w-16', 'transition-[width]', 'duration-300', 'motion-reduce:transition-none',
            'bg-primary-accent', 'text-primary-on-accent');

        this.innerHTML = `
        <div data-part="header" class="flex flex-col gap-3 empty:hidden"></div>
        <nav data-part="body" aria-label="Điều hướng chính" class="flex flex-col gap-3 flex-1 min-h-0 overflow-y-auto overflow-x-hidden"></nav>
        <button type="button" data-part="toggle" class="self-end group-data-collapsed/sidebar:self-center p-2 rounded-lg cursor-pointer hover:bg-primary-surface">
            <span data-icon="collapse" aria-hidden="true" class="block size-5 text-inherit group-data-collapsed/sidebar:rotate-180"></span>
        </button>
        <div data-part="footer" class="flex flex-col gap-2 pt-3 border-t border-primary-on-tint empty:hidden"></div>
        `;

        children.forEach(node => {
            if (node.nodeType === Node.TEXT_NODE && !node.textContent.trim()) {
                return;
            }
            this.add(node, node.getAttribute?.('slot') || 'body');
        });
    }

    afterRender() {
        fillIcons(this);
        const narrow = matchMedia(NARROW);
        const fit = () => this.toggleAttribute('collapsed', narrow.matches || read() === '1');
        narrow.addEventListener('change', fit);
        fit();
        this.querySelector('[data-part="toggle"]').addEventListener('click', () => this.toggle());
        this.syncState();
    }

    add(node, part = 'body') {
        const target = this.querySelector(`[data-part="${part}"]`) || this.querySelector('[data-part="body"]');
        target.append(node);
    }

    toggle(force) {
        const collapsed = this.toggleAttribute('collapsed', force);
        write(collapsed ? '1' : '0');
        this.dispatchEvent(new CustomEvent('sidebar-toggle', { detail: collapsed, bubbles: true }));
    }

    syncState() {
        const collapsed = this.hasAttribute('collapsed');
        this.toggleAttribute('data-collapsed', collapsed);
        const button = this.querySelector('[data-part="toggle"]');
        button.setAttribute('aria-expanded', String(!collapsed));
        button.setAttribute('aria-label', collapsed ? 'Mở rộng thanh điều hướng' : 'Thu nhỏ thanh điều hướng');
    }
}

function read() {
    try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

function write(value) {
    try { localStorage.setItem(STORAGE_KEY, value); } catch {   }
}

customElements.define('custom-sidebar', CustomSidebar);