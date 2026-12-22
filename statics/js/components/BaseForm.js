import { BaseComponent } from "./BaseComponent.js";
import "./CustomInput.js";
import "./CustomButton.js";
import { escapeHTML } from "../utils/format.js";

export class BaseForm extends BaseComponent {
    formTitle = '';
    support = null; 
    fields = [];
    buttons = [{ text: 'Gửi', type: 'submit' }];

    render() {
        const inputs = this.fields.map(({ name, label, mode = 'text', placeholder = '', length = 6, required = false }) =>
            `<custom-input name="${name}" mode="${mode}" length="${length}" label="${escapeHTML(label)}" placeholder="${escapeHTML(placeholder)}" ${required ? 'required' : ''}></custom-input>`
        ).join('');

        const buttons = this.buttons.map(({ text, type = 'button', variant = 'agree', size = 'md', action = '', full = false, disabled = false }) =>
            `<custom-button text="${escapeHTML(text)}" type="${type}" variant="${variant}" size="${size}" data-action="${action}" ${full ? 'full' : ''} ${disabled ? 'disabled' : ''}></custom-button>`
        ).join('');

        const title = this.formTitle
            ? `<h2 class="text-xl font-bold text-left">${escapeHTML(this.formTitle)}</h2>`
            : '';

        let support = '';
        if (this.support) {
            const { text = '', linkText = '', subText = '', href = '#', action = '' } = this.support;
            const link = linkText
                ? `<a class="font-semibold text-app-agree underline" href="${escapeHTML(href)}" data-action="${escapeHTML(action)}">${escapeHTML(linkText)}</a>`
                : '';
            support = `<p class="text-sm text-left">${escapeHTML(text)} ${link} ${escapeHTML(subText)}</p>`;
        }

        this.innerHTML = `
        <form novalidate class="flex flex-col gap-3 p-5 bg-app-white shadow-md rounded-4xl">
            ${title}
            ${inputs}
            ${support}
            <div class="flex flex-wrap items-center gap-2 justify-center-safe">${buttons}</div>
        </form>
        `;
    }

    afterRender() {
        this.querySelector('form').addEventListener('submit', (e) => {
            e.preventDefault();
            if (!this.validate()) return;
            this.dispatchEvent(new CustomEvent('form-submit', { detail: this.values, bubbles: true }));
        });

        this.addEventListener('click', (e) => {
            const el = e.target.closest('[data-action]');
            const action = el?.dataset.action;
            if (!action || el.querySelector('button')?.disabled) return;
            if (el.matches('a')) e.preventDefault(); 
            this.dispatchEvent(new CustomEvent('form-action', { detail: action, bubbles: true }));
        });
    }

    input(name) {
        return this.querySelector(`custom-input[name="${name}"]`);
    }

    get values() {
        return Object.fromEntries(this.fields.map(f => [f.name, this.input(f.name).value]));
    }

    validate() {
        const values = this.values;
        let ok = true;
        for (const { name, label, required, check } of this.fields) {
            const error = required && !values[name].trim()
                ? `${label} không được để trống`
                : check?.(values[name], values) || '';
            this.input(name).setError(error);
            if (error) ok = false;
        }
        return ok;
    }

    set loading(on) {
        this.querySelectorAll('custom-button').forEach(b =>
        b.toggleAttribute('loading', on));
    }
}