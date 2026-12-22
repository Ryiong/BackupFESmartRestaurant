import { BaseForm } from '../components/BaseForm.js';

class ReasonForm extends BaseForm {
    fields = [{ name: 'reason', label: 'Lý do', mode: 'textarea', required: true, placeholder: 'Chủ cửa hàng sẽ đọc được nội dung này' }];
    buttons = [
        { text: 'Xác nhận', type: 'submit', full: true },
        { text: 'Huỷ', variant: 'cancel', action: 'cancel', full: true },
    ];
    formTitle = 'Lý do';

    render() {
        this.classList.add('block');
        super.render();
    }

    open(title) {
        this.querySelector('h2').textContent = title;
        this.input('reason').value = '';
        this.input('reason').setError();
    }
}

customElements.define('reason-form', ReasonForm);
