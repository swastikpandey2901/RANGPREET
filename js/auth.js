import { AppState, openModal, closeModal } from './main.js';
import { 
    auth, db, doc, setDoc, getDoc,
    createUserWithEmailAndPassword, signInWithEmailAndPassword, 
    GoogleAuthProvider, signInWithPopup,
    signOut, onAuthStateChanged, updateProfile,
    sendEmailVerification, sendPasswordResetEmail
} from './firebase.js';

let authRole = 'Buyer'; // 'Buyer' or 'Artisan'
let authMode = 'login'; // 'login' or 'register'

export function initAuth() {
    onAuthStateChanged(auth, async (user) => {
        const btn = document.getElementById('loginBtn');
        const newBtn = btn.cloneNode(true);
        btn.parentNode.replaceChild(newBtn, btn);

        if (user) {
            // Force-reload to get fresh emailVerified status from Firebase servers
            try { await user.reload(); user = auth.currentUser; } catch(_) {}

            // Google users are always verified — email/pwd users must verify
            if (!user.emailVerified && user.providerData?.[0]?.providerId !== 'google.com') {
                signOut(auth);
                return;
            }

            let userData = {
                uid: user.uid,
                type: 'Buyer',
                name: user.displayName || 'User',
                avatar: user.photoURL || 'assets/artist_portrait.png',
                bio: ''
            };

            try {
                const userRef = doc(db, 'users', user.uid);
                const userSnap = await getDoc(userRef);
                
                if (userSnap.exists()) {
                    userData = { ...userData, ...userSnap.data() };
                } else {
                    userData.type = authRole;
                    userData.bio = authRole === 'Artisan' ? 'Artisan from MP' : '';
                    await setDoc(userRef, userData);
                }
            } catch (error) {
                console.warn("Firestore access blocked.", error);
            }

            localStorage.setItem('rangpreet_user', JSON.stringify(userData));

            // ── Super Admin: hardcoded email check on the live auth user ──
            const isAdmin = user.email === 'rangpreett@gmail.com';

            if (isAdmin) {
                newBtn.innerHTML = '<i class="ph-fill ph-crown"></i>';
                newBtn.title = 'God Panel';
                newBtn.onclick = () => { 
                    window.switchView('view-admin'); 
                    setTimeout(() => { if(window.openAdminPanel) window.openAdminPanel(); }, 50);
                };
                newBtn.style.background = '#6b1a1a';
            } else if (userData.type === 'Artisan') {
                newBtn.innerHTML = '<i class="ph-fill ph-storefront"></i>';
                newBtn.onclick = () => window.switchView('view-dashboard');
                newBtn.style.background = 'var(--secondary)';
            } else {
                newBtn.innerHTML = '<i class="ph ph-user"></i>';
                newBtn.onclick = () => window.switchView('view-dashboard');
                newBtn.style.background = 'var(--secondary)';
            }
            
            document.dispatchEvent(new CustomEvent('authChanged', { detail: { user: userData } }));
        } else {
            localStorage.removeItem('rangpreet_user');
            newBtn.innerHTML = AppState.lang === 'hi' ? 'लॉगिन' : 'Login';
            newBtn.style.background = 'var(--accent-blue)';
            newBtn.onclick = window.showAuthModal;
        }
    });
}

/* ══════════════════════════════════════════
   AUTH MODAL
══════════════════════════════════════════ */
window.showAuthModal = function() {
    const isHi = AppState.lang === 'hi';
    authRole = 'Buyer';
    authMode = 'login';

    const authHtml = `
        <div class="modal-card">
            <button class="close-modal" aria-label="Close" onclick="window.closeModal()"><i class="ph ph-x"></i></button>
            <div style="text-align:center; margin-bottom:24px;">
                <h2 style="font-family:var(--font-heading-en); color:var(--primary); font-size:2rem; margin-bottom:6px;">
                    ${isHi ? 'RANGप्रीत में आपका स्वागत है' : 'Welcome to RANGप्रीत'}
                </h2>
                <div id="authErrorMsg" style="font-size:0.88rem; margin-top:8px;"></div>
            </div>

            <!-- Role Tabs -->
            <div class="auth-tabs" style="margin-bottom:20px;">
                <div class="auth-tab active" id="tab-Buyer" onclick="window.switchAuthTab('Buyer')">
                    ${isHi ? 'मैं एक खरीदार हूँ' : 'I am a Buyer'}
                </div>
                <div class="auth-tab" id="tab-Artisan" onclick="window.switchAuthTab('Artisan')">
                    ${isHi ? 'मैं एक कारीगर हूँ' : 'I am an Artisan'}
                </div>
            </div>

            <div class="auth-form active">
                <!-- Name (register only) -->
                <div class="input-group" id="nameGroup" style="display:none;">
                    <label>${isHi ? 'पूरा नाम' : 'Full Name'}</label>
                    <input type="text" id="authName" class="auth-input" placeholder="Your Name">
                </div>

                <div class="input-group">
                    <label>${isHi ? 'ईमेल पता' : 'Email Address'}</label>
                    <input type="email" id="authEmail" class="auth-input" placeholder="name@example.com">
                </div>

                <!-- Password (hidden in forgot-password mode) -->
                <div class="input-group" id="pwdGroup">
                    <label>${isHi ? 'पासवर्ड' : 'Password'}</label>
                    <input type="password" id="authPwd" class="auth-input" placeholder="••••••••">
                </div>

                <button class="primary-btn" id="authActionBtn" style="width:100%; margin-top:10px;" onclick="window.processEmailAuth()">
                    ${isHi ? 'लॉगिन' : 'Login'}
                </button>

                <!-- Forgot Password link -->
                <div id="forgotRow" style="text-align:right; margin-top:10px;">
                    <a href="#" onclick="window.showForgotPassword()" 
                       style="font-size:0.82rem; color:var(--primary); text-decoration:none; font-weight:600;">
                        ${isHi ? 'पासवर्ड भूल गए?' : 'Forgot Password?'}
                    </a>
                </div>

                <div style="display:flex; align-items:center; margin:18px 0;">
                    <hr style="flex:1; border:none; border-top:1px solid #ddd;">
                    <span style="padding:0 10px; color:#888; font-size:0.85rem;">OR</span>
                    <hr style="flex:1; border:none; border-top:1px solid #ddd;">
                </div>

                <button class="secondary-btn" id="googleAuthBtn" 
                        style="width:100%; display:flex; justify-content:center; align-items:center; gap:8px;"
                        onclick="window.processGoogleAuth()">
                    <i class="ph-fill ph-google-logo" style="color:#DB4437; font-size:1.2rem;"></i>
                    <span>${isHi ? 'Google के साथ जारी रखें' : 'Continue with Google'}</span>
                </button>

                <div style="text-align:center; margin-top:18px; font-size:0.85rem; color:var(--text-muted);">
                    <a href="#" id="authToggleLink" onclick="window.toggleAuthMode()" 
                       style="color:var(--primary); font-weight:600; text-decoration:none;">
                        ${isHi ? 'नया खाता बनाएँ' : 'Create new account'}
                    </a>
                </div>
            </div>
        </div>
    `;

    openModal(authHtml);
};

/* ══════════════════════════════════════════
   FORGOT PASSWORD UI
══════════════════════════════════════════ */
window.showForgotPassword = function() {
    const isHi = AppState.lang === 'hi';

    // Switch modal to forgot-password mode
    document.getElementById('pwdGroup').style.display     = 'none';
    document.getElementById('nameGroup').style.display    = 'none';
    document.getElementById('forgotRow').style.display    = 'none';
    document.getElementById('googleAuthBtn').closest('div')?.previousElementSibling?.remove?.(); // hide OR divider area if needed
    document.getElementById('googleAuthBtn').style.display = 'none';
    document.getElementById('authToggleLink').parentElement.style.display = 'none';

    const btn = document.getElementById('authActionBtn');
    btn.textContent = isHi ? 'रीसेट लिंक भेजें' : 'Send Reset Link';
    btn.onclick = window.sendPasswordReset;

    const err = document.getElementById('authErrorMsg');
    err.style.color = 'var(--text-muted)';
    err.textContent = isHi
        ? 'अपना ईमेल दर्ज करें — हम आपको पासवर्ड रीसेट लिंक भेजेंगे।'
        : 'Enter your email — we\'ll send you a password reset link.';

    // Add a back-to-login link
    const backDiv = document.createElement('div');
    backDiv.style.cssText = 'text-align:center; margin-top:12px; font-size:0.85rem;';
    backDiv.innerHTML = `<a href="#" onclick="window.closeModal(); setTimeout(window.showAuthModal, 100);"
        style="color:var(--primary); font-weight:600; text-decoration:none;">
        ← ${isHi ? 'लॉगिन पर वापस जाएं' : 'Back to Login'}
    </a>`;
    btn.parentElement.appendChild(backDiv);
};

/* ══════════════════════════════════════════
   SEND RESET EMAIL
══════════════════════════════════════════ */
window.sendPasswordReset = async function() {
    const email = document.getElementById('authEmail').value.trim();
    const err   = document.getElementById('authErrorMsg');
    const btn   = document.getElementById('authActionBtn');

    if (!email) {
        err.style.color = 'red';
        err.textContent = 'Please enter your email address.';
        return;
    }

    try {
        btn.disabled = true;
        btn.textContent = 'Sending...';
        // continueUrl sends user back to the app after resetting password
        const actionSettings = { url: window.location.origin + '/index.html', handleCodeInApp: false };
        await sendPasswordResetEmail(auth, email, actionSettings);
        err.style.color = '#2E5A3E';
        err.innerHTML = `✅ Reset link sent to <b>${email}</b>!<br>
            <span style="font-size:0.82rem;color:var(--text-muted);">
                Check inbox &amp; spam — after resetting, you'll be redirected back here to login.
            </span>`;
        btn.textContent = 'Sent ✓';
    } catch (e) {
        err.style.color = 'red';
        err.textContent = e.message.replace('Firebase: ', '');
        btn.disabled = false;
        btn.textContent = 'Send Reset Link';
    }
};

/* ══════════════════════════════════════════
   TAB + MODE SWITCHING
══════════════════════════════════════════ */
window.switchAuthTab = function(type) {
    authRole = type;
    document.getElementById('tab-Buyer').classList.remove('active');
    document.getElementById('tab-Artisan').classList.remove('active');
    document.getElementById('tab-' + type).classList.add('active');
};

window.toggleAuthMode = function() {
    const isHi = AppState.lang === 'hi';
    const nameGroup  = document.getElementById('nameGroup');
    const actionBtn  = document.getElementById('authActionBtn');
    const toggleLink = document.getElementById('authToggleLink');
    const forgotRow  = document.getElementById('forgotRow');

    if (authMode === 'login') {
        authMode = 'register';
        nameGroup.style.display  = 'block';
        if (forgotRow) forgotRow.style.display = 'none';
        actionBtn.textContent    = isHi ? 'साइन अप करें' : 'Sign Up';
        actionBtn.onclick        = window.processEmailAuth;
        toggleLink.textContent   = isHi ? 'लॉगिन पर वापस जाएं' : 'Back to Login';
    } else {
        authMode = 'login';
        nameGroup.style.display  = 'none';
        if (forgotRow) forgotRow.style.display = 'block';
        actionBtn.textContent    = isHi ? 'लॉगिन' : 'Login';
        actionBtn.onclick        = window.processEmailAuth;
        toggleLink.textContent   = isHi ? 'नया खाता बनाएँ' : 'Create new account';
    }
};

/* ══════════════════════════════════════════
   EMAIL AUTH (Login / Register)
══════════════════════════════════════════ */
window.processEmailAuth = async function() {
    const email = document.getElementById('authEmail').value.trim();
    const pwd   = document.getElementById('authPwd').value;
    const err   = document.getElementById('authErrorMsg');
    const btn   = document.getElementById('authActionBtn');
    err.textContent = '';
    err.style.color = 'red';

    if (!email || !pwd) {
        err.textContent = 'Please fill all fields.';
        return;
    }

    try {
        btn.disabled = true;

        if (authMode === 'login') {
            const cred = await signInWithEmailAndPassword(auth, email, pwd);

            // Force reload to get the latest emailVerified status from Firebase servers
            // (the cached token might still say false even after clicking the link)
            await cred.user.reload();
            const freshUser = auth.currentUser;

            if (!freshUser.emailVerified) {
                // ── Old unverified account — resend verification ──
                const actionSettings = { url: window.location.origin + '/index.html', handleCodeInApp: false };
                await sendEmailVerification(freshUser, actionSettings);
                await signOut(auth);

                err.style.color = '#b45309'; // amber warning
                err.innerHTML = `
                    <b>⚠️ Email not verified!</b><br>
                    We just resent a verification link to <b>${email}</b>.<br>
                    Check your inbox <em>(and spam)</em>, click the link — you'll be brought back here to log in.<br><br>
                    <span style="font-size:0.8rem; color:var(--text-muted);">
                        Didn't receive it? Try logging in again to resend.
                    </span>`;
                btn.disabled = false;
                return;
            }

            closeModal();

        } else {
            // Register
            const name = document.getElementById('authName').value.trim()
                         || (authRole === 'Artisan' ? 'New Artisan' : 'New Buyer');
            const cred = await createUserWithEmailAndPassword(auth, email, pwd);
            await updateProfile(cred.user, { displayName: name });

            // continueUrl brings the user back to the app after clicking the link
            const actionSettings = { url: window.location.origin + '/index.html', handleCodeInApp: false };
            await sendEmailVerification(cred.user, actionSettings);
            await signOut(auth);

            btn.disabled = false;
            btn.textContent = 'Login';
            btn.onclick = window.processEmailAuth;

            // Show success — do NOT call toggleAuthMode() as it clears the message
            authMode = 'login'; // reset mode so next click logs in

            // Hide register-only fields
            const nameG = document.getElementById('nameGroup');
            const fRow  = document.getElementById('forgotRow');
            const tLink = document.getElementById('authToggleLink');
            if (nameG) nameG.style.display = 'none';
            if (fRow)  fRow.style.display  = 'block';
            if (tLink) tLink.textContent   = 'Create new account';

            err.style.color = '#2E5A3E';
            err.innerHTML = `
                ✅ <b>Account created!</b><br>
                A verification link was sent to <b>${email}</b>.<br>
                <span style="font-size:0.83rem;color:var(--text-muted);">
                    Check inbox &amp; spam, click the link, then log in here.
                </span>`;
        }

    } catch (e) {
        let msg = e.message.replace('Firebase: ', '');
        // Make common errors friendlier
        if (msg.includes('user-not-found') || msg.includes('wrong-password') || msg.includes('invalid-credential')) {
            msg = 'Incorrect email or password. Please try again.';
        } else if (msg.includes('email-already-in-use')) {
            msg = 'An account with this email already exists. Try logging in instead.';
        } else if (msg.includes('weak-password')) {
            msg = 'Password must be at least 6 characters.';
        }
        err.style.color = 'red';
        err.textContent = msg;
        btn.disabled = false;
    }
};

/* ══════════════════════════════════════════
   GOOGLE AUTH
══════════════════════════════════════════ */
window.processGoogleAuth = async function() {
    const err = document.getElementById('authErrorMsg');
    const btn = document.getElementById('googleAuthBtn');
    if (err) err.textContent = '';

    try {
        if (btn) btn.disabled = true;
        const provider = new GoogleAuthProvider();
        await signInWithPopup(auth, provider);
        closeModal();
    } catch (e) {
        if (err) {
            err.style.color = 'red';
            err.textContent = e.message.replace('Firebase: ', '');
        }
        if (btn) btn.disabled = false;
    }
};

/* ══════════════════════════════════════════
   LOGOUT
══════════════════════════════════════════ */
window.logout = function() {
    signOut(auth).then(() => {
        window.switchView('view-home');
    });
};

setTimeout(initAuth, 200);
