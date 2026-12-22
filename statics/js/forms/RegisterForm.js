import { BaseForm } from "../components/BaseForm.js";

class RegisterForm extends BaseForm {
    formTitle = 'Đăng ký';
    fields = [
        { name: 'name', label: 'Tên người dùng', required: true },
        {
            name: 'email', label: 'Email', mode: 'email', required: true,
            check: v => /^\S+@\S+\.\S+$/.test(v.trim()) ? '' : 'Email không hợp lệ'
        },
        {
            name: 'phoneNumber', label: 'Số điện thoại', mode: 'tel', required: true,
            check: v => /^0\d{9}$/.test(v.trim()) ? '' : 'Số điện thoại gồm 10 số, bắt đầu bằng 0'
        },
        { name: 'password', label: 'Mật khẩu', mode: 'password', required: true },
    ];
    support = { text: 'Đã có tài khoản!', linkText: 'Đăng nhập', subText: 'ngay', action: 'login' };
    buttons = [
        { text: 'ĐĂNG KÝ', type: 'submit', full: true }
    ];
}

customElements.define('register-form', RegisterForm);