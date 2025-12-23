// ============================================
// DATA STORAGE & STATE MANAGEMENT
// ============================================

let appData = {
    investors: [],
    borrowers: [],
    loans: [],
    totalCommissionEarned: 0
};

function loadData() {
    const savedData = localStorage.getItem('loanManagementData');
    if (savedData) {
        appData = JSON.parse(savedData);
        // Initialize total commission if old data exists
        if(appData.totalCommissionEarned === undefined) appData.totalCommissionEarned = 0;
    }
}

function saveData() {
    localStorage.setItem('loanManagementData', JSON.stringify(appData));
}

// ============================================
// UTILITY FUNCTIONS
// ============================================

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function formatCurrency(amount) {
    return '₹' + parseFloat(amount).toLocaleString('en-IN', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type}`;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function showModal(title, message, onConfirm) {
    const modal = document.getElementById('modal');
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalMessage').textContent = message;
    modal.classList.add('show');
    
    const confirmBtn = document.getElementById('modalConfirm');
    const newConfirmBtn = confirmBtn.cloneNode(true);
    confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);
    
    const cancelBtn = document.getElementById('modalCancel');
    const newCancelBtn = cancelBtn.cloneNode(true);
    cancelBtn.parentNode.replaceChild(newCancelBtn, cancelBtn);
    
    newConfirmBtn.addEventListener('click', () => { onConfirm(); modal.classList.remove('show'); });
    newCancelBtn.addEventListener('click', () => modal.classList.remove('show'));
}

// ============================================
// MODULES (Investors & Borrowers) - Kept mostly same
// ============================================

function toggleInvestorForm() {
    const form = document.getElementById('investorFormContainer');
    form.style.display = form.style.display === 'none' ? 'block' : 'none';
}

function toggleBorrowerForm() {
    const form = document.getElementById('borrowerFormContainer');
    form.style.display = form.style.display === 'none' ? 'block' : 'none';
}

document.getElementById('investorForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const name = document.getElementById('investorName').value.trim();
    const phone = document.getElementById('investorPhone').value.trim();
    const capital = parseFloat(document.getElementById('investorCapital').value);

    if (!name || !phone || capital <= 0) return showToast('Check inputs', 'error');

    appData.investors.push({
        id: generateId(), name, phone, capital, invested: 0, activeLoans: 0
    });
    saveData(); renderInvestors(); updateLoanDropdowns(); toggleInvestorForm(); showToast('Investor added');
});

document.getElementById('borrowerForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const name = document.getElementById('borrowerName').value.trim();
    const phone = document.getElementById('borrowerPhone').value.trim();
    const address = document.getElementById('borrowerAddress').value.trim();

    if (!name || !phone) return showToast('Check inputs', 'error');

    appData.borrowers.push({
        id: generateId(), name, phone, address, borrowed: 0, activeLoans: 0
    });
    saveData(); renderBorrowers(); updateLoanDropdowns(); toggleBorrowerForm(); showToast('Borrower added');
});

function renderInvestors() {
    const list = document.getElementById('investorsList');
    if(!appData.investors.length) return list.innerHTML = '<div class="empty-state"><p>No investors.</p></div>';
    list.innerHTML = appData.investors.map(inv => `
        <div class="entity-card investor">
            <div class="entity-header">
                <div class="entity-info"><h3>${inv.name}</h3><p>📱 ${inv.phone}</p></div>
                <button class="icon-btn delete" onclick="deleteInvestor('${inv.id}')">🗑️</button>
            </div>
            <div class="entity-stats">
                <div class="stat-item"><span class="stat-item-label">Capital</span><span>${formatCurrency(inv.capital)}</span></div>
                <div class="stat-item"><span class="stat-item-label">Invested</span><span>${formatCurrency(inv.invested)}</span></div>
            </div>
        </div>
    `).join('');
}

function renderBorrowers() {
    const list = document.getElementById('borrowersList');
    if(!appData.borrowers.length) return list.innerHTML = '<div class="empty-state"><p>No borrowers.</p></div>';
    list.innerHTML = appData.borrowers.map(b => `
        <div class="entity-card borrower">
            <div class="entity-header">
                <div class="entity-info"><h3>${b.name}</h3><p>📱 ${b.phone}</p></div>
                <button class="icon-btn delete" onclick="deleteBorrower('${b.id}')">🗑️</button>
            </div>
            <div class="entity-stats">
                <div class="stat-item"><span class="stat-item-label">Borrowed</span><span>${formatCurrency(b.borrowed)}</span></div>
            </div>
        </div>
    `).join('');
}

function deleteInvestor(id) {
    if(appData.loans.some(l => l.investorId === id && l.status === 'active')) return showToast('Has active loans', 'error');
    showModal('Delete', 'Delete this investor?', () => {
        appData.investors = appData.investors.filter(i => i.id !== id);
        saveData(); renderInvestors(); updateLoanDropdowns(); updateStats();
    });
}

function deleteBorrower(id) {
    if(appData.loans.some(l => l.borrowerId === id && l.status === 'active')) return showToast('Has active loans', 'error');
    showModal('Delete', 'Delete this borrower?', () => {
        appData.borrowers = appData.borrowers.filter(b => b.id !== id);
        saveData(); renderBorrowers(); updateLoanDropdowns(); updateStats();
    });
}

// ============================================
// LOAN LOGIC (UPDATED FOR FREQUENCY & COMMISSION)
// ============================================

function updateLoanDropdowns() {
    const iSelect = document.getElementById('loanInvestor');
    const bSelect = document.getElementById('loanBorrower');
    
    iSelect.innerHTML = '<option value="">Choose Investor...</option>' + 
        appData.investors.map(i => `<option value="${i.id}">${i.name} (Cap: ${formatCurrency(i.capital)})</option>`).join('');
    
    bSelect.innerHTML = '<option value="">Choose Borrower...</option>' + 
        appData.borrowers.map(b => `<option value="${b.id}">${b.name}</option>`).join('');
}

function calculateLoanInterest() {
    const amount = parseFloat(document.getElementById('loanAmount').value) || 0;
    const rate = parseFloat(document.getElementById('interestRate').value) || 0;
    const frequency = document.getElementById('interestFrequency').value; // weekly, monthly, yearly
    const durationMonths = parseFloat(document.getElementById('loanDuration').value) || 0;
    const commissionPercent = parseFloat(document.getElementById('commissionRate').value) || 0;

    let totalInterest = 0;

    // Standardize logic to calculate Total Interest based on Frequency
    if (frequency === 'monthly') {
        // Rate is per month
        totalInterest = amount * (rate / 100) * durationMonths;
    } else if (frequency === 'yearly') {
        // Rate is per year
        totalInterest = amount * (rate / 100) * (durationMonths / 12);
    } else if (frequency === 'weekly') {
        // Rate is per week. Approx 4.33 weeks in a month.
        const weeks = durationMonths * 4.33; 
        totalInterest = amount * (rate / 100) * weeks;
    }

    // Commission Logic (Taking a cut from the Interest or adding to it? 
    // "Commission I am taking between" usually means a share of the profit/interest)
    // We will calculate Commission amount based on % of Total Interest
    const commissionAmount = totalInterest * (commissionPercent / 100);
    const investorShare = totalInterest - commissionAmount;
    
    const totalPayable = amount + totalInterest;

    // Update UI
    document.getElementById('totalInterest').textContent = formatCurrency(totalInterest);
    document.getElementById('calcCommission').textContent = formatCurrency(commissionAmount);
    document.getElementById('calcInvestorShare').textContent = formatCurrency(investorShare);
    document.getElementById('totalPayable').textContent = formatCurrency(totalPayable);

    return { totalInterest, commissionAmount, investorShare, totalPayable };
}

// Add listeners to new fields
['loanAmount', 'interestRate', 'interestFrequency', 'loanDuration', 'commissionRate'].forEach(id => {
    document.getElementById(id).addEventListener('input', calculateLoanInterest);
    document.getElementById(id).addEventListener('change', calculateLoanInterest);
});

document.getElementById('startDate').valueAsDate = new Date();

document.getElementById('loanForm').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const investorId = document.getElementById('loanInvestor').value;
    const borrowerId = document.getElementById('loanBorrower').value;
    const amount = parseFloat(document.getElementById('loanAmount').value);
    const rate = parseFloat(document.getElementById('interestRate').value);
    const frequency = document.getElementById('interestFrequency').value;
    const duration = parseFloat(document.getElementById('loanDuration').value);
    const commissionRate = parseFloat(document.getElementById('commissionRate').value) || 0;
    const startDate = document.getElementById('startDate').value;

    if (!investorId || !borrowerId) return showToast('Select Investor & Borrower', 'error');

    const investor = appData.investors.find(i => i.id === investorId);
    if (investor.capital - investor.invested < amount) return showToast('Insufficient Capital', 'error');

    const calcs = calculateLoanInterest();

    const loan = {
        id: generateId(),
        investorId, borrowerId,
        investorName: investor.name,
        borrowerName: appData.borrowers.find(b => b.id === borrowerId).name,
        amount, rate, frequency, duration, commissionRate,
        startDate,
        totalInterest: calcs.totalInterest,
        commissionAmount: calcs.commissionAmount,
        investorShare: calcs.investorShare,
        totalPayable: calcs.totalPayable,
        status: 'active'
    };

    investor.invested += amount;
    investor.activeLoans += 1;

    const borrower = appData.borrowers.find(b => b.id === borrowerId);
    borrower.borrowed += amount;
    
    appData.loans.push(loan);
    saveData();
    
    renderLoans(); renderInvestors(); renderBorrowers(); updateStats();
    this.reset();
    document.getElementById('startDate').valueAsDate = new Date();
    calculateLoanInterest();
    showToast('Loan Created');
});

function renderLoans(loans = appData.loans) {
    const tbody = document.getElementById('loansTableBody');
    if (!loans.length) return tbody.innerHTML = '<tr class="empty-row"><td colspan="9"><div class="empty-state"><p>No loans active.</p></div></td></tr>';

    tbody.innerHTML = loans.map(loan => {
        // Calculate Due Date
        const start = new Date(loan.startDate);
        start.setMonth(start.getMonth() + loan.duration);
        const dueDate = start.toLocaleDateString('en-IN', {day:'2-digit', month:'short', year:'2-digit'});

        // Map frequency to symbol
        const freqMap = { 'monthly': 'Mo.', 'yearly': 'Yr.', 'weekly': 'Wk.' };

        return `
        <tr>
            <td>
                <strong>${loan.borrowerName}</strong><br>
                <span style="font-size:0.8em; color:#666">from ${loan.investorName}</span>
            </td>
            <td>${formatCurrency(loan.amount)}</td>
            <td>${loan.rate}% / ${freqMap[loan.frequency]}</td>
            <td style="color:var(--primary-blue)">${formatCurrency(loan.totalInterest)}</td>
            <td style="color:var(--accent-orange); font-weight:bold">${formatCurrency(loan.commissionAmount)}</td>
            <td><strong>${formatCurrency(loan.totalPayable)}</strong></td>
            <td>${dueDate}</td>
            <td><span class="status-badge ${loan.status}">${loan.status}</span></td>
            <td>
                ${loan.status === 'active' ? `<button class="btn btn-success btn-small" onclick="completeLoan('${loan.id}')">✓</button>` : ''}
                <button class="btn btn-danger btn-small" onclick="deleteLoan('${loan.id}')">🗑️</button>
            </td>
        </tr>`;
    }).join('');
}

function completeLoan(id) {
    showModal('Complete', 'Mark loan as completed?', () => {
        const loan = appData.loans.find(l => l.id === id);
        loan.status = 'completed';
        
        // Update Investor
        const inv = appData.investors.find(i => i.id === loan.investorId);
        inv.invested -= loan.amount;
        inv.activeLoans -= 1;
        
        // Add to Total Commission stats
        appData.totalCommissionEarned = (appData.totalCommissionEarned || 0) + loan.commissionAmount;

        saveData(); renderLoans(); renderInvestors(); updateStats(); showToast('Loan Completed');
    });
}

function deleteLoan(id) {
    showModal('Delete', 'Delete loan record?', () => {
        const loan = appData.loans.find(l => l.id === id);
        if (loan.status === 'active') {
            const inv = appData.investors.find(i => i.id === loan.investorId);
            inv.invested -= loan.amount;
            inv.activeLoans -= 1;
            
            const bor = appData.borrowers.find(b => b.id === loan.borrowerId);
            bor.borrowed -= loan.amount;
        }
        appData.loans = appData.loans.filter(l => l.id !== id);
        saveData(); renderLoans(); renderInvestors(); updateStats(); showToast('Loan Deleted');
    });
}

function updateStats() {
    document.getElementById('totalInvestors').textContent = appData.investors.length;
    document.getElementById('totalCommission').textContent = formatCurrency(appData.totalCommissionEarned || 0);
    document.getElementById('activeLoans').textContent = appData.loans.filter(l => l.status === 'active').length;
}

// Search
document.getElementById('searchLoans').addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();
    renderLoans(appData.loans.filter(l => l.borrowerName.toLowerCase().includes(term) || l.investorName.toLowerCase().includes(term)));
});

// Init
window.addEventListener('DOMContentLoaded', () => {
    loadData();
    renderInvestors();
    renderBorrowers();
    renderLoans();
    updateLoanDropdowns();
    updateStats();
});

// Globals
window.toggleInvestorForm = toggleInvestorForm;
window.toggleBorrowerForm = toggleBorrowerForm;
window.deleteInvestor = deleteInvestor;
window.deleteBorrower = deleteBorrower;
window.completeLoan = completeLoan;
window.deleteLoan = deleteLoan;