/* ============================================================
   ShopEasy — Login & Register (JWT-powered)
   With live validation + password strength meter
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

    /* ============================================================
       VALIDATION RULES
       ============================================================ */
    const RULES = {
        name: {
            test: v => /^[A-Za-z][A-Za-z\s]{1,49}$/.test(v.trim()),
            message: 'Name must contain only letters and spaces (no numbers or symbols)'
        },
        email: {
            test: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
            message: 'Please enter a valid email (e.g., you@example.com)'
        },
        password: {
            checks: [
                { id: 'length',  test: v => v.length >= 8,          label: 'At least 8 characters' },
                { id: 'upper',   test: v => /[A-Z]/.test(v),        label: 'One uppercase letter (A–Z)' },
                { id: 'lower',   test: v => /[a-z]/.test(v),        label: 'One lowercase letter (a–z)' },
                { id: 'number',  test: v => /[0-9]/.test(v),        label: 'One number (0–9)' },
                { id: 'special', test: v => /[^A-Za-z0-9]/.test(v), label: 'One special character (!@#$…)' }
            ]
        }
    };

    function validateName(v)     { return RULES.name.test(v); }
    function validateEmail(v)    { return RULES.email.test(v); }
    function validatePassword(v) {
        return RULES.password.checks.every(c => c.test(v));
    }

    /* ============================================================
       PASSWORD STRENGTH METER
       ============================================================ */
    function renderPasswordMeter(inputEl, meterEl) {
        const val = inputEl.value;
        const passed = RULES.password.checks.filter(c => c.test(val)).length;
        const total = RULES.password.checks.length;

        let strength = 'empty';
        let label = '';
        let color = '';

        if (val.length === 0)        { strength = 'empty'; label = '';              color = '#e5e5e5'; }
        else if (passed <= 2)        { strength = 'weak';  label = 'Weak';          color = '#ef4444'; }
        else if (passed === 3)       { strength = 'fair';  label = 'Fair';          color = '#f59e0b'; }
        else if (passed === 4)       { strength = 'good';  label = 'Strong';        color = '#10b981'; }
        else                         { strength = 'strong';label = 'Very Strong';   color = '#059669'; }

        const pct = val.length === 0 ? 0 : (passed / total) * 100;

        // Build rule list
        let rulesHtml = '';
        RULES.password.checks.forEach(c => {
            const ok = c.test(val);
            rulesHtml +=
                '<div class="pw-rule ' + (ok ? 'ok' : '') + '">' +
                    '<span class="pw-rule-icon">' + (ok ? '✓' : '○') + '</span>' +
                    '<span>' + c.label + '</span>' +
                '</div>';
        });

        meterEl.innerHTML =
            '<div class="pw-bar">' +
                '<div class="pw-bar-fill" style="width:' + pct + '%;background:' + color + ';"></div>' +
            '</div>' +
            (label ? '<div class="pw-label" style="color:' + color + ';">' + label + '</div>' : '') +
            '<div class="pw-rules">' + rulesHtml + '</div>';
    }

    /* ============================================================
       INLINE FIELD ERROR
       ============================================================ */
    function showFieldError(inputEl, msg) {
        inputEl.classList.add('input-error');
        inputEl.classList.remove('input-ok');
        const group = inputEl.closest('.form-group');
        if (!group) return;
        let err = group.querySelector('.field-error');
        if (!err) {
            err = document.createElement('div');
            err.className = 'field-error';
            group.appendChild(err);
        }
        err.textContent = msg;
        err.style.display = 'block';
    }

    function clearFieldError(inputEl) {
        inputEl.classList.remove('input-error');
        inputEl.classList.add('input-ok');
        const group = inputEl.closest('.form-group');
        if (!group) return;
        const err = group.querySelector('.field-error');
        if (err) err.style.display = 'none';
    }

    /* ============================================================
       REGISTER FORM
       ============================================================ */
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        if (Auth.isLogged()) {
            window.location.href = 'index.html';
            return;
        }

        const nameInput    = document.getElementById('name');
        const emailInput   = document.getElementById('email');
        const passInput    = document.getElementById('password');
        const confirmInput = document.getElementById('confirm');
        const submitBtn    = registerForm.querySelector('button[type="submit"]');

        // Inject password meter container after the password input
        let meterEl = document.getElementById('passwordMeter');
        if (!meterEl) {
            meterEl = document.createElement('div');
            meterEl.id = 'passwordMeter';
            meterEl.className = 'password-meter';
            passInput.closest('.form-group').appendChild(meterEl);
        }

        // Live validation
        nameInput.addEventListener('input', () => {
            if (validateName(nameInput.value)) clearFieldError(nameInput);
            else showFieldError(nameInput, RULES.name.message);
            updateSubmitState();
        });

        emailInput.addEventListener('input', () => {
            if (validateEmail(emailInput.value)) clearFieldError(emailInput);
            else showFieldError(emailInput, RULES.email.message);
            updateSubmitState();
        });

        passInput.addEventListener('input', () => {
            renderPasswordMeter(passInput, meterEl);
            if (validatePassword(passInput.value)) clearFieldError(passInput);
            else showFieldError(passInput, 'Password does not meet all requirements');
            if (confirmInput.value) checkConfirm();
            updateSubmitState();
        });

        confirmInput.addEventListener('input', checkConfirm);

        function checkConfirm() {
            if (confirmInput.value === passInput.value && passInput.value.length > 0) {
                clearFieldError(confirmInput);
            } else {
                showFieldError(confirmInput, 'Passwords do not match');
            }
            updateSubmitState();
        }

        function updateSubmitState() {
            const valid =
                validateName(nameInput.value) &&
                validateEmail(emailInput.value) &&
                validatePassword(passInput.value) &&
                confirmInput.value === passInput.value &&
                confirmInput.value.length > 0;
            submitBtn.disabled = !valid;
        }

        // Initial state
        updateSubmitState();

        // Submit
        registerForm.addEventListener('submit', async e => {
            e.preventDefault();

            const name    = nameInput.value.trim();
            const email   = emailInput.value.trim();
            const pass    = passInput.value;
            const confirm = confirmInput.value;

            // Re-validate
            if (!validateName(name))     { showError(RULES.name.message); return; }
            if (!validateEmail(email))   { showError(RULES.email.message); return; }
            if (!validatePassword(pass)) { showError('Password does not meet all requirements.'); return; }
            if (pass !== confirm)        { showError('Passwords do not match.'); return; }

            submitBtn.disabled = true;
            submitBtn.textContent = 'Creating account...';
            clearError();

            const result = await Auth.register(name, email, pass);

            if (!result.ok) {
                showError(result.error || 'Registration failed. Please try again.');
                submitBtn.disabled = false;
                submitBtn.textContent = 'Create Account';
                return;
            }

            toast('Account created! Welcome to ShopEasy');
            setTimeout(() => { window.location.href = 'index.html'; }, 500);
        });
    }

    /* ============================================================
       LOGIN FORM
       ============================================================ */
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        if (Auth.isLogged()) {
            const user = Auth.current();
            window.location.href = user.role === 'admin' ? 'admin/index.html' : 'index.html';
            return;
        }

        const loginEmailInput = document.getElementById('email');
        const loginPassInput  = document.getElementById('password');
        const loginSubmitBtn  = loginForm.querySelector('button[type="submit"]');

        loginEmailInput.addEventListener('input', () => {
            if (validateEmail(loginEmailInput.value)) clearFieldError(loginEmailInput);
            else showFieldError(loginEmailInput, RULES.email.message);
            updateLoginState();
        });

        loginPassInput.addEventListener('input', () => {
            if (loginPassInput.value.length > 0) clearFieldError(loginPassInput);
            updateLoginState();
        });

        function updateLoginState() {
            const valid = validateEmail(loginEmailInput.value) && loginPassInput.value.length > 0;
            loginSubmitBtn.disabled = !valid;
        }
        updateLoginState();

        loginForm.addEventListener('submit', async e => {
            e.preventDefault();
            const email = loginEmailInput.value.trim();
            const password = loginPassInput.value;

            if (!validateEmail(email)) {
                showError(RULES.email.message);
                return;
            }

            loginSubmitBtn.disabled = true;
            loginSubmitBtn.textContent = 'Logging in...';
            clearError();

            const result = await Auth.login(email, password);

            if (!result.ok) {
                showError(result.error || 'Login failed. Please try again.');
                loginSubmitBtn.disabled = false;
                loginSubmitBtn.textContent = 'Log In';
                return;
            }

            toast(`Welcome back, ${result.user.name}!`);
            setTimeout(() => {
                if (result.user.role === 'admin') {
                    window.location.href = 'admin/index.html';
                } else {
                    const ref = document.referrer;
                    if (ref.includes('checkout.html')) window.location.href = 'checkout.html';
                    else window.location.href = 'index.html';
                }
            }, 500);
        });
    }

    /* ============================================================
       HELPERS
       ============================================================ */
    function showError(msg) {
        const box = document.getElementById('errorBox');
        if (!box) return;
        box.innerHTML = `<div class="alert alert-error">${escapeHtml(msg)}</div>`;
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function clearError() {
        const box = document.getElementById('errorBox');
        if (box) box.innerHTML = '';
    }
});