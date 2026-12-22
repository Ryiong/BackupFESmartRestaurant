import { BaseComponent } from "./BaseComponent.js";
import { escapeHTML } from "../utils/format.js";


class SidebarGroup extends BaseComponent {
    render() {
        const children = [...this.children];
        const label = escapeHTML(this.getAttribute('label') || '');

        this.classList.add('flex', 'flex-col', 'gap-1');
        this.innerHTML = `
        ${label ? `<span class="text-xs font-bold uppercase text-primary-on-accent whitespace-nowrap group-data-collapsed/sidebar:text-center group-data-collapsed/sidebar:text-[0.65rem]">${label}</span>` : ''}
        <div data-part="items" class="flex flex-col gap-1"></div>
        `;
        this.querySelector('[data-part="items"]').append(...children);
    }

    add(item) {
        this.querySelector('[data-part="items"]').append(item);
    }
}

customElements.define('sidebar-group', SidebarGroup);