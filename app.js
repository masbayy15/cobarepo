const App = {
    formatCurrency: (amount) => {
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);
    },

    formatDate: (dateString) => {
        const options = { year: 'numeric', month: 'short', day: 'numeric' };
        return new Date(dateString).toLocaleDateString('id-ID', options);
    },

    openModal: (id) => {
        document.getElementById(id).classList.add('active');
    },

    closeModal: (id) => {
        document.getElementById(id).classList.remove('active');
    },

    // --- Authentication ---
    checkAuth: () => {
        const token = localStorage.getItem('token');
        const isLoginPage = window.location.pathname.includes('login.html');
        
        if (!token && !isLoginPage) {
            window.location.href = 'login.html';
            return null;
        }
        
        // Redirect to index if already logged in and trying to access login page
        if (token && isLoginPage) {
            window.location.href = 'index.html';
        }
        
        return token;
    },

    getAuthHeaders: () => {
        return {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
        };
    },

    login: async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        const errorMsg = document.getElementById('error-msg');

        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            if (res.ok) {
                const data = await res.json();
                localStorage.setItem('token', data.token);
                window.location.href = 'index.html';
            } else {
                errorMsg.style.display = 'block';
                errorMsg.textContent = 'Username atau password salah!';
            }
        } catch (err) {
            console.error('Login error:', err);
        }
    },

    logout: () => {
        localStorage.removeItem('token');
        window.location.href = 'login.html';
    },

    // --- Dashboard ---
    loadDashboard: async () => {
        if (!App.checkAuth()) return;
        try {
            const res = await fetch('/api/dashboard', { headers: App.getAuthHeaders() });
            if (res.status === 401) return App.logout();
            const data = await res.json();
            
            document.getElementById('total-hutang').textContent = App.formatCurrency(data.summary.total_hutang || 0);
            document.getElementById('total-piutang').textContent = App.formatCurrency(data.summary.total_piutang || 0);

            const notifContainer = document.getElementById('notif-container');
            const notifList = document.getElementById('notif-list');
            
            if (data.notifications && data.notifications.length > 0) {
                notifContainer.style.display = 'block';
                notifList.innerHTML = data.notifications.map(notif => `
                    <div class="notif-item">
                        <div class="notif-content">
                            <h4>${notif.nama_pelanggan} - ${notif.jenis.toUpperCase()}</h4>
                            <p>Jumlah: <strong>${App.formatCurrency(notif.jumlah)}</strong> | Jatuh Tempo: <strong>${App.formatDate(notif.tanggal_jatuh_tempo)}</strong></p>
                        </div>
                        <button class="btn btn-success" onclick="App.markAsPaid(${notif.id}, true)">
                            <i class="ri-check-line"></i> Tandai Lunas
                        </button>
                    </div>
                `).join('');
            } else {
                notifContainer.style.display = 'none';
            }
        } catch (err) {
            console.error('Error loading dashboard:', err);
        }
    },

    // --- Customers ---
    loadCustomers: async () => {
        if (!App.checkAuth()) return;
        try {
            const res = await fetch('/api/customers', { headers: App.getAuthHeaders() });
            if (res.status === 401) return App.logout();
            const data = await res.json();
            
            const tbody = document.getElementById('customer-list');
            if (tbody) {
                tbody.innerHTML = data.map(c => `
                    <tr>
                        <td>#${c.id}</td>
                        <td style="font-weight: 500;">${c.nama}</td>
                        <td>${c.telepon || '-'}</td>
                        <td>${c.alamat || '-'}</td>
                    </tr>
                `).join('');
            }
        } catch (err) {
            console.error('Error loading customers:', err);
        }
    },

    saveCustomer: async (e) => {
        e.preventDefault();
        const nama = document.getElementById('cust-nama').value;
        const telepon = document.getElementById('cust-telepon').value;
        const alamat = document.getElementById('cust-alamat').value;

        try {
            const res = await fetch('/api/customers', {
                method: 'POST',
                headers: App.getAuthHeaders(),
                body: JSON.stringify({ nama, telepon, alamat })
            });
            if (res.status === 401) return App.logout();
            App.closeModal('customer-modal');
            e.target.reset();
            App.loadCustomers();
        } catch (err) {
            console.error('Error saving customer:', err);
        }
    },

    // --- Transactions ---
    loadTransactions: async () => {
        if (!App.checkAuth()) return;
        try {
            const res = await fetch('/api/transactions', { headers: App.getAuthHeaders() });
            if (res.status === 401) return App.logout();
            const data = await res.json();
            
            const tbody = document.getElementById('transaction-list');
            if (tbody) {
                tbody.innerHTML = data.map(t => `
                    <tr>
                        <td style="font-weight: 500;">${t.nama_pelanggan}</td>
                        <td><span class="badge ${t.jenis}">${t.jenis.toUpperCase()}</span></td>
                        <td style="font-weight: 600;">${App.formatCurrency(t.jumlah)}</td>
                        <td>${App.formatDate(t.tanggal_jatuh_tempo)}</td>
                        <td><span class="badge ${t.status === 'lunas' ? 'lunas' : 'belum-lunas'}">${t.status.toUpperCase()}</span></td>
                        <td>
                            ${t.status === 'belum lunas' ? 
                                `<button class="btn btn-success" style="padding: 0.25rem 0.5rem; font-size: 0.875rem;" onclick="App.markAsPaid(${t.id})"><i class="ri-check-line"></i> Lunas</button>` : 
                                '<i class="ri-check-double-line" style="color: var(--secondary); font-size: 1.25rem;"></i>'
                            }
                        </td>
                    </tr>
                `).join('');
            }
        } catch (err) {
            console.error('Error loading transactions:', err);
        }
    },

    openTrxModal: async () => {
        try {
            const res = await fetch('/api/customers', { headers: App.getAuthHeaders() });
            if (res.status === 401) return App.logout();
            const customers = await res.json();
            const select = document.getElementById('trx-customer');
            select.innerHTML = '<option value="">Pilih Pelanggan...</option>' + 
                customers.map(c => `<option value="${c.id}">${c.nama}</option>`).join('');
            App.openModal('trx-modal');
        } catch (err) {
            console.error('Error loading customers for modal:', err);
        }
    },

    saveTransaction: async (e) => {
        e.preventDefault();
        const customer_id = document.getElementById('trx-customer').value;
        const jenis = document.getElementById('trx-jenis').value;
        const jumlah = document.getElementById('trx-jumlah').value;
        const tanggal_jatuh_tempo = document.getElementById('trx-tanggal').value;

        try {
            const res = await fetch('/api/transactions', {
                method: 'POST',
                headers: App.getAuthHeaders(),
                body: JSON.stringify({ customer_id, jenis, jumlah, tanggal_jatuh_tempo })
            });
            if (res.status === 401) return App.logout();
            App.closeModal('trx-modal');
            e.target.reset();
            App.loadTransactions();
        } catch (err) {
            console.error('Error saving transaction:', err);
        }
    },

    markAsPaid: async (id, isDashboard = false) => {
        if (confirm('Tandai transaksi ini sebagai lunas?')) {
            try {
                const res = await fetch(`/api/transactions/${id}/lunas`, { 
                    method: 'PUT',
                    headers: App.getAuthHeaders() 
                });
                if (res.status === 401) return App.logout();
                if (isDashboard) {
                    App.loadDashboard();
                } else {
                    App.loadTransactions();
                }
            } catch (err) {
                console.error('Error marking as paid:', err);
            }
        }
    }
};

// Check auth globally on script load if not on login page
App.checkAuth();
