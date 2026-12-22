import { BaseComponent } from "./BaseComponent.js";

class AppModal extends BaseComponent {
    render() {
        const children = [...this.childNodes];
        this.innerHTML = `<dialog class="m-auto w-[min(28rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-4xl bg-transparent p-0 backdrop:bg-app-black/40 backdrop:backdrop-blur-sm open:animate-[sr-pop-in_.2s_ease-out]"></dialog>`;
        this.dialog.append(...children);
    }

    afterRender() {
        let outside = false;
        this.dialog.addEventListener('pointerdown', e => {
            outside = e.target === this.dialog;
        });
        this.dialog.addEventListener('click', e => {
            if (outside && e.target === this.dialog) {
                this.close();
            }
        });
        this.dialog.addEventListener('close', () => {
            this.dispatchEvent(new CustomEvent('modal-close'))
        });
    }

    get dialog() {
        return this.querySelector('dialog');
    }

    open() {
        if (!this.dialog.open) {
            this.dialog.showModal()
        }
    }

    close() {
        this.dialog.close();
    }
}

customElements.define('app-modal', AppModal);