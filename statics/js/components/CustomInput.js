import { BaseComponent } from './BaseComponent.js'
import { escapeHTML, ASSETS } from '../utils/format.js';

let uid = 0;

class CustomInput extends BaseComponent {
    get mode() {
        return this.getAttribute('mode') || 'text'; // text | password | otp | ...
    }

    get value() {
        if (this.mode === 'otp') {
            return Array.from(this.querySelectorAll('.otp-box'))
                .map(input => input.value)
                .join('');
        }
        return this.querySelector('input, textarea')?.value || '';
    }

    set value(val) {
        const str = String(val ?? '');
        if (this.mode === 'otp') {
            this.querySelectorAll('.otp-box').forEach((box, i) => box.value = str[i] || '');
        } else {
            const input = this.querySelector('input, textarea');
            if (input) input.value = str;
        }
    }

    render() {
        const mode = this.mode;
        const label = escapeHTML(this.getAttribute('label') || '');
        const placeholder = escapeHTML(this.getAttribute('placeholder') || '');
        const length = Number(this.getAttribute('length')) || 6;
        
        const inputId = `custom-input-${++uid}`;
        const isRequired = this.hasAttribute('required');
        const required = isRequired ? 'aria-required="true"' : '';
        const star = isRequired ? ' <span class="text-app-danger" aria-hidden="true">*</span>' : '';

        let controlHTML = '';

        if (mode === 'password') {
            controlHTML = `
            <div class="relative flex items-center">
                <input id="${inputId}" ${required} class="w-full pr-10" type="password" placeholder="${placeholder}" />
                <button id="${inputId}-toggle" type="button" class="visibility-btn absolute right-2.5 bg-transparent border-none cursor-pointer" aria-label="Hiển thị mật khẩu">
                    <img class="visibility-icon w-5 h-5" src="${ASSETS}/eye-show.svg" alt="">
                </button>
            </div>
            `;
        } else if (mode === 'otp') {
            const boxes = Array.from({ length }, (_, i) =>
                `<input ${i === 0 ? `id="${inputId}" autocomplete="one-time-code"` : ''} ${required} class="otp-box w-10 h-12 text-center text-xl font-bold" type="text" inputmode="numeric" maxlength="1" aria-label="Số thứ ${i + 1}">`
            ).join('');
            controlHTML = `<div class="flex gap-2 justify-center">${boxes}</div>`;
        } else if (mode === 'textarea') {
            controlHTML = `<textarea id="${inputId}" ${required} rows="4" maxlength="500" class="w-full" placeholder="${placeholder}"></textarea>`;
        } else {
            controlHTML = `<input id="${inputId}" ${required} class="w-full" type="${escapeHTML(mode)}" placeholder="${placeholder}" />`;
        }

        this.innerHTML = `
        <div class="input-group">
            ${label ? `<label for="${inputId}" class="text-sm text-app-black">${label}${star}</label>` : ''}
            ${controlHTML}
            <span class="input-error text-app-danger font-semibold" aria-live="polite"></span>
        </div>
        `;
    }

    afterRender() {
        if (this.mode === 'password') this.setupPassword();
        if (this.mode === 'otp') this.setupOtp();
    }

    setupPassword() {
        const input = this.querySelector('input');
        const button = this.querySelector('.visibility-btn');
        const icon = this.querySelector('.visibility-icon');

        button.addEventListener('click', () => {
            const isHidden = input.type === 'password';
            input.type = isHidden ? 'text' : 'password';
            icon.src = `${ASSETS}/${isHidden ? 'eye-hidden' : 'eye-show'}.svg`;
            button.setAttribute('aria-label', isHidden ? 'Ẩn mật khẩu' : 'Hiển thị mật khẩu');
        });
    }

    setupOtp() {
        const boxes = this.querySelectorAll('.otp-box');
        const last = boxes.length - 1;

        const emitIfComplete = () => {
            if (this.value.length === boxes.length) {
                this.dispatchEvent(new CustomEvent('otp-complete', { detail: this.value, bubbles: true }));
            }
        };

        const fill = (text, start) => {
            const digits = text.replace(/\D/g, '');
            if (!digits) return;
            const from = digits.length >= boxes.length ? 0 : start;
            const chunk = digits.slice(0, boxes.length - from);
            [...chunk].forEach((d, i) => boxes[from + i].value = d);
            boxes[Math.min(from + chunk.length, last)].focus();
            emitIfComplete();
        };

        boxes.forEach((box, idx) => {
            box.addEventListener('focus', () => box.select());

            box.addEventListener('input', () => {
                if (box.value.length > 1) {
                    const text = box.value;
                    box.value = '';
                    fill(text, idx);
                    return;
                }
                box.value = box.value.replace(/\D/g, '');
                if (!box.value) return;
                if (idx < last) boxes[idx + 1].focus();
                emitIfComplete();
            });

            box.addEventListener('keydown', (e) => {
                if (e.key === 'Backspace' && !box.value && idx > 0) {
                    e.preventDefault();
                    boxes[idx - 1].value = '';
                    boxes[idx - 1].focus();
                }
                if (e.key === 'ArrowLeft' && idx > 0) {
                    e.preventDefault();
                    boxes[idx - 1].focus();
                }
                if (e.key === 'ArrowRight' && idx < last) {
                    e.preventDefault();
                    boxes[idx + 1].focus();
                }
            });

            box.addEventListener('paste', (e) => {
                e.preventDefault();
                fill(e.clipboardData.getData('text'), idx);
            });
        });
    }

    setError(msg = '') {
        this.querySelector('.input-group').classList.toggle('has-error', Boolean(msg));
        this.querySelector('.input-error').textContent = msg;
    }
}

customElements.define('custom-input', CustomInput);