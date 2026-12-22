import { BaseForm } from "../components/BaseForm.js";

class OtpForm extends BaseForm {
    formTitle = 'Kích hoạt tài khoản';
    buttons = [
        { text: 'KÍCH HOẠT', type: 'submit', full: true },
        { text: 'Gửi lại OTP', action: 'resend', variant: 'cancel', full: true },
    ];

    render() {
        // <otp-form email="a@b.com">: hiện email nhận mã
        const email = this.getAttribute('email') || '*****';
        this.fields = [{
            name: 'code', label: `Nhập mã OTP được gửi tới email ${email}`, mode: 'otp', length: 6,
            check: v => v.length === 6 ? '' : 'Vui lòng nhập đủ 6 số'
        }];
        super.render();
    }
}

customElements.define('otp-form', OtpForm);