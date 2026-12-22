import { BaseForm } from "../components/BaseForm.js";

class DemoForm extends BaseForm {
    formTitle = 'Đăng ký';
    support = { text: 'Đã có tài khoản?', linkText: 'Đăng nhập', subText: 'ngay', action: 'login' };
    fields = [
        { name: 'username', label: 'Tên người dùng', required: true },
        {
            name: 'email', label: 'Email', mode: 'email', required: true,
            check: v => /^\S+@\S+\.\S+$/.test(v) ? '' : 'Email không hợp lệ'
        },
        { name: 'password', label: 'Mật khẩu', mode: 'password', required: true },
        {
            name: 'confirm', label: 'Nhập lại mật khẩu', mode: 'password', required: true,
            check: (v, all) => v === all.password ? '' : 'Mật khẩu không khớp'
        },
        {
            name: 'otp', label: 'Mã xác thực', mode: 'otp', length: 6, required: true,
            check: v => v.length === 6 ? '' : 'Vui lòng nhập đủ 6 số'
        }
    ];
    buttons = [
        { text: 'Xác nhận', type: 'submit' },
        { text: 'Gửi lại mã', action: 'resend', variant: 'cancel' },
        { text: 'Không khả dụng', type: 'submit', disabled: true, full: true },
    ];
}

customElements.define('demo-form', DemoForm);