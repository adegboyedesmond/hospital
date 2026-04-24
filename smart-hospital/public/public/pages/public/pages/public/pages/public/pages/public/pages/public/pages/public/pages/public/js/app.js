// ==================== CONFIG ====================
const API_URL = ''; // Same origin - empty for relative paths

// ==================== STATE ====================
let currentUser = null;
let cart = [];
let modeChart = null;
let trendChart = null;

// ==================== AUTH ====================
function getToken() { return localStorage.getItem('token'); }
function setToken(t) { localStorage.setItem('token', t); }
function removeToken() { localStorage.removeItem('token'); }
function getUser() {
  const u = localStorage.getItem('user');
  return u ? JSON.parse(u) : null;
}
function setUser(u) { localStorage.setItem('user', JSON.stringify(u)); }
function removeUser() { localStorage.removeItem('user'); }

async function api(url, options = {}) {
  const opts = {
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { 'x-auth-token': getToken() } : {})
    },
    ...options
  };
  if (opts.body && typeof opts.body === 'object') opts.body = JSON.stringify(opts.body);
  const res = await fetch(url, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(data.msg || 'Request failed');
  return data;
}

function updateNav() {
  const user = getUser();
  const navAuth = document.getElementById('navAuth');
  const navUser = document.getElementById('navUser');
  const nameDisplay = document.getElementById('userNameDisplay');
  if (!navAuth) return;

  if (user) {
    navAuth.style.display = 'none';
    navUser.style.display = 'flex';
    if (nameDisplay) nameDisplay.textContent = user.name;
  } else {
    navAuth.style.display = 'flex';
    navUser.style.display = 'none';
  }
}

function checkAuth(requiredRole) {
  const user = getUser();
  if (!user) { location.href = '/pages/login.html'; return; }
  if (requiredRole && user.role !== requiredRole && user.role !== 'admin') {
    location.href = '/'; return;
  }
  updateNav();
  if (document.getElementById('sidebarName')) document.getElementById('sidebarName').textContent = user.name;
  if (document.getElementById('sidebarId')) document.getElementById('sidebarId').textContent = 'ID: ' + user.userId;
  if (document.getElementById('sidebarSpecialty')) document.getElementById('sidebarSpecialty').textContent = user.specialty || 'Doctor';

  // Load dashboard data
  if (requiredRole === 'patient') { loadPatientHistory(); loadDashMedicines(); loadPatientOrders(); renderProfile(); }
  if (requiredRole === 'doctor') { loadDocAppointments(); }
  if (requiredRole === 'admin') { loadAdminStats(); loadAdminTable(); loadRecentTable(); renderCharts(); }
  if (requiredRole === 'pharmacy') { loadPharmacyStats(); }
}

function logout() {
  removeToken(); removeUser(); location.href = '/';
}

// ==================== LOGIN / REGISTER ====================
function switchAuth(mode) {
  document.getElementById('loginForm').style.display = mode === 'login' ? 'block' : 'none';
  document.getElementById('registerForm').style.display = mode === 'register' ? 'block' : 'none';
  document.getElementById('regSuccess').style.display = 'none';
  document.getElementById('tabLogin').classList.toggle('active', mode === 'login');
  document.getElementById('tabRegister').classList.toggle('active', mode === 'register');
}

let regRole = 'patient';
function switchRegTab(role) {
  regRole = role;
  document.getElementById('regTabPatient').classList.toggle('active', role === 'patient');
  document.getElementById('regTabDoctor').classList.toggle('active', role === 'doctor');
}

async function handleLogin(e) {
  e.preventDefault();
  try {
    const data = await api('/api/auth/login', {
      method: 'POST',
      body: {
        email: document.getElementById('loginEmail').value,
        password: document.getElementById('loginPassword').value
      }
    });
    setToken(data.token);
    setUser(data.user);
    showToast('Welcome', `Hello, ${data.user.name}!`);
    setTimeout(() => {
      if (data.user.role === 'admin') location.href = '/pages/admin-dashboard.html';
      else if (data.user.role === 'doctor') location.href = '/pages/doctor-dashboard.html';
      else if (data.user.role === 'pharmacy') location.href = '/pages/pharmacy-dashboard.html';
      else location.href = '/pages/patient-dashboard.html';
    }, 800);
  } catch (err) {
    showToast('Error', err.message, 'error');
  }
}

async function handleRegister(e) {
  e.preventDefault();
  const password = document.getElementById('regPassword').value;
  const confirm = document.getElementById('regConfirm').value;
  if (password !== confirm) { showToast('Error', 'Passwords do not match!', 'error'); return; }

  try {
    const data = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: document.getElementById('regName').value,
        email: document.getElementById('regEmail').value,
        password,
        role: regRole
      }
    });
    document.getElementById('registerForm').style.display = 'none';
    document.getElementById('regSuccess').style.display = 'block';
    document.getElementById('generatedId').textContent = data.user.userId;
    showToast('Success', 'Registered successfully!');
  } catch (err) {
    showToast('Error', err.message, 'error');
  }
}

// ==================== PATIENT DASHBOARD ====================
function showTab(tab) {
  ['book','history','pharmacy','orders','profile'].forEach(t => {
    const content = document.getElementById('content-' + t);
    const link = document.getElementById('tab-' + t);
    if (content) content.style.display = t === tab ? 'block' : 'none';
    if (link) { link.classList.toggle('active', t === tab); }
  });
  if (tab === 'history') loadPatientHistory();
  if (tab === 'pharmacy') loadDashMedicines();
  if (tab === 'orders') loadPatientOrders();
  if (tab === 'profile') renderProfile();
}

async function bookAppointment(e) {
  e.preventDefault();
  const user = getUser();
  try {
    await api('/api/appointments', {
      method: 'POST',
      body: {
        patientId: user.userId,
        patientName: document.getElementById('appName').value,
        age: document.getElementById('appAge').value,
        issue: document.getElementById('appIssue').value,
        description: document.getElementById('appDesc').value,
        mode: document.getElementById('appMode').value,
        date: document.getElementById('appDate').value,
        time: document.getElementById('appHour').value + ':' + document.getElementById('appMin').value + ' ' + document.getElementById('appAmPm').value
      }
    });
    showToast('Success', 'Appointment booked!');
    e.target.reset();
    showTab('history');
  } catch (err) {
    showToast('Error', err.message, 'error');
  }
}

async function loadPatientHistory() {
  const user = getUser();
  try {
    const apps = await api('/api/appointments/patient/' + user.userId);
    const container = document.getElementById('historyList');
    if (!container) return;
    if (apps.length === 0) { container.innerHTML = '<div style="text-align:center;padding:40px;color:#94a3b8;">No appointments yet</div>'; return; }

    container.innerHTML = '';
    for (const app of apps) {
      const presc = await api('/api/prescriptions/appointment/' + app.appointmentId).catch(() => null);
      const div = document.createElement('div');
      div.className = 'app-card';
      div.innerHTML = `
        <div class="app-card-header">
          <div>
            <div class="app-card-title">${app.issue}</div>
            <div class="app-card-date">${app.date} ${app.time}</div>
          </div>
          <span class="badge badge-${app.mode === 'Online' ? 'online' : 'offline'}">${app.mode}</span>
        </div>
        <div class="app-card-desc">${app.description}</div>
        <div class="app-card-actions">
          ${presc ? `<button onclick="viewPrescription('${app.appointmentId}')" class="btn btn-primary btn-sm"><i class="fas fa-file-medical"></i> View Prescription</button>` : '<span style="font-size:13px;color:#94a3b8;font-style:italic;">No prescription yet</span>'}
          <button onclick="location.href='/pages/pharmacy.html'" class="btn btn-success btn-sm"><i class="fas fa-pills"></i> Pharmacy</button>
          <button onclick="downloadPresc('${app.appointmentId}')" class="btn btn-outline btn-sm"><i class="fas fa-download"></i> PDF</button>
        </div>
      `;
      container.appendChild(div);
    }
  } catch (err) {
    console.error(err);
  }
}

async function loadDashMedicines() {
  try {
    const medicines = await api('/api/pharmacy/medicines');
    const grid = document.getElementById('dashMedicinesGrid');
    if (!grid) return;
    grid.innerHTML = medicines.map(med => `
      <div style="background:#f8fafc;border-radius:12px;padding:16px;border:1px solid #f1f5f9;">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
          <img src="${med.image}" style="width:64px;height:64px;border-radius:10px;object-fit:cover;">
          <div>
            <div style="font-weight:700;font-size:14px;">${med.name}</div>
            <div style="font-size:12px;color:#94a3b8;">${med.category}</div>
            <div style="color:#1976d2;font-weight:700;">$${med.price.toFixed(2)}</div>
          </div>
        </div>
        <button onclick="addToCart('${med.medicineId}', '${med.name}', ${med.price}, '${med.image}')" class="btn btn-primary btn-sm" style="width:100%;"><i class="fas fa-cart-plus"></i> Add</button>
      </div>
    `).join('');
  } catch (err) { console.error(err); }
}

function filterDashMedicines() {
  const q = document.getElementById('dashSearch').value.toLowerCase();
  // Re-fetch and filter (simplified)
  loadDashMedicines();
}

async function loadPatientOrders() {
  const user = getUser();
  try {
    const orders = await api('/api/pharmacy/orders/user/' + user.userId);
    const container = document.getElementById('ordersList');
    if (!container) return;
    if (orders.length === 0) { container.innerHTML = '<div style="text-align:center;padding:40px;color:#94a3b8;">No orders yet</div>'; return; }
    container.innerHTML = orders.map(o => `
      <div class="app-card">
        <div class="app-card-header">
          <div><div class="app-card-title">Order #${o.orderId}</div><div class="app-card-date">${new Date(o.createdAt).toLocaleDateString()}</div></div>
          <span class="badge badge-${o.status === 'Delivered' ? 'completed' : o.status === 'Processing' ? 'processing' : 'pending'}">${o.status}</span>
        </div>
        <div style="font-size:13px;color:#64748b;">${o.items.length} item(s)</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
          <span style="font-weight:700;color:#1976d2;">$${o.total.toFixed(2)}</span>
          <span style="font-size:12px;color:#94a3b8;">Payment: ${o.paymentStatus}</span>
        </div>
      </div>
    `).join('');
  } catch (err) { console.error(err); }
}

function renderProfile() {
  const user = getUser();
  if (!user) return;
  document.getElementById('profileName').textContent = user.name;
  document.getElementById('profileEmail').textContent = user.email;
  document.getElementById('profileId').textContent = 'ID: ' + user.userId;
}

// ==================== DOCTOR DASHBOARD ====================
function showDocTab(tab) {
  ['appointments','patients','prescriptions'].forEach(t => {
    const content = document.getElementById('dcontent-' + t);
    const link = document.getElementById('dtab-' + t);
    if (content) content.style.display = t === tab ? 'block' : 'none';
    if (link) link.classList.toggle('active', t === tab);
  });
  if (tab === 'appointments') loadDocAppointments();
  if (tab === 'patients') loadDocPatients();
  if (tab === 'prescriptions') loadDocPrescriptions();
}

async function loadDocAppointments() {
  try {
    const apps = await api('/api/appointments');
    const container = document.getElementById('docAppointmentsList');
    if (!container) return;
    if (apps.length === 0) { container.innerHTML = '<div style="text-align:center;padding:40px;color:#94a3b8;">No appointments yet</div>'; return; }

    container.innerHTML = '';
    for (const app of apps) {
      const presc = await api('/api/prescriptions/appointment/' + app.appointmentId).catch(() => null);
      const div = document.createElement('div');
      div.className = 'app-card';
      div.innerHTML = `
        <div class="app-card-header">
          <div><div class="app-card-title">${app.patientName}</div><div class="app-card-date">Age: ${app.age} | ${app.date} ${app.time}</div></div>
          <span class="badge badge-${app.mode === 'Online' ? 'online' : 'offline'}">${app.mode}</span>
        </div>
        <div style="margin-bottom:8px;"><span style="font-weight:600;">Issue:</span> ${app.issue}</div>
        <div class="app-card-desc">${app.description}</div>
        <div class="app-card-actions">
          ${!presc ? `<button onclick="openWritePres('${app.appointmentId}', '${app.patientId}')" class="btn btn-primary btn-sm"><i class="fas fa-pen"></i> Write Prescription</button>` : '<span class="badge badge-completed"><i class="fas fa-check"></i> Prescription Added</span>'}
        </div>
      `;
      container.appendChild(div);
    }
  } catch (err) { console.error(err); }
}

async function loadDocPatients() {
  try {
    const apps = await api('/api/appointments');
    const container = document.getElementById('docPatientsList');
    if (!container) return;
    const patientMap = {};
    apps.forEach(a => { if (!patientMap[a.patientId]) patientMap[a.patientId] = { name: a.patientName, count: 0 }; patientMap[a.patientId].count++; });
    const patients = Object.entries(patientMap);
    if (patients.length === 0) { container.innerHTML = '<div style="text-align:center;padding:40px;color:#94a3b8;">No patients yet</div>'; return; }
    container.innerHTML = patients.map(([id, p]) => `
      <div class="app-card" style="display:flex;align-items:center;gap:16px;">
        <div style="width:48px;height:48px;background:linear-gradient(135deg,#1976d2,#0d47a1);border-radius:50%;display:flex;align-items:center;justify-content:center;"><i class="fas fa-user" style="color:white;"></i></div>
        <div>
          <div style="font-weight:700;">${p.name}</div>
          <div style="font-size:13px;color:#94a3b8;">${id} | ${p.count} appointment(s)</div>
        </div>
      </div>
    `).join('');
  } catch (err) { console.error(err); }
}

async function loadDocPrescriptions() {
  try {
    const prescs = await api('/api/prescriptions');
    const container = document.getElementById('docPrescriptionsList');
    if (!container) return;
    if (prescs.length === 0) { container.innerHTML = '<div style="text-align:center;padding:40px;color:#94a3b8;">No prescriptions yet</div>'; return; }
    container.innerHTML = prescs.map(p => `
      <div class="app-card">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
          <span style="font-weight:700;">${p.patientId}</span>
          <span style="font-size:12px;color:#94a3b8;">${new Date(p.createdAt).toLocaleDateString()}</span>
        </div>
        <div style="font-size:14px;color:#64748b;"><span style="font-weight:600;">Medicine:</span> ${p.medicine || 'N/A'}</div>
        <div style="font-size:14px;color:#64748b;margin-top:4px;">${p.instructions}</div>
      </div>
    `).join('');
  } catch (err) { console.error(err); }
}

let currentPrescPatientId = '';
function openWritePres(appId, patientId) {
  currentPrescPatientId = patientId;
  document.getElementById('presAppId').value = appId;
  document.getElementById('writePresModal').classList.add('show');
  document.getElementById('tipsOnly').checked = false;
  toggleTipsOnly();
}

function closeWritePres() {
  document.getElementById('writePresModal').classList.remove('show');
}

function toggleTipsOnly() {
  const checked = document.getElementById('tipsOnly').checked;
  document.getElementById('medSection').style.display = checked ? 'none' : 'block';
}

async function savePrescription(e) {
  e.preventDefault();
  const user = getUser();
  try {
    await api('/api/prescriptions', {
      method: 'POST',
      body: {
        appointmentId: document.getElementById('presAppId').value,
        doctorId: user.userId,
        patientId: currentPrescPatientId,
        medicine: document.getElementById('presMedicine').value,
        quantity: document.getElementById('presQty').value,
        instructions: document.getElementById('presInstructions').value,
        tipsOnly: document.getElementById('tipsOnly').checked
      }
    });
    showToast('Success', 'Prescription saved!');
    closeWritePres();
    loadDocAppointments();
  } catch (err) {
    showToast('Error', err.message, 'error');
  }
}

// ==================== ADMIN DASHBOARD ====================
async function loadAdminStats() {
  try {
    const stats = await api('/api/admin/stats');
    document.getElementById('st-patients').textContent = stats.totalPatients;
    document.getElementById('st-apps').textContent = stats.totalAppointments;
    document.getElementById('st-guest').textContent = stats.guest;
    document.getElementById('st-online').textContent = stats.online;
    document.getElementById('st-offline').textContent = stats.offline;
    document.getElementById('st-orders').textContent = stats.totalOrders;
    document.getElementById('st-completed').textContent = stats.completed;
    document.getElementById('st-pending').textContent = stats.pending;
    document.getElementById('st-visited').textContent = stats.patientsVisited;
  } catch (err) { console.error(err); }
}

async function loadAdminTable(filtered = null) {
  try {
    const apps = filtered || await api('/api/admin/appointments');
    const tbody = document.getElementById('adminTable');
    if (!tbody) return;
    if (apps.length === 0) { tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:40px;color:#94a3b8;">No appointments</td></tr>'; return; }
    tbody.innerHTML = apps.map(app => `
      <tr>
        <td>${app.patientName}</td>
        <td style="font-size:13px;color:#94a3b8;">${app.patientId}</td>
        <td>${app.issue}</td>
        <td style="font-size:13px;">${app.date} ${app.time}</td>
        <td><span class="badge badge-${app.mode === 'Online' ? 'online' : 'offline'}">${app.mode}</span></td>
        <td><span class="badge badge-${app.status === 'Completed' ? 'completed' : 'pending'}">${app.status}</span></td>
      </tr>
    `).join('');
  } catch (err) { console.error(err); }
}

async function loadRecentTable() {
  try {
    const apps = await api('/api/appointments');
    const tbody = document.getElementById('recentTable');
    if (!tbody) return;
    const recent = apps.slice(0, 10);
    tbody.innerHTML = recent.map(app => `
      <tr>
        <td style="font-size:13px;color:#64748b;">${app.patientId}</td>
        <td style="font-size:13px;">${app.patientName}</td>
        <td style="font-size:13px;color:#94a3b8;">${app.date}</td>
        <td style="font-size:13px;">${app.issue}</td>
        <td style="font-size:13px;color:#94a3b8;">${app.time}</td>
      </tr>
    `).join('');
  } catch (err) { console.error(err); }
}

async function applyFilter() {
  const from = document.getElementById('filterFrom').value;
  const to = document.getElementById('filterTo').value;
  if (!from || !to) { showToast('Error', 'Select both dates', 'error'); return; }
  try {
    const apps = await api(`/api/admin/appointments?from=${from}&to=${to}`);
    loadAdminTable(apps);
    showToast('Filtered', `Showing ${apps.length} appointments`);
  } catch (err) { showToast('Error', err.message, 'error'); }
}

function resetFilter() {
  document.getElementById('filterFrom').value = '';
  document.getElementById('filterTo').value = '';
  loadAdminTable();
}

function renderCharts() {
  const ctx1 = document.getElementById('modeChart');
  const ctx2 = document.getElementById('trendChart');
  if (!ctx1 || !ctx2) return;

  api('/api/appointments').then(apps => {
    const online = apps.filter(a => a.mode === 'Online').length;
    const offline = apps.filter(a => a.mode === 'Offline').length;

    if (modeChart) modeChart.destroy();
    modeChart = new Chart(ctx1, {
      type: 'doughnut',
      data: { labels: ['Online', 'Offline'], datasets: [{ data: [online, offline], backgroundColor: ['#1976d2', '#0d47a1'], borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });

    const dateMap = {};
    apps.forEach(a => { dateMap[a.date] = (dateMap[a.date] || 0) + 1; });
    const dates = Object.keys(dateMap).sort();

    if (trendChart) trendChart.destroy();
    trendChart = new Chart(ctx2, {
      type: 'line',
      data: { labels: dates, datasets: [{ label: 'Appointments', data: dates.map(d => dateMap[d]), borderColor: '#1976d2', backgroundColor: 'rgba(25,118,210,0.1)', fill: true, tension: 0.4 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
    });
  }).catch(() => {});
}

async function clearAllData() {
  if (!confirm('Are you sure? This cannot be undone!')) return;
  try {
    await api('/api/admin/clear', { method: 'DELETE' });
    showToast('Cleared', 'All data has been cleared');
    loadAdminStats(); loadAdminTable(); loadRecentTable(); renderCharts();
  } catch (err) { showToast('Error', err.message, 'error'); }
}

// ==================== PHARMACY DASHBOARD ====================
async function loadPharmacyStats() {
  try {
    const medicines = await api('/api/pharmacy/medicines');
    const orders = await api('/api/pharmacy/orders');
    document.getElementById('ph-total').textContent = medicines.length;
    document.getElementById('ph-pending').textContent = orders.filter(o => o.status === 'Pending' || o.status === 'Processing').length;
    document.getElementById('ph-low').textContent = medicines.filter(m => m.stock < 50).length;
    const revenue = orders.filter(o => o.paymentStatus === 'Paid').reduce((s, o) => s + o.total, 0);
    document.getElementById('ph-revenue').textContent = '$' + revenue.toFixed(2);

    const inv = document.getElementById('pharmInventory');
    if (inv) {
      inv.innerHTML = medicines.map(m => `
        <div style="display:flex;justify-content:space-between;align-items:center;background:#f8fafc;border-radius:10px;padding:12px;">
          <div style="display:flex;align-items:center;gap:12px;">
            <img src="${m.image}" style="width:40px;height:40px;border-radius:8px;object-fit:cover;">
            <div><div style="font-weight:600;font-size:13px;">${m.name}</div><div style="font-size:12px;color:#94a3b8;">${m.category}</div></div>
          </div>
          <div style="text-align:right;">
            <div style="font-weight:700;font-size:13px;">$${m.price.toFixed(2)}</div>
            <div style="font-size:11px;${m.stock < 50 ? 'color:#c62828;' : 'color:#2e7d32;'}">${m.stock} in stock</div>
          </div>
        </div>
      `).join('');
    }

    const ord = document.getElementById('pharmOrders');
    if (ord) {
      ord.innerHTML = orders.slice(0, 10).map(o => `
        <div style="display:flex;justify-content:space-between;align-items:center;background:#f8fafc;border-radius:10px;padding:12px;">
          <div><div style="font-weight:600;font-size:13px;">Order #${o.orderId}</div><div style="font-size:12px;color:#94a3b8;">${o.items.length} items | $${o.total.toFixed(2)}</div></div>
          <span class="badge badge-${o.status === 'Delivered' ? 'completed' : o.status === 'Processing' ? 'processing' : 'pending'}">${o.status}</span>
        </div>
      `).join('');
    }
  } catch (err) { console.error(err); }
}

// ==================== PUBLIC PAGES ====================
async function loadDoctors() {
  try {
    const doctors = await api('/api/auth/users?role=doctor').catch(() => []);
    const grid = document.getElementById('doctorsGrid');
    if (!grid) return;
    const defaultDocs = [
      { userId: 'DOC001', name: 'Dr. Rajesh Sharma', specialty: 'Cardiologist', experience: '15 years', image: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=300&h=300&fit=crop', rating: 4.9 },
      { userId: 'DOC002', name: 'Dr. Priya Patel', specialty: 'Dermatologist', experience: '10 years', image: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?w=300&h=300&fit=crop', rating: 4.8 },
      { userId: 'DOC003', name: 'Dr. Amit Kumar', specialty: 'Orthopedic', experience: '12 years', image: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=300&h=300&fit=crop', rating: 4.7 },
      { userId: 'DOC004', name: 'Dr. Sunita Gupta', specialty: 'Pediatrician', experience: '8 years', image: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=300&h=300&fit=crop', rating: 4.9 },
      { userId: 'DOC005', name: 'Dr. Vikram Singh', specialty: 'Neurologist', experience: '14 years', image: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=300&h=300&fit=crop', rating: 4.8 },
      { userId: 'DOC006', name: 'Dr. Ananya Reddy', specialty: 'Gynecologist', experience: '11 years', image: 'https://images.unsplash.com/photo-1651008376811-b90baee60c1f?w=300&h=300&fit=crop', rating: 4.9 }
    ];
    const docs = doctors.length > 0 ? doctors.map(d => ({ ...d, experience: '10+ years', image: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=300&h=300&fit=crop', rating: 4.8 })) : defaultDocs;
    grid.innerHTML = docs.map(doc => `
      <div class="doctor-card">
        <img src="${doc.image}" alt="${doc.name}">
        <h3>${doc.name}</h3>
        <div class="specialty">${doc.specialty}</div>
        <div class="exp">${doc.experience}</div>
        <div class="rating"><i class="fas fa-star"></i> ${doc.rating}</div>
        <a href="/pages/login.html" class="btn btn-outline" style="width:100%;">Book Now</a>
      </div>
    `).join('');
  } catch (err) { console.error(err); }
}

async function loadMedicines() {
  try {
    const medicines = await api('/api/pharmacy/medicines');
    const grid = document.getElementById('pharmacyGrid');
    if (!grid) return;
    if (medicines.length === 0) {
      // Seed default medicines
      const defaults = [
        { medicineId: 'MED001', name: 'Paracetamol 650mg', category: 'Pain Relief', price: 5.99, stock: 150, image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&h=200&fit=crop' },
        { medicineId: 'MED002', name: 'Amoxicillin 500mg', category: 'Antibiotic', price: 12.99, stock: 80, image: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=300&h=200&fit=crop' },
        { medicineId: 'MED003', name: 'Vitamin D3 1000IU', category: 'Supplements', price: 8.99, stock: 200, image: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=300&h=200&fit=crop' },
        { medicineId: 'MED004', name: 'Cetirizine 10mg', category: 'Allergy', price: 4.99, stock: 120, image: 'https://images.unsplash.com/photo-1585435557343-3b092031a831?w=300&h=200&fit=crop' },
        { medicineId: 'MED005', name: 'Omeprazole 20mg', category: 'Digestive', price: 7.99, stock: 90, image: 'https://images.unsplash.com/photo-1631549916768-4119b2e5f926?w=300&h=200&fit=crop' },
        { medicineId: 'MED006', name: 'Ibuprofen 400mg', category: 'Pain Relief', price: 6.49, stock: 110, image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&h=200&fit=crop' },
        { medicineId: 'MED007', name: 'Metformin 500mg', category: 'Diabetes', price: 9.99, stock: 75, image: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=300&h=200&fit=crop' },
        { medicineId: 'MED008', name: 'Aspirin 75mg', category: 'Cardiac', price: 3.99, stock: 180, image: 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=300&h=200&fit=crop' }
      ];
      for (const med of defaults) {
        await api('/api/pharmacy/medicines', { method: 'POST', body: med }).catch(() => {});
      }
      const refreshed = await api('/api/pharmacy/medicines');
      renderMedicineGrid(refreshed, grid);
    } else {
      renderMedicineGrid(medicines, grid);
    }
  } catch (err) { console.error(err); }
}

function renderMedicineGrid(medicines, grid) {
  grid.innerHTML = medicines.map(med => `
    <div class="medicine-card">
      <img src="${med.image}" alt="${med.name}">
      <div class="content">
        <div class="category">${med.category}</div>
        <h3>${med.name}</h3>
        <div class="price-row">
          <span class="price">$${med.price.toFixed(2)}</span>
          <span class="stock">${med.stock} in stock</span>
        </div>
        <button onclick="addToCart('${med.medicineId}', '${med.name}', ${med.price}, '${med.image}')" class="btn btn-primary"><i class="fas fa-cart-plus"></i> Add to Cart</button>
      </div>
    </div>
  `).join('');
}

function filterPharmacy() {
  const q = document.getElementById('pharmacySearch').value.toLowerCase();
  const cards = document.querySelectorAll('.medicine-card');
  cards.forEach(card => {
    const text = card.textContent.toLowerCase();
    card.style.display = text.includes(q) ? 'block' : 'none';
  });
}

// ==================== CART & PAYMENT ====================
function addToCart(id, name, price, image) {
  const existing = cart.find(c => c.medicineId === id);
  if (existing) { existing.quantity++; }
  else { cart.push({ medicineId: id, name, price, image, quantity: 1 }); }
  showToast('Added', `${name} added to cart`);
}

function openCart() {
  renderCart();
  document.getElementById('cartModal').classList.add('show');
}

function closeCart() {
  document.getElementById('cartModal').classList.remove('show');
}

function renderCart() {
  const container = document.getElementById('cartItems');
  const totalEl = document.getElementById('cartTotal');
  if (!container) return;
  if (cart.length === 0) {
    container.innerHTML = '<div style="text-align:center;padding:24px;color:#94a3b8;">Your cart is empty</div>';
    if (totalEl) totalEl.textContent = '$0.00';
    return;
  }
  container.innerHTML = cart.map((item, i) => `
    <div class="cart-item">
      <img src="${item.image}">
      <div class="cart-item-info">
        <h4>${item.name}</h4>
        <p>$${item.price.toFixed(2)} x ${item.quantity}</p>
      </div>
      <div class="cart-item-price">$${(item.price * item.quantity).toFixed(2)}</div>
      <div class="cart-item-remove" onclick="removeCartItem(${i})"><i class="fas fa-trash"></i></div>
    </div>
  `).join('');
  const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  if (totalEl) totalEl.textContent = '$' + total.toFixed(2);
}

function removeCartItem(i) {
  cart.splice(i, 1);
  renderCart();
}

function openPayment() {
  if (cart.length === 0) { showToast('Error', 'Cart is empty!', 'error'); return; }
  const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  document.getElementById('paymentAmount').textContent = '$' + total.toFixed(2);
  document.getElementById('payAmount').textContent = '$' + total.toFixed(2);
  closeCart();
  const modal = document.getElementById('paymentModal') || document.getElementById('payModal');
  if (modal) modal.classList.add('show');
}

function closePayment() {
  const modal = document.getElementById('paymentModal') || document.getElementById('payModal');
  if (modal) modal.classList.remove('show');
}

async function processPayment(e) {
  e.preventDefault();
  const user = getUser();
  const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  try {
    await api('/api/pharmacy/orders', {
      method: 'POST',
      body: {
        userId: user ? user.userId : 'GUEST',
        items: cart,
        total,
        shippingAddress: 'Home Delivery'
      }
    });
    cart = [];
    closePayment();
    showToast('Success', 'Payment successful! Order placed.');
  } catch (err) {
    showToast('Error', err.message, 'error');
  }
}

async function processDashPayment(e) {
  e.preventDefault();
  await processPayment(e);
  showTab('orders');
}

// ==================== PRESCRIPTION VIEW ====================
async function viewPrescription(appId) {
  try {
    const presc = await api('/api/prescriptions/appointment/' + appId);
    const apps = await api('/api/appointments');
    const app = apps.find(a => a.appointmentId === appId);
    if (!presc || !app) return;

    document.getElementById('presModalContent').innerHTML = `
      <div class="prescription-paper">
        <div class="pres-header">
          <h3>Smart Hospital</h3>
          <p>Digital Prescription</p>
        </div>
        <div class="pres-row"><span>Patient:</span><span>${app.patientName}</span></div>
        <div class="pres-row"><span>Date:</span><span>${app.date}</span></div>
        <div class="pres-row"><span>Time:</span><span>${app.time}</span></div>
        <div class="pres-row"><span>Mode:</span><span>${app.mode}</span></div>
        <div class="pres-section"><h4>Description</h4><p>${app.description}</p></div>
        <div style="border-top:2px solid #f1f5f9;padding-top:16px;">
          <h4 style="color:#1976d2;font-weight:700;margin-bottom:12px;">Prescription</h4>
          ${presc.tipsOnly ? '<p style="font-style:italic;color:#94a3b8;">Tips Only - No medication</p>' : `<p><strong>Medicine:</strong> ${presc.medicine}</p><p><strong>Quantity:</strong> ${presc.quantity}</p>`}
          <div class="pres-instructions"><h4>Instructions</h4><p>${presc.instructions}</p></div>
        </div>
      </div>
      <div style="display:flex;gap:12px;margin-top:20px;">
        <button onclick="downloadPresc('${appId}')" class="btn btn-primary" style="flex:1;"><i class="fas fa-download"></i> Download PDF</button>
        <button onclick="closePresModal()" class="btn btn-outline">Close</button>
      </div>
    `;
    document.getElementById('presModal').classList.add('show');
  } catch (err) { console.error(err); }
}

function closePresModal() {
  document.getElementById('presModal').classList.remove('show');
}

function closePayModal() {
  document.getElementById('payModal').classList.remove('show');
}

async function downloadPresc(appId) {
  try {
    const presc = await api('/api/prescriptions/appointment/' + appId);
    const apps = await api('/api/appointments');
    const app = apps.find(a => a.appointmentId === appId);
    const content = `SMART HOSPITAL - DIGITAL PRESCRIPTION
======================================
Patient: ${app.patientName}
ID: ${app.patientId}
Date: ${app.date}
Time: ${app.time}
Mode: ${app.mode}

DESCRIPTION:
${app.description}

PRESCRIPTION:
${presc.tipsOnly ? 'Tips Only' : `Medicine: ${presc.medicine}\\nQuantity: ${presc.quantity}`}

INSTRUCTIONS:
${presc.instructions}

--------------------------------------
Generated: ${new Date().toLocaleString()}
Smart Hospital & Pharmacy Management`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Prescription_${app.patientName}_${app.date}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded', 'Prescription saved!');
  } catch (err) { console.error(err); }
}

// ==================== CHATBOT ====================
function toggleChatbot() {
  document.getElementById('chatbotWindow').classList.toggle('show');
}

function quickChat(msg) {
  document.getElementById('chatInput').value = msg;
  sendChatMessage();
}

function sendChatMessage() {
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if (!msg) return;

  const container = document.getElementById('chatMessages');
  container.innerHTML += `<div class="chat-msg user"><div class="chat-msg-bubble">${msg}</div></div>`;
  input.value = '';
  container.scrollTop = container.scrollHeight;

  setTimeout(() => {
    const reply = getChatbotReply(msg.toLowerCase());
    container.innerHTML += `<div class="chat-msg bot"><div class="chat-msg-avatar"><i class="fas fa-robot" style="font-size:12px;"></i></div><div class="chat-msg-bubble">${reply}</div></div>`;
    container.scrollTop = container.scrollHeight;
  }, 500);
}

function getChatbotReply(msg) {
  if (msg.includes('book') || msg.includes('appointment')) return 'You can book an appointment from the Patient Dashboard. Click "Book Appointment" in the sidebar!';
  if (msg.includes('fever') || msg.includes('symptom')) return 'For fever: 1) Stay hydrated, 2) Rest, 3) Take Paracetamol if >100.4°F. If persists >3 days, book a doctor appointment.';
  if (msg.includes('pharmacy') || msg.includes('medicine')) return 'Visit our Pharmacy page to browse and order medicines with home delivery!';
  if (msg.includes('emergency')) return 'For emergencies, call +1 (555) 911-0000 immediately. Do not wait for online consultation.';
  if (msg.includes('prescription')) return 'Doctors upload prescriptions after consultation. View them in "My Appointment History".';
  if (msg.includes('doctor')) return 'We have 50+ doctors across Cardiology, Dermatology, Orthopedics, Pediatrics, and more. Check the Doctors page!';
  if (msg.includes('hello') || msg.includes('hi')) return 'Hello! I am your Health Assistant. How can I help you today?';
  if (msg.includes('thank')) return 'You are welcome! Stay healthy. I am here 24/7 if you need anything.';
  return 'I can help with appointments, medicines, health tips, and navigation. What do you need?';
}

// ==================== TOAST ====================
function showToast(title, message, type = 'success') {
  const toast = document.getElementById('toast');
  const box = document.getElementById('toastBox');
  const icon = document.getElementById('toastIcon');
  if (!toast) return;

  document.getElementById('toastTitle').textContent = title;
  document.getElementById('toastMessage').textContent = message;

  if (type === 'error') {
    box.className = 'toast-box error';
    icon.className = 'toast-icon error';
    icon.innerHTML = '<i class="fas fa-times-circle"></i>';
  } else if (type === 'info') {
    box.className = 'toast-box info';
    icon.className = 'toast-icon info';
    icon.innerHTML = '<i class="fas fa-info-circle"></i>';
  } else {
    box.className = 'toast-box';
    icon.className = 'toast-icon success';
    icon.innerHTML = '<i class="fas fa-check-circle"></i>';
  }

  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

function handleContact(e) {
  e.preventDefault();
  showToast('Message Sent', 'We will get back to you soon!');
  e.target.reset();
}

// ==================== INIT ====================
document.addEventListener('DOMContentLoaded', () => {
  updateNav();
});