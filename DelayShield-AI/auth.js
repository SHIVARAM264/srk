/* ======================================================
   DelayShield AI – Authentication Logic
   Client-side auth with localStorage (simulated backend)
   ====================================================== */

// ──────────────────────────────────────────────
// Password Hashing (simple hash for demo — in production use bcrypt on server)
// ──────────────────────────────────────────────
function simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32-bit int
    }
    // Add salt-like suffix for demo security
    return 'dshield_' + Math.abs(hash).toString(36) + '_' + str.length;
}

// ──────────────────────────────────────────────
// User Management (localStorage)
// ──────────────────────────────────────────────
function getUsers() {
    const data = localStorage.getItem('delayshield_users');
    return data ? JSON.parse(data) : [];
}

function saveUsers(users) {
    localStorage.setItem('delayshield_users', JSON.stringify(users));
}

function findUserByEmail(email) {
    return getUsers().find(u => u.email.toLowerCase() === email.toLowerCase());
}

// ──────────────────────────────────────────────
// Register
// ──────────────────────────────────────────────
function registerUser(name, email, phone, password) {
    const users = getUsers();

    // Check if email already exists
    if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
        return { success: false, message: 'An account with this email already exists.' };
    }

    // Create user object
    const user = {
        id: 'usr_' + Date.now().toString(36),
        name: name,
        email: email,
        phone: phone,
        passwordHash: simpleHash(password),
        createdAt: new Date().toISOString(),
        avatar: name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2),
    };

    users.push(user);
    saveUsers(users);

    return { success: true, user };
}

// ──────────────────────────────────────────────
// Login
// ──────────────────────────────────────────────
function loginUser(email, password) {
    const user = findUserByEmail(email);

    if (!user) {
        return { success: false, message: 'No account found with this email.' };
    }

    if (user.passwordHash !== simpleHash(password)) {
        // Rate limiting simulation
        const attempts = parseInt(sessionStorage.getItem('login_attempts') || '0') + 1;
        sessionStorage.setItem('login_attempts', attempts.toString());

        if (attempts >= 5) {
            return { success: false, message: 'Too many failed attempts. Please wait a moment.' };
        }

        return { success: false, message: 'Incorrect password. Please try again.' };
    }

    // Success — create session
    sessionStorage.setItem('login_attempts', '0');

    const session = {
        userId: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        avatar: user.avatar,
        token: 'jwt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2),
        loginAt: new Date().toISOString(),
    };

    localStorage.setItem('delayshield_session', JSON.stringify(session));

    return { success: true, session };
}

// ──────────────────────────────────────────────
// Logout
// ──────────────────────────────────────────────
function logoutUser() {
    localStorage.removeItem('delayshield_session');
}

// ──────────────────────────────────────────────
// Session Check
// ──────────────────────────────────────────────
function isLoggedIn() {
    const session = localStorage.getItem('delayshield_session');
    return !!session;
}

function getSession() {
    const data = localStorage.getItem('delayshield_session');
    return data ? JSON.parse(data) : null;
}

function requireAuth() {
    if (!isLoggedIn()) {
        window.location.href = 'login.html';
        return false;
    }
    return true;
}

// ──────────────────────────────────────────────
// Update Profile
// ──────────────────────────────────────────────
function updateProfile(name, phone) {
    const session = getSession();
    if (!session) return { success: false };

    const users = getUsers();
    const idx = users.findIndex(u => u.id === session.userId);
    if (idx === -1) return { success: false };

    users[idx].name = name;
    users[idx].phone = phone;
    users[idx].avatar = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    saveUsers(users);

    // Update session
    session.name = name;
    session.phone = phone;
    session.avatar = users[idx].avatar;
    localStorage.setItem('delayshield_session', JSON.stringify(session));

    return { success: true };
}

// ──────────────────────────────────────────────
// Validation Helpers
// ──────────────────────────────────────────────
function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getPasswordStrength(password) {
    let strength = 0;
    if (password.length >= 8) strength++;
    if (/[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^A-Za-z0-9]/.test(password)) strength++;
    return strength;
}

// ──────────────────────────────────────────────
// UI Helpers
// ──────────────────────────────────────────────
function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    document.getElementById('toastText').textContent = message;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 4000);
}

function showToastError(message) {
    const toast = document.getElementById('toastError');
    if (!toast) return;
    document.getElementById('toastErrorText').textContent = message;
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 4000);
}

function showFieldError(elementId, message) {
    const el = document.getElementById(elementId);
    if (el) el.textContent = message;
}

function clearErrors() {
    document.querySelectorAll('.field-error').forEach(el => el.textContent = '');
    const toast = document.getElementById('toast');
    const toastErr = document.getElementById('toastError');
    if (toast) toast.classList.add('hidden');
    if (toastErr) toastErr.classList.add('hidden');
}
