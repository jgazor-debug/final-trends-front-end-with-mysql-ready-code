/* =============================================
   ADNU MART — app.js
   MySQL-ready architecture:
   - All data operations go through db.*() functions
   - These mirror what MySQL prepared statements would do
   - Replace the mock functions with fetch() calls to a PHP/Node backend
   ============================================= */

// ─────────────────────────────────────────────
// DATABASE LAYER (Mock — replace with API calls)
// In production, each function becomes a fetch()
// to a PHP endpoint using mysqli prepared statements.
// ─────────────────────────────────────────────
const db = (() => {

    // Simulated tables
    let products = [
        {
            id: 1,
            name: "Fresh Baked Cookies",
            category: "food",
            desc: "Assorted cookies sold per box. Perfect for study sessions!",
            seller_username: "@baker_guy",
            seller_email: "baker@gbox.adnu.edu.ph",
            phone: "09123456789",
            alt_email: "",
            created_at: new Date().toISOString()
        },
        {
            id: 2,
            name: "CS Tutoring Services",
            category: "services",
            desc: "HTML, CSS, JS help. I can help debug your code and explain concepts clearly.",
            seller_username: "@code_master",
            seller_email: "coder@gbox.adnu.edu.ph",
            phone: "",
            alt_email: "helpme@gmail.com",
            created_at: new Date().toISOString()
        },
        {
            id: 3,
            name: "Handmade Scrunchies",
            category: "retail",
            desc: "Cute handmade scrunchies in different colors and fabrics. ₱30 each.",
            seller_username: "@crafty_atenean",
            seller_email: "crafts@gbox.adnu.edu.ph",
            phone: "09987654321",
            alt_email: "",
            created_at: new Date().toISOString()
        }
    ];

    let reviews = [
        { id: 1, product_id: 1, rater_username: "@student1", stars: 5, comment: "These are amazing! Highly recommend.", created_at: new Date().toISOString() },
        { id: 2, product_id: 1, rater_username: "@hungry_freshman", stars: 4, comment: "A bit too sweet, but still good.", created_at: new Date().toISOString() },
        { id: 3, product_id: 3, rater_username: "@fashionista_adnu", stars: 5, comment: "Love the quality! Already ordered 3.", created_at: new Date().toISOString() }
    ];

    let nextProductId = 4;
    let nextReviewId = 4;

    return {
        // SELECT * FROM products
        getAllProducts() {
            return [...products];
        },

        // SELECT * FROM products WHERE id = ?
        getProductById(id) {
            return products.find(p => p.id === id) || null;
        },

        // SELECT * FROM products WHERE (name LIKE ? OR desc LIKE ?) AND category = ?
        searchProducts(term, category) {
            const t = term.toLowerCase();
            return products.filter(p => {
                const matchesText = !t || p.name.toLowerCase().includes(t) || p.desc.toLowerCase().includes(t);
                const matchesCat = category === 'all' || p.category === category;
                return matchesText && matchesCat;
            });
        },

        // SELECT * FROM reviews WHERE product_id = ?
        getReviewsByProductId(productId) {
            return reviews.filter(r => r.product_id === productId);
        },

        // SELECT AVG(stars) FROM reviews WHERE product_id = ?
        getAverageRating(productId) {
            const list = reviews.filter(r => r.product_id === productId);
            if (list.length === 0) return 0;
            return list.reduce((sum, r) => sum + r.stars, 0) / list.length;
        },

        // SELECT COUNT(*) FROM products
        countProducts() {
            return products.length;
        },

        // SELECT p.*, AVG(r.stars) as avg_rating FROM products p
        //   LEFT JOIN reviews r ON p.id = r.product_id
        //   GROUP BY p.id ORDER BY avg_rating DESC LIMIT 3
        getTopRatedProducts(limit = 3) {
            return [...products]
                .map(p => ({ ...p, avgRating: this.getAverageRating(p.id), reviewCount: reviews.filter(r => r.product_id === p.id).length }))
                .filter(p => p.reviewCount > 0)
                .sort((a, b) => b.avgRating - a.avgRating)
                .slice(0, limit);
        },

        // INSERT INTO products (name, category, desc, seller_username, seller_email, phone, alt_email)
        //   VALUES (?, ?, ?, ?, ?, ?, ?)
        insertProduct({ name, category, desc, seller_username, seller_email, phone, alt_email }) {
            const newProduct = {
                id: nextProductId++,
                name, category, desc,
                seller_username, seller_email,
                phone: phone || '',
                alt_email: alt_email || '',
                created_at: new Date().toISOString()
            };
            products.unshift(newProduct);
            return newProduct;
        },

        // INSERT INTO reviews (product_id, rater_username, stars, comment) VALUES (?, ?, ?, ?)
        insertReview({ product_id, rater_username, stars, comment }) {
            const newReview = {
                id: nextReviewId++,
                product_id, rater_username,
                stars: parseInt(stars),
                comment,
                created_at: new Date().toISOString()
            };
            reviews.push(newReview);
            return newReview;
        }
    };
})();


// ─────────────────────────────────────────────
// SESSION / CURRENT USER
// In production: managed via PHP $_SESSION
// ─────────────────────────────────────────────
let currentUser = {
    email: null,
    name: null,
    username: null
};


// ─────────────────────────────────────────────
// UTILITY HELPERS
// ─────────────────────────────────────────────
function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.style.borderLeftColor = isError ? 'var(--error)' : 'var(--success)';
    toast.classList.remove('hidden');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.add('hidden'), 3000);
}

function starsHtml(avgRating) {
    const filled = Math.round(avgRating);
    return '★'.repeat(filled) + '☆'.repeat(5 - filled);
}

function tagLabel(category) {
    const map = { food: '🍜 Food & Bev', services: '📚 Services', retail: '🛍️ Retail' };
    return map[category] || category.toUpperCase();
}

function navigateTo(targetId) {
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const activeLink = document.querySelector(`[data-target="${targetId}"]`);
    if (activeLink) activeLink.classList.add('active');

    document.querySelectorAll('.page-section').forEach(s => s.classList.add('hidden'));
    document.getElementById(targetId).classList.remove('hidden');

    if (targetId === 'homeSection') { updateStats(); renderRecommended(); }
    if (targetId === 'searchSection') renderSearch();
    if (targetId === 'reviewSection') renderReviews();
}
window.navigateTo = navigateTo; // expose globally


// ─────────────────────────────────────────────
// RENDER: PRODUCT CARD (Shared between Home & Search)
// ─────────────────────────────────────────────
function buildProductCard(product, prefix = 'card') {
    const avg = db.getAverageRating(product.id);
    const avgFmt = avg > 0 ? avg.toFixed(1) : null;
    const ratingHtml = avgFmt
        ? `<span class="card-rating">⭐ ${avgFmt}</span>`
        : '';
    const phoneHtml = product.phone ? `<p><strong>📞 Phone:</strong> ${product.phone}</p>` : '';
    const altEmailHtml = product.alt_email ? `<p><strong>📧 Alt Email:</strong> ${product.alt_email}</p>` : '';

    const card = document.createElement('div');
    card.className = 'product-card';
    card.dataset.productId = product.id;

    card.innerHTML = `
        <div class="card-top">
            <h4 class="card-name">${product.name}</h4>
            ${ratingHtml}
        </div>
        <span class="card-tag">${tagLabel(product.category)}</span>
        <p class="card-seller">Listed by <strong>${product.seller_username}</strong></p>

        <button id="${prefix}-buy-${product.id}" class="btn-primary" onclick="window.revealDesc(${product.id}, '${prefix}')">
            <span>View Details</span><span class="btn-arrow">→</span>
        </button>

        <div id="${prefix}-desc-${product.id}" class="product-details hidden">
            <p style="margin-bottom: 0.85rem;"><strong>About:</strong> ${product.desc}</p>
            <button id="${prefix}-contact-${product.id}" class="btn-secondary" onclick="window.revealContact(${product.id}, '${prefix}')">
                Contact Seller
            </button>
            <div id="${prefix}-seller-${product.id}" class="seller-box hidden">
                <p><strong>👤 Username:</strong> ${product.seller_username}</p>
                <p><strong>📬 Gbox:</strong> ${product.seller_email}</p>
                ${phoneHtml}
                ${altEmailHtml}
            </div>
        </div>
    `;
    return card;
}

window.revealDesc = function (id, prefix) {
    document.getElementById(`${prefix}-buy-${id}`).classList.add('hidden');
    document.getElementById(`${prefix}-desc-${id}`).classList.remove('hidden');
};
window.revealContact = function (id, prefix) {
    document.getElementById(`${prefix}-contact-${id}`).classList.add('hidden');
    document.getElementById(`${prefix}-seller-${id}`).classList.remove('hidden');
};


// ─────────────────────────────────────────────
// RENDER: HOME
// ─────────────────────────────────────────────
function updateStats() {
    document.getElementById('statListings').textContent = db.countProducts();
}

function renderRecommended() {
    const container = document.getElementById('recommendedFeed');
    container.innerHTML = '';
    const top = db.getTopRatedProducts(3);
    if (top.length === 0) {
        container.innerHTML = `<div class="empty-state"><span class="empty-state-icon">🌟</span><p>No rated products yet. Be the first to leave a review!</p></div>`;
        return;
    }
    top.forEach(p => container.appendChild(buildProductCard(p, 'rec')));
}


// ─────────────────────────────────────────────
// RENDER: SEARCH / BROWSE
// ─────────────────────────────────────────────
function renderSearch() {
    const container = document.getElementById('searchFeed');
    const term = document.getElementById('searchInput').value.trim();
    const category = document.getElementById('categoryFilter').value;
    const results = db.searchProducts(term, category);

    container.innerHTML = '';
    if (results.length === 0) {
        container.innerHTML = `<div class="empty-state"><span class="empty-state-icon">🔍</span><p>No listings match your search. Try a different keyword or category.</p></div>`;
        return;
    }
    results.forEach(p => container.appendChild(buildProductCard(p, 'srch')));
}


// ─────────────────────────────────────────────
// RENDER: REVIEWS
// ─────────────────────────────────────────────
function renderReviews() {
    const container = document.getElementById('reviewFeed');
    container.innerHTML = '';
    const allProducts = db.getAllProducts();

    allProducts.forEach(product => {
        const productReviews = db.getReviewsByProductId(product.id);
        const avg = db.getAverageRating(product.id);
        const avgLabel = productReviews.length > 0 ? `${avg.toFixed(1)} ⭐ (${productReviews.length} review${productReviews.length !== 1 ? 's' : ''})` : 'No ratings yet';

        let reviewsHtml = '';
        if (productReviews.length > 0) {
            reviewsHtml = productReviews.map(r => `
                <div class="review-item">
                    <div class="review-item-header">
                        <span class="review-rater">${r.rater_username}</span>
                        <span class="review-stars">${starsHtml(r.stars)} ${r.stars}/5</span>
                    </div>
                    <p class="review-comment">"${r.comment}"</p>
                </div>
            `).join('');
        } else {
            reviewsHtml = `<p style="font-size:0.82rem;color:var(--text-faint);padding:0.5rem 0;">Be the first to leave a review!</p>`;
        }

        const card = document.createElement('div');
        card.className = 'product-card';
        card.innerHTML = `
            <div class="card-top">
                <h4 class="card-name">${product.name}</h4>
            </div>
            <p class="card-seller">By <strong>${product.seller_username}</strong></p>
            <p style="font-size:0.83rem;color:var(--text-muted);"><strong>Avg. Rating:</strong> ${avgLabel}</p>

            <button class="btn-outline" onclick="window.toggleReviewPanel(${product.id})">💬 See Reviews &amp; Rate</button>

            <div id="reviewPanel-${product.id}" class="review-panel hidden">
                <div class="review-list" id="reviewList-${product.id}">${reviewsHtml}</div>

                <div class="write-review-form">
                    <p class="write-review-title">Leave a Review</p>
                    <select id="starSelect-${product.id}" class="form-select">
                        <option value="5">⭐⭐⭐⭐⭐ — Excellent</option>
                        <option value="4">⭐⭐⭐⭐ — Good</option>
                        <option value="3">⭐⭐⭐ — Average</option>
                        <option value="2">⭐⭐ — Poor</option>
                        <option value="1">⭐ — Terrible</option>
                    </select>
                    <textarea id="commentBox-${product.id}" class="form-input" placeholder="Write your feedback..." style="min-height:70px;padding-left:0.9rem;"></textarea>
                    <button class="btn-secondary" onclick="window.submitReview(${product.id})">Post Review</button>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

window.toggleReviewPanel = function (productId) {
    document.getElementById(`reviewPanel-${productId}`).classList.toggle('hidden');
};

window.submitReview = function (productId) {
    const stars = document.getElementById(`starSelect-${productId}`).value;
    const comment = document.getElementById(`commentBox-${productId}`).value.trim();

    if (!comment) { showToast('Please write a comment before posting.', true); return; }

    // db.insertReview() → In production: POST /api/reviews with prepared statement
    db.insertReview({
        product_id: productId,
        rater_username: currentUser.username,
        stars: parseInt(stars),
        comment: comment
    });

    showToast('Review posted! 🎉');
    renderReviews();
    document.getElementById(`reviewPanel-${productId}`).classList.remove('hidden');
};


// ─────────────────────────────────────────────
// DOM READY
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {

    // ── THEME TOGGLE ──────────────────────────
    // Persists preference in localStorage
    const themeToggleBtn = document.getElementById('themeToggleBtn');
    const themeIcon = document.getElementById('themeIcon');
    const themeLabel = document.getElementById('themeLabel');

    function applyTheme(theme) {
        if (theme === 'light') {
            document.body.setAttribute('data-theme', 'light');
            themeIcon.textContent = '🌙';
            themeLabel.textContent = 'Dark';
        } else {
            document.body.removeAttribute('data-theme');
            themeIcon.textContent = '☀️';
            themeLabel.textContent = 'Light';
        }
        localStorage.setItem('adnumart-theme', theme);
    }

    // Restore saved theme on load
    const savedTheme = localStorage.getItem('adnumart-theme') || 'dark';
    applyTheme(savedTheme);

    themeToggleBtn.addEventListener('click', () => {
        const current = document.body.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
        applyTheme(current === 'light' ? 'dark' : 'light');
    });
    // ──────────────────────────────────────────

    // Cache elements

    const loginSection = document.getElementById('loginSection');
    const profileSetupSection = document.getElementById('profileSetupSection');
    const userNav = document.getElementById('userNav');
    const siteFooter = document.getElementById('siteFooter');
    const loginForm = document.getElementById('loginForm');
    const profileForm = document.getElementById('profileForm');
    const emailInput = document.getElementById('emailInput');
    const errorMsg = document.getElementById('errorMsg');

    // Clear error on input change
    emailInput.addEventListener('input', () => errorMsg.classList.add('hidden'));

    // ── STEP 1: Email Verification ──
    // In production: POST /api/auth/verify with prepared statement:
    // SELECT id FROM users WHERE email = ? AND email LIKE '%@gbox.adnu.edu.ph'
    loginForm.addEventListener('submit', e => {
        e.preventDefault();
        const email = emailInput.value.trim().toLowerCase();
        if (email.endsWith('@gbox.adnu.edu.ph')) {
            currentUser.email = email;
            errorMsg.classList.add('hidden');
            loginSection.classList.add('hidden');
            profileSetupSection.classList.remove('hidden');
        } else {
            errorMsg.classList.remove('hidden');
        }
    });

    // ── STEP 2: Profile Setup ──
    // In production: INSERT INTO users (email, full_name, username) VALUES (?, ?, ?)
    //   ON DUPLICATE KEY UPDATE full_name = ?, username = ?
    profileForm.addEventListener('submit', e => {
        e.preventDefault();
        const name = document.getElementById('profileName').value.trim();
        let username = document.getElementById('profileUsername').value.trim();
        if (!name || !username) { showToast('Please fill in all fields.', true); return; }

        currentUser.name = name;
        currentUser.username = username.startsWith('@') ? username : '@' + username;

        // Update header
        const currentUserEl = document.getElementById('currentUser');
        const userAvatarEl = document.getElementById('userAvatar');
        const welcomeTextEl = document.getElementById('welcomeText');

        if (currentUserEl) currentUserEl.textContent = currentUser.username;
        if (userAvatarEl) userAvatarEl.textContent = currentUser.name.charAt(0).toUpperCase();
        if (welcomeTextEl) welcomeTextEl.textContent = `Welcome back, ${currentUser.name}! 👋`;

        profileSetupSection.classList.add('hidden');
        userNav.classList.remove('hidden');
        siteFooter.classList.remove('hidden');

        navigateTo('homeSection');
    });

    // ── Logout ──
    // In production: POST /api/auth/logout → session_destroy()
    document.getElementById('logoutBtn').addEventListener('click', () => {
        currentUser = { email: null, name: null, username: null };

        emailInput.value = '';
        document.getElementById('profileName').value = '';
        document.getElementById('profileUsername').value = '';

        userNav.classList.add('hidden');
        siteFooter.classList.add('hidden');
        document.querySelectorAll('.page-section').forEach(s => s.classList.add('hidden'));
        profileSetupSection.classList.add('hidden');
        loginSection.classList.remove('hidden');
    });

    // ── Navigation ──
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', e => {
            e.preventDefault();
            navigateTo(link.getAttribute('data-target'));
        });
    });

    // ── Search live filtering ──
    document.getElementById('searchInput').addEventListener('input', renderSearch);
    document.getElementById('categoryFilter').addEventListener('change', renderSearch);

    // ── Sell / Post Listing ──
    // In production: POST /api/products with prepared statement:
    // INSERT INTO products (name, category, description, seller_id, phone, alt_email) VALUES (?, ?, ?, ?, ?, ?)
    document.getElementById('postBtn').addEventListener('click', () => {
        const name = document.getElementById('productName').value.trim();
        const desc = document.getElementById('productDesc').value.trim();
        const category = document.getElementById('productCategory').value;
        const phone = document.getElementById('productPhone').value.trim();
        const altEmail = document.getElementById('productEmail').value.trim();

        if (!name || !desc) { showToast('Name and description are required.', true); return; }

        db.insertProduct({
            name, category, desc,
            seller_username: currentUser.username,
            seller_email: currentUser.email,
            phone,
            alt_email: altEmail
        });

        document.getElementById('productName').value = '';
        document.getElementById('productDesc').value = '';
        document.getElementById('productPhone').value = '';
        document.getElementById('productEmail').value = '';

        showToast('Listing posted successfully! 🚀');
        navigateTo('searchSection');
    });

});