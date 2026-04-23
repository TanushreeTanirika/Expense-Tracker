const authForm = document.getElementById('auth-form');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const authTitle = document.getElementById('auth-title');
const authSubtitle = document.getElementById('auth-subtitle');
const btnText = document.getElementById('btn-text');
const toggleText = document.getElementById('toggle-text');
const errorMsg = document.getElementById('error-msg');
const authToggle = document.querySelector('.auth-toggle');

let isLoginMode = true;
const API_URL = '/api';

// Redirect to dashboard if already logged in
if (localStorage.getItem('token')) {
    window.location.href = 'index.html';
}

authToggle.addEventListener('click', () => {
    isLoginMode = !isLoginMode;
    errorMsg.innerText = '';
    
    if (isLoginMode) {
        authTitle.innerText = 'Welcome Back';
        authSubtitle.innerText = 'Login to manage your finances';
        btnText.innerText = 'Login';
        toggleText.innerText = "Don't have an account? Register here.";
    } else {
        authTitle.innerText = 'Create Account';
        authSubtitle.innerText = 'Start tracking your expenses securely';
        btnText.innerText = 'Register';
        toggleText.innerText = "Already have an account? Login here.";
    }
});

authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorMsg.innerText = '';
    
    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();
    
    if (!username || !password) {
        errorMsg.innerText = 'Please enter both username and password.';
        return;
    }

    const endpoint = isLoginMode ? '/login' : '/register';
    
    try {
        const res = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        
        const data = await res.json();
        
        if (!res.ok) {
            throw new Error(data.message || 'Authentication failed');
        }
        
        if (isLoginMode) {
            localStorage.setItem('token', data.token);
            localStorage.setItem('username', data.username);
            window.location.href = 'index.html';
        } else {
            // Auto login after register
            const loginRes = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const loginData = await loginRes.json();
            
            if (loginRes.ok) {
                localStorage.setItem('token', loginData.token);
                localStorage.setItem('username', loginData.username);
                window.location.href = 'index.html';
            } else {
                errorMsg.innerText = "Registered, but failed to auto-login.";
            }
        }
    } catch (error) {
        errorMsg.innerText = error.message;
    }
});
