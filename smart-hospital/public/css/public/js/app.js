const API_URL = window.location.origin + '/api';

// ==================== AUTH ====================
function getToken() { return localStorage.getItem('token'); }
function getUser() { return JSON.parse(localStorage.getItem('user') || '{}'); }
function setUser(user) { localStorage.setItem('user', JSON.stringify(user)); }

async function register(data) {
  const res = await fetch(`${API_URL}/auth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const result = await res.json();
  if (res.ok) {
    localStorage.setItem('token', result.token);
    setUser(result.user);
  }
  return result;
}

async function login(data) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  const result = await res.json();
  if (res.ok) {
    localStorage.setItem('token', result.token);
    setUser(result.user);
  }
  return result;
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/';
}

function updateNav() {
  const user = getUser();
  const navAuth = document.getElementById('navAuth');
  const navUser = document.getElementById('navUser');
  if (!navAuth || !navUser) return;
  
  if (user.userId) {
    navAuth.style.display = 'none';
    navUser.style.display = 'flex';
    document.getElementById('userNameDisplay').textContent = user.name;
  } else {
    navAuth.style.display = 'flex';
    navUser.style.display = 'none';
  }
}

// ==================== APPOINTMENTS ====================
async function createAppointment(data) {
  const res = await fetch(`${API_URL}/appointments`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.json();
}

async function getAppointments() {
  const res = await fetch(`${API_URL}/appointments`);
  return res.json();
}

async function getPatientAppointments(patientId) {
  const res = await fetch(`${API_URL}/appointments/patient/${patientId}`);
  return res.json();
}

// ==================== PRESCRIPTIONS ====================
async function createPrescription(data) {
  const res = await fetch(`${API_URL}/prescriptions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.json();
}

async function getPrescriptions() {
  const res = await fetch(`${API_URL}/prescriptions`);
  return res.json();
}

async function getPrescriptionByAppointment(appointmentId) {
  const res = await fetch(`${API_URL}/prescriptions/appointment/${appointmentId}`);
  return res.json();
}

// ==================== PHARMACY ====================
async function getMedicines() {
  const res = await fetch(`${API_URL}/pharmacy/medicines`);
  return res.json();
}

async function createOrder(data) {
  const res = await fetch(`${API_URL}/pharmacy/orders`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.json();
}

async function getOrders() {
  const res = await fetch(`${API_URL}/pharmacy/orders`);
  return res.json();
}

async function getUserOrders(userId) {
  const res = await fetch(`${API_URL}/pharmacy/orders/user/${userId}`);
  return res.json();
}

// ==================== ADMIN ====================
async function getAdminStats() {
  const res = await fetch(`${API_URL}/admin/stats`);
  return res.json();
}

async function getAllUsers() {
  const res = await fetch(`${API_URL}/admin/users`);
  return res.json();
}

// ==================== TOAST ====================
function showToast(title, message, type = 'success') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  document.getElementById('toastTitle').textContent = title;
  document.getElementById('toastMessage').textContent = message;
  toast.className = 'toast show' + (type === 'error' ? ' error' : '');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

// ==================== CHATBOT ====================
function toggleChatbot() {
  const win = document.getElementById('chatbotWindow');
  win.classList.toggle('open');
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
  container.innerHTML += `<div style="display:flex;gap:8px;margin-bottom:12px;justify-content:flex-end;"><div style="background:#1976d2;color:white;padding:10px 16px;border-radius:16px;border-top-right-radius:4px;max-width:80%;font-size:14px;">${msg}</div></div>`;
  input.value = '';
  container.scrollTop = container.scrollHeight;
  
  setTimeout(() => {
    const reply = getChatbotReply(msg.toLowerCase());
    container.innerHTML += `<div style="display:flex;gap:8px;margin-bottom:12px;"><div style="width:32px;height:32px;background:linear-gradient(135deg,#1976d2,#0d47a1);border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><i class="fas fa-robot" style="color:white;font-size:12px;"></i></div><div style="background:#f3f4f6;padding:10px 16px;border-radius:16px;border-top-left-radius:4px;max-width:80%;font-size:14px;">${reply}</div></div>`;
    container.scrollTop = container.scrollHeight;
  }, 600);
}

function getChatbotReply(msg) {
  if (msg.includes('book') || msg.includes('appointment')) return 'You can book an appointment by logging in and visiting your Patient Dashboard. Click "Book Appointment" to schedule.';
  if (msg.includes('fever') || msg.includes('symptom')) return 'For fever: 1) Stay hydrated, 2) Rest, 3) Take Paracetamol if >100.4°F. If fever persists beyond 3 days, book an appointment immediately.';
  if (msg.includes('pharmacy') || msg.includes('medicine')) return 'Visit our Pharmacy page to browse and order medicines with home delivery. We have 12+ medicines in stock.';
  if (msg.includes('emergency')) return 'For emergencies, call +1 (555) 911-0000 immediately. Do not wait for online consultation.';
  if (msg.includes('prescription')) return 'After consultation, your doctor uploads prescriptions. View them in "My Appointment History" in your dashboard.';
  if (msg.includes('doctor')) return 'We have expert doctors in Cardiology, Dermatology, Orthopedics, Pediatrics, Neurology, and Gynecology.';
  if (msg.includes('hello') || msg.includes('hi')) return 'Hello! I am your Health Assistant. How can I help you today?';
  if (msg.includes('thank')) return 'You are welcome! Stay healthy. I am here 24/7 if you need anything else.';
  return 'I can help with appointments, medicines, health tips, and navigation. Please be more specific about what you need.';
}

// ==================== CART ====================
let cart = [];
function addToCart(medicine) {
  const existing = cart.find(c => c.medicineId === medicine.medicineId);
  if (existing) { existing.quantity++; }
  else { cart.push({ ...medicine, quantity: 1 }); }
  showToast('Added', `${medicine.name} added to cart`);
}

function removeFromCart(index) { cart.splice(index, 1); renderCart(); }

function renderCart() {
  const container = document.getElementById('cartItems');
  const totalEl = document.getElementById('cartTotal');
  if (!container) return;
  if (cart.length === 0) {
    container.innerHTML = '<div style="text-align:center;padding:32px;color:#9ca3af;">Your cart is empty</div>';
    if (totalEl) totalEl.textContent = '$0.00';
    return;
  }
  container.innerHTML = cart.map((item, i) => `
    <div style="display:flex;align-items:center;gap:12px;background:#f9fafb;padding:12px;border-radius:12px;">
      <img src="${item.image}" style="width:48px;height:48px;border-radius:8px;object-fit:cover;">
      <div style="flex:1;"><div style="font-weight:600;font-size:14px;">${item.name}</div><div style="font-size:12px;color:#6b7280;">$${item.price} x ${item.quantity}</div></div>
      <div style="font-weight:700;color:#1976d2;">$${(item.price * item.quantity).toFixed(2)}</div>
      <button onclick="removeFromCart(${i})" style="width:32px;height:32px;background:#fef2f2;color:#ef4444;border:none;border-radius:8px;cursor:pointer;"><i class="fas fa-trash" style="font-size:12px;"></i></button>
    </div>
  `).join('');
  const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  if (totalEl) totalEl.textContent = '$' + total.toFixed(2);
}

function openCart() { renderCart(); document.getElementById('cartModal').classList.add('active'); }
function closeCartModal() { document.getElementById('cartModal').classList.remove('active'); }

async function checkout() {
  if (cart.length === 0) { showToast('Error', 'Cart is empty!', 'error'); return; }
  const user = getUser();
  const total = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const items = cart.map(c => ({ medicineId: c.medicineId, name: c.name, price: c.price, quantity: c.quantity }));
  
  const order = await createOrder({ userId: user.userId || 'GUEST', items, total });
  if (order.orderId) {
    cart = [];
    closeCartModal();
    showToast('Order Placed', 'Payment successful! Order is being processed.');
  }
}

// ==================== PRESCRIPTION PDF ====================
function downloadPrescriptionPDF(app, presc) {
  const content = `
SMART HOSPITAL - DIGITAL PRESCRIPTION
======================================
Patient: ${app.patientName}
Patient ID: ${app.patientId}
Date: ${app.date}
Time: ${app.time}
Mode: ${app.mode}

DESCRIPTION:
${app.description}

PRESCRIPTION:
${presc ? (presc.tipsOnly ? 'Tips Only - No medication prescribed' : `Medicine: ${presc.medicine}\\nQuantity: ${presc.quantity}`) : 'No prescription available'}

INSTRUCTIONS:
${presc ? presc.instructions : 'N/A'}

--------------------------------------
Generated: ${new Date().toLocaleString()}
Smart Hospital & Pharmacy Management System
Powered by MongoDB | Node.js | Express.js
`;
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Prescription_${app.patientName}_${app.date}.txt`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Downloaded', 'Prescription downloaded!');
}

// ==================== INIT ====================
document.addEventListener('DOMContentLoaded', () => {
  updateNav();
});