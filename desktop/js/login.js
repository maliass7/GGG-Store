document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');
    const emailInput = document.getElementById('email-input');
    const passwordInput = document.getElementById('password-input');
    const errorMessage = document.getElementById('error-message');
    const forgotPasswordLink = document.querySelector('.forgot-password-link');

    // Модальное окно восстановления пароля
    const recoveryModal = document.getElementById('recovery-modal');
    const forgotPasswordTrigger = document.getElementById('forgot-password-trigger');
    const closeRecoveryModal = document.getElementById('close-recovery-modal');
    const sendCodeBtn = document.getElementById('send-code-btn');
    const resetPasswordBtn = document.getElementById('reset-password-btn');
    const recoveryEmailInput = document.getElementById('recovery-email');
    const recoveryCodeInput = document.getElementById('recovery-code');
    const newPasswordInput = document.getElementById('new-password');
    const recoveryError = document.getElementById('recovery-error');
    const recoverySuccess = document.getElementById('recovery-success');
    const stepEmail = document.getElementById('step-email');
    const stepCode = document.getElementById('step-code');
    const themeToggleBtn = document.getElementById('theme-toggle');

    // Инициализация темы
    initializeTheme();

    function initializeTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        if (savedTheme === 'dark') {
            document.body.classList.add('dark-theme');
            updateThemeIcon(true);
        } else {
            document.body.classList.remove('dark-theme');
            updateThemeIcon(false);
        }
    }

    function updateThemeIcon(isDark) {
        if (!themeToggleBtn) return;
        const icon = themeToggleBtn.querySelector('i');
        if (isDark) {
            icon.classList.replace('fa-moon', 'fa-sun');
        } else {
            icon.classList.replace('fa-sun', 'fa-moon');
        }
    }

    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            const isDark = document.body.classList.toggle('dark-theme');
            localStorage.setItem('theme', isDark ? 'dark' : 'light');
            updateThemeIcon(isDark);
        });
    }

    if (forgotPasswordTrigger) {
        forgotPasswordTrigger.onclick = () => {
            recoveryModal.style.display = 'flex';
            resetRecoveryModal();
        };
    }

    if (closeRecoveryModal) {
        closeRecoveryModal.onclick = () => {
            recoveryModal.style.display = 'none';
        };
    }

    window.onclick = (e) => {
        if (e.target === recoveryModal) recoveryModal.style.display = 'none';
    };

    function resetRecoveryModal() {
        stepEmail.style.display = 'block';
        stepCode.style.display = 'none';
        recoveryError.style.display = 'none';
        recoverySuccess.style.display = 'none';
        recoveryEmailInput.value = '';
        recoveryCodeInput.value = '';
        newPasswordInput.value = '';
    }

    // Шаг 1: Отправка кода
    if (sendCodeBtn) {
        sendCodeBtn.onclick = async () => {
            const email = recoveryEmailInput.value.trim();
            if (!email) return;

            sendCodeBtn.disabled = true;
            sendCodeBtn.innerText = 'Отправка...';
            recoveryError.style.display = 'none';

            try {
                const res = await fetch(window.__API_URL__ + '/auth/forgot-password', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email })
                });

                if (res.ok) {
                    stepEmail.style.display = 'none';
                    stepCode.style.display = 'block';
                } else {
                    const data = await res.json();
                    recoveryError.innerText = data.message || 'Ошибка при отправке кода';
                    recoveryError.style.display = 'block';
                }
            } catch (err) {
                recoveryError.innerText = 'Ошибка сети';
                recoveryError.style.display = 'block';
            } finally {
                sendCodeBtn.disabled = false;
                sendCodeBtn.innerText = 'Отправить код';
            }
        };
    }

    // Шаг 2: Смена пароля
    if (resetPasswordBtn) {
        resetPasswordBtn.onclick = async () => {
            const email = recoveryEmailInput.value.trim();
            const code = recoveryCodeInput.value.trim();
            const newPassword = newPasswordInput.value;

            if (!code || !newPassword) return;

            resetPasswordBtn.disabled = true;
            resetPasswordBtn.innerText = 'Смена пароля...';
            recoveryError.style.display = 'none';

            try {
                const res = await fetch(window.__API_URL__ + '/auth/reset-password', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, code, newPassword })
                });

                if (res.ok) {
                    stepCode.style.display = 'none';
                    recoverySuccess.innerText = 'Пароль успешно изменен! Теперь вы можете войти.';
                    recoverySuccess.style.display = 'block';
                    setTimeout(() => { recoveryModal.style.display = 'none'; }, 3000);
                } else {
                    const data = await res.json();
                    recoveryError.innerText = data.message || 'Ошибка при смене пароля';
                    recoveryError.style.display = 'block';
                }
            } catch (err) {
                recoveryError.innerText = 'Ошибка сети';
                recoveryError.style.display = 'block';
            } finally {
                resetPasswordBtn.disabled = false;
                resetPasswordBtn.innerText = 'Сменить пароль';
            }
        };
    }

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault(); // Останавливаем перезагрузку страницы

            // Прячем старую ошибку перед новым запросом
            errorMessage.style.display = 'none';

            const loginValue = emailInput.value.trim();
            const passwordValue = passwordInput.value;

            // На самом деле, хоть в test.http и написано "username", 
            // исходный код бэкенда (LoginDto) ждет от нас поле "login"! 
            // Именно поэтому выдавалась ошибка 400 Bad Request.
            const payload = {
                login: loginValue,
                password: passwordValue
            };

            try {
                // Отправляем POST запрос на бэкенд (теперь порт 5000!)
                const response = await fetch(window.__API_URL__ + '/auth/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(payload)
                });

                if (response.ok) {
                    // Парсим ответ (обычно возвращается { access_token: "..." })
                    const data = await response.json();

                    // Сохраняем токен в localStorage (если ваш сервер его отдает)
                    const token = data.access_token || data.token;
                    if (token) {
                        localStorage.setItem('adminToken', token);
                    }

                    // При успешном входе редиректим на index.html
                    window.location.href = 'index.html';
                } else {
                    // Если статус 400 (Bad Request), 401 (Unauthorized) или 404 (Not Found)
                    errorMessage.innerText = 'Неверный логин (email) или пароль.';
                    errorMessage.style.display = 'block';
                }
            } catch (error) {
                // Ошибка сети (например, сервер не запущен)
                console.error('Ошибка авторизации:', error);
                errorMessage.innerText = 'Сервер недоступен. Проверьте подключение.';
                errorMessage.style.display = 'block';
            }
        });
    }
});
