const db = {
    init: () => {
        if (!localStorage.getItem('debtors')) {
            localStorage.setItem('debtors', JSON.stringify([]));
        }
        if (!localStorage.getItem('payments')) {
            localStorage.setItem('payments', JSON.stringify([]));
        }
        if (!localStorage.getItem('user')) {
            localStorage.setItem('user', JSON.stringify({
                name: 'Usuário Padrão',
                email: 'usuario@padrao.com',
                is_premium: true
            }));
        }
    },
    getDebtors: () => JSON.parse(localStorage.getItem('debtors')),
    saveDebtor: (debtor) => {
        const debtors = db.getDebtors();
        debtor.id = Date.now();
        debtor.created_at = new Date().toISOString();
        debtors.push(debtor);
        localStorage.setItem('debtors', JSON.stringify(debtors));
        return debtor;
    },
    deleteDebtor: (id) => {
        const debtors = db.getDebtors().filter(d => d.id != id);
        localStorage.setItem('debtors', JSON.stringify(debtors));
    },
    getDebtor: (id) => db.getDebtors().find(d => d.id == id),
    getPayments: (debtorId) => {
        const payments = JSON.parse(localStorage.getItem('payments'));
        return payments.filter(p => p.debtor_id == debtorId).sort((a, b) => new Date(b.payment_date) - new Date(a.payment_date));
    },
    savePayment: (payment) => {
        const payments = JSON.parse(localStorage.getItem('payments'));
        payment.id = Date.now();
        payments.push(payment);
        localStorage.setItem('payments', JSON.stringify(payments));
        return payment;
    },
    getUser: () => JSON.parse(localStorage.getItem('user'))
};

const state = {
    user: null,
    debtors: [],
    currentDebtor: null,
};

const router = {
    navigate: (path) => {
        window.location.hash = path;
    },
    handleRoute: () => {
        let path = window.location.hash.slice(1) || '/';
        
        // Hide all screens/views
        document.querySelectorAll('.screen').forEach(el => el.classList.remove('active'));
        document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
        document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

        if (!state.user) {
            db.init();
            state.user = db.getUser();
        }

        document.getElementById('main-layout').classList.add('active');

        if (path === '/' || path === '') {
            document.getElementById('dashboard-view').classList.add('active');
            document.getElementById('nav-home').classList.add('active');
            dashboard.render();
        } else if (path === '/debtors') {
            document.getElementById('debtors-view').classList.add('active');
            document.getElementById('nav-debtors').classList.add('active');
            debtors.renderList();
        } else if (path === '/add') {
            document.getElementById('add-view').classList.add('active');
            document.getElementById('nav-add').classList.add('active');
        } else if (path === '/profile') {
            document.getElementById('profile-view').classList.add('active');
            document.getElementById('nav-profile').classList.add('active');
            profile.render();
        } else if (path.startsWith('/debtors/')) {
            const id = path.split('/')[2];
            document.getElementById('detail-view').classList.add('active');
            debtors.renderDetail(id);
        }
    }
};

const dashboard = {
    render: () => {
        const data = db.getDebtors();
        state.debtors = data;

        let totalReceivable = 0;
        let totalInterest = 0;

        data.forEach(d => {
            const principal = d.amount_loaned;
            const i = d.interest_rate / 100;
            const n = d.installments_count;
            
            let pmt = 0;
            if (i === 0) pmt = principal / n;
            else pmt = principal * (i * Math.pow(1 + i, n)) / (Math.pow(1 + i, n) - 1);
            
            const totalAmount = pmt * n;
            const payments = db.getPayments(d.id);
            const paid = payments.reduce((acc, p) => acc + p.amount, 0);
            const remaining = totalAmount - paid;

            if (remaining > 0) totalReceivable += remaining;
            totalInterest += (totalAmount - principal);
        });

        document.getElementById('stat-receivable').textContent = utils.formatCurrency(totalReceivable);
        document.getElementById('stat-interest').textContent = utils.formatCurrency(totalInterest);

        const recentList = document.getElementById('recent-debtors-list');
        if (data.length === 0) {
            recentList.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 2rem 0;">Nenhum empréstimo registrado.</p>';
        } else {
            recentList.innerHTML = data.slice(0, 5).map(d => ui.createDebtorItem(d)).join('');
        }
        feather.replace();
    }
};

const debtors = {
    renderList: () => {
        const data = db.getDebtors();
        state.debtors = data;
        
        const list = document.getElementById('debtors-list');
        if (data.length === 0) {
            list.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 2rem 0;">Nenhum devedor encontrado.</p>';
        } else {
            list.innerHTML = data.map(d => ui.createDebtorItem(d)).join('');
        }
        feather.replace();
    },
    add: (data) => {
        db.saveDebtor(data);
        router.navigate('/debtors');
        // Reset form
        document.getElementById('add-debtor-form').reset();
    },
    renderDetail: (id) => {
        const data = db.getDebtor(id);
        if (!data) {
            router.navigate('/debtors');
            return;
        }
        state.currentDebtor = data;
        const payments = db.getPayments(id);

        const principal = data.amount_loaned;
        const i = data.interest_rate / 100;
        const n = data.installments_count;
        let pmt = 0;
        if (i === 0) pmt = principal / n;
        else pmt = principal * (i * Math.pow(1 + i, n)) / (Math.pow(1 + i, n) - 1);
        
        const totalAmount = pmt * n;
        const totalPaid = payments.reduce((acc, p) => acc + p.amount, 0);
        const remaining = totalAmount - totalPaid;
        const progress = Math.min((totalPaid / totalAmount) * 100, 100);

        const hero = document.getElementById('detail-hero');
        hero.innerHTML = `
            <div class="avatar hero-avatar">${data.name.substring(0, 2).toUpperCase()}</div>
            <h2>${data.name}</h2>
            <p style="color: var(--text-muted); margin-bottom: 1.5rem; font-size: 0.9rem;">
                <i data-feather="calendar" style="width: 14px; height: 14px; display: inline-block; vertical-align: middle; margin-right: 4px;"></i>
                ${new Date(data.loan_date).toLocaleDateString()}
            </p>
            <div style="display: flex; justify-content: space-between; margin-bottom: 0.5rem; align-items: flex-end;">
                <span style="color: var(--text-muted); font-size: 0.9rem;">Restante</span>
                <span style="color: var(--gold); font-weight: 700; font-size: 1.4rem;">${utils.formatCurrency(remaining)}</span>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width: ${progress}%"></div>
            </div>
            <div style="display: flex; justify-content: space-between; margin-top: 0.8rem; font-size: 0.85rem; color: var(--text-muted); font-weight: 500;">
                <span>${progress.toFixed(0)}% Pago</span>
                <span>Total: ${utils.formatCurrency(totalAmount)}</span>
            </div>
        `;

        // WhatsApp Button Logic
        const waContainer = document.getElementById('whatsapp-container');
        if (data.phone && remaining > 0) {
            const cleanPhone = data.phone.replace(/\D/g, '');
            const msg = `Olá *${data.name}*, tudo bem? Aqui é do CobradorPro+. Este é um lembrete amigável do seu empréstimo. O valor da próxima parcela é de *${utils.formatCurrency(pmt)}*. A chave Pix para pagamento é: *05480342223*. Obrigado!`;
            const waUrl = `https://wa.me/55${cleanPhone}?text=${encodeURIComponent(msg)}`;
            
            waContainer.innerHTML = `
                <a href="${waUrl}" target="_blank" class="btn-whatsapp mb-4">
                    <i data-feather="message-circle"></i> Cobrar via WhatsApp
                </a>
            `;
        } else {
            waContainer.innerHTML = '';
        }

        const history = document.getElementById('payment-history');
        if (payments.length === 0) {
            history.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 2rem 0;">Nenhum pagamento registrado.</p>';
        } else {
            history.innerHTML = payments.map(p => `
                <div class="list-item" style="cursor: default;">
                    <div style="display: flex; align-items: center;">
                        <div style="width: 40px; height: 40px; background: rgba(52, 211, 153, 0.15); border-radius: 50%; display: flex; align-items: center; justify-content: center; margin-right: 12px; border: 1px solid rgba(52, 211, 153, 0.3);">
                            <i data-feather="check" style="width: 20px; height: 20px; color: var(--green);"></i>
                        </div>
                        <div>
                            <p style="font-size: 1rem; font-weight: 600; color: var(--text-main);">Pagamento</p>
                            <p style="font-size: 0.8rem; color: var(--text-muted);">${new Date(p.payment_date).toLocaleDateString()}</p>
                        </div>
                    </div>
                    <span style="color: var(--green); font-weight: 700; font-size: 1.1rem;">+ ${utils.formatCurrency(p.amount)}</span>
                </div>
            `).join('');
        }
        feather.replace();

        // Setup delete button
        document.getElementById('btn-delete-debtor').onclick = () => {
            if (confirm('Tem certeza que deseja excluir este devedor e todo o seu histórico?')) {
                db.deleteDebtor(id);
                router.navigate('/debtors');
            }
        };

        // Setup payment button
        const btnAddPayment = document.getElementById('btn-add-payment');
        if (remaining <= 0) {
            btnAddPayment.style.display = 'none';
        } else {
            btnAddPayment.style.display = 'flex';
            btnAddPayment.onclick = () => {
                document.getElementById('payment-amount-input').value = pmt.toFixed(2); // Suggest installment amount
                document.getElementById('payment-modal').classList.add('active');
            };
        }
    }
};

const profile = {
    render: () => {
        document.getElementById('profile-name').textContent = state.user.name;
        document.getElementById('profile-email').textContent = state.user.email;
        if (state.user.is_premium) {
            document.getElementById('profile-premium-badge').innerHTML = `
                <div style="display: inline-flex; align-items: center; gap: 6px; background: rgba(212, 175, 55, 0.15); padding: 6px 12px; border-radius: 20px; border: 1px solid rgba(212, 175, 55, 0.3); margin-top: 10px;">
                    <i data-feather="star" style="width: 14px; height: 14px; color: var(--gold);"></i>
                    <span style="color: var(--gold); font-size: 0.8rem; font-weight: 700; letter-spacing: 1px;">PREMIUM MEMBER</span>
                </div>
            `;
            feather.replace();
        }
    }
};

const ui = {
    createDebtorItem: (d) => {
        return `
            <a href="#/debtors/${d.id}" class="list-item" style="text-decoration: none;">
                <div style="display: flex; align-items: center;">
                    <div class="avatar">${d.name.substring(0, 2).toUpperCase()}</div>
                    <div class="item-info">
                        <h4>${d.name}</h4>
                        <p>${d.installments_count}x Parcelas</p>
                    </div>
                </div>
                <div class="item-value">
                    <div class="amount">${utils.formatCurrency(d.amount_loaned)}</div>
                    <div class="status">Ativo</div>
                </div>
            </a>
        `;
    },
    closeModal: () => {
        document.getElementById('payment-modal').classList.remove('active');
        document.getElementById('payment-amount-input').value = '';
    },
    confirmPayment: () => {
        const amount = document.getElementById('payment-amount-input').value;
        if (!amount || amount <= 0) return;

        db.savePayment({
            debtor_id: state.currentDebtor.id,
            amount: parseFloat(amount),
            payment_date: new Date().toISOString(),
            notes: 'Manual'
        });
        
        ui.closeModal();
        debtors.renderDetail(state.currentDebtor.id);
    }
};

const utils = {
    formatCurrency: (value) => {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
    },
    maskPhone: (value) => {
        let r = value.replace(/\D/g, "");
        r = r.replace(/^0/, "");
        if (r.length > 10) {
            r = r.replace(/^(\d\d)(\d{5})(\d{4}).*/, "($1) $2-$3");
        } else if (r.length > 5) {
            r = r.replace(/^(\d\d)(\d{4})(\d{0,4}).*/, "($1) $2-$3");
        } else if (r.length > 2) {
            r = r.replace(/^(\d\d)(\d{0,5})/, "($1) $2");
        } else {
            r = r.replace(/^(\d*)/, "($1");
        }
        return r;
    }
};

// --- Initialization ---
const initApp = () => {
    // Set today's date in add form
    const addDate = document.getElementById('add-date');
    if (addDate) addDate.valueAsDate = new Date();
    
    // Phone Mask
    const phoneInput = document.getElementById('add-phone');
    if(phoneInput) {
        phoneInput.addEventListener('input', (e) => {
            e.target.value = utils.maskPhone(e.target.value);
        });
    }

    // Add Debtor Form
    const addForm = document.getElementById('add-debtor-form');
    if (addForm) {
        addForm.onsubmit = (e) => {
            e.preventDefault();
            const data = {
                name: document.getElementById('add-name').value,
                phone: document.getElementById('add-phone').value,
                amount_loaned: parseFloat(document.getElementById('add-amount').value),
                loan_date: document.getElementById('add-date').value,
                interest_rate: parseFloat(document.getElementById('add-rate').value),
                installments_count: parseInt(document.getElementById('add-installments').value),
                interest_frequency: 'monthly',
                notes: ''
            };
            debtors.add(data);
        };
    }

    // Search
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
        searchInput.oninput = (e) => {
            const term = e.target.value.toLowerCase();
            const filtered = state.debtors.filter(d => d.name.toLowerCase().includes(term));
            document.getElementById('debtors-list').innerHTML = filtered.map(d => ui.createDebtorItem(d)).join('');
        };
    }

    // Handle initial route
    router.handleRoute();
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}

// Handle Hash Change (Navigation)
window.addEventListener('hashchange', () => {
    router.handleRoute();
});
