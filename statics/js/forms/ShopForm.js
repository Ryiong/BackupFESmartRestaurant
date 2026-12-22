import { BaseForm } from '../components/BaseForm.js';

const PHONE = /^0\d{9}$/;

class ShopForm extends BaseForm {
    fields = [
        { name: 'name', label: 'Tên cửa hàng', required: true },
        { name: 'address', label: 'Địa chỉ' },
        {
            name: 'phoneNumber', label: 'Số điện thoại', mode: 'tel',
            check: v => !v.trim() || PHONE.test(v.trim()) ? '' : 'Số điện thoại gồm 10 số, bắt đầu bằng 0'
        },
        { name: 'openTime', label: 'Giờ mở cửa', mode: 'time' },
        { name: 'closeTime', label: 'Giờ đóng cửa', mode: 'time' },
    ];

    render() {
        const edit = this.getAttribute('mode') === 'edit';
        this.formTitle = edit ? '' : 'Tạo cửa hàng';
        this.buttons = edit
            ? [
                { text: 'Lưu thay đổi', type: 'submit', full: true },
            ]
            : [
                { text: 'Tạo cửa hàng', type: 'submit', full: true },
                { text: 'Huỷ', variant: 'cancel', action: 'cancel', full: true },
            ];
        this.classList.add('block', 'w-full', 'max-w-md');
        super.render();
    }

    get data() {
        return Object.fromEntries(Object.entries(this.values).map(([k, v]) => [k, v.trim() || null]));
    }

    fill(shop = {}) {
        this.fields.forEach(({ name, mode }) => {
            const value = shop[name] ?? '';
            this.input(name).value = mode === 'time' ? value.slice(0, 5) : value;
            this.input(name).setError();
        });
    }
}

customElements.define('shop-form', ShopForm);