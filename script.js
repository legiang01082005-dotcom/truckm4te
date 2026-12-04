// ==========================================
// TRẠNG THÁI HỆ THỐNG & KẾT NỐI FIREBASE CLOUD
// ==========================================
const FIREBASE_DB_URL = "https://truckm4te-default-rtdb.asia-southeast1.firebasedatabase.app";

let currentUser = null;
let activeTabName = 'home';
let selectedTierId = 'bat';
let selectedTrackingId = null;
let bookingMapInstance = null;
let trackingMapInstance = null;
let driverIsOnline = true;
let lastCopilotParsed = null;

const HUBS = {
  danang:    { name: "KCN Hòa Khánh, TP. Đà Nẵng", short: "Đà Nẵng", coords: [16.0544, 108.2022] },
  quangnam:  { name: "KCN Chu Lai / Tam Kỳ, Quảng Nam", short: "Quảng Nam", coords: [15.5736, 108.4740] },
  quangngai: { name: "KCN Tịnh Phong, Quảng Ngãi", short: "Quảng Ngãi", coords: [15.1214, 108.8044] },
  quynhon:   { name: "Cảng Quy Nhơn, Bình Định", short: "Quy Nhơn", coords: [13.7829, 109.2196] },
  hue:       { name: "KCN Phú Bài, TP. Huế", short: "TP. Huế", coords: [16.4637, 107.5909] },
  hanoi:     { name: "KCN Ngọc Hồi, TP. Hà Nội", short: "Hà Nội", coords: [20.9508, 105.8442] }
};

let pricingConfig = JSON.parse(localStorage.getItem('tm4_pricing_v3')) || {
  platformFeePercent: 4,
  tiers: [
    { id: 'bat',  name: 'TruckM4te Tiết Kiệm', sub: 'Thùng bạt · Xe chiều về (-30%)', icon: 'fa-truck', ratePerKm: 9500, baseFee: 350000, discountPct: 30 },
    { id: 'kin',  name: 'TruckM4te Tiêu Chuẩn', sub: 'Thùng kín chống nước (-25%)', icon: 'fa-truck-moving', ratePerKm: 11000, baseFee: 420000, discountPct: 25 },
    { id: 'lanh', name: 'TruckM4te Đông Lạnh', sub: 'Bảo ôn -18°C · Hàng tươi sống', icon: 'fa-snowflake', ratePerKm: 13500, baseFee: 550000, discountPct: 20 }
  ]
};

const defaultUsersDB = [
  {
    id: 1, fullName: "Quản Trị Viên Hệ Thống", email: "admin@truckm4te.vn",
    phone: "0905000111", password: "admin123", role: "admin",
    extraInfo: "Toàn quyền quản trị & Ví Escrow", status: "Hoạt động"
  }
];

let usersDB = JSON.parse(localStorage.getItem('tm4_users_v3')) || JSON.parse(JSON.stringify(defaultUsersDB));
let bookingsDB = JSON.parse(localStorage.getItem('tm4_bookings_v3')) || [];

function saveLocalCache() {
  localStorage.setItem('tm4_users_v3', JSON.stringify(usersDB));
  localStorage.setItem('tm4_bookings_v3', JSON.stringify(bookingsDB));
  localStorage.setItem('tm4_pricing_v3', JSON.stringify(pricingConfig));
}

async function saveDatabase() {
  saveLocalCache();
  try {
    await fetch(`${FIREBASE_DB_URL}/truckm4te_v3.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usersDB, bookingsDB, pricingConfig, updatedAt: Date.now() })
    });
  } catch (err) {
    console.warn("Lỗi đồng bộ lên Firebase:", err);
  }
}

async function syncFromCloud(isInitial = false) {
  try {
    const res = await fetch(`${FIREBASE_DB_URL}/truckm4te_v3.json?t=${Date.now()}`);
    if (!res.ok) return;
    const data = await res.json();
    if (!data) {
      if (isInitial) await saveDatabase();
      return;
    }
    const prevSnapshot = JSON.stringify({ usersDB, bookingsDB, pricingConfig });
    if (Array.isArray(data.usersDB) && data.usersDB.length > 0) usersDB = data.usersDB;
    bookingsDB = Array.isArray(data.bookingsDB) ? data.bookingsDB : [];
    if (data.pricingConfig) pricingConfig = data.pricingConfig;

    const newSnapshot = JSON.stringify({ usersDB, bookingsDB, pricingConfig });
    if (prevSnapshot !== newSnapshot || isInitial) {
      saveLocalCache();
      if (currentUser) {
        const refreshed = usersDB.find(u => u.id === currentUser.id);
        if (refreshed) {
          currentUser = refreshed;
          localStorage.setItem('tm4_session_v3', JSON.stringify(currentUser));
        }
      }
      if (activeTabName === 'driver') renderDriverView();
      if (activeTabName === 'tracking') renderTrackingView();
      if (activeTabName === 'history') renderHistoryView();
      if (activeTabName === 'fleet') renderFleetView();
      if (activeTabName === 'escrow') renderAdminEscrowView();
      if (activeTabName === 'admin') renderAdminDashboard();
      if (activeTabName === 'booking') updateProactiveBookingTip();
      updateAiNotificationBadge();
    }
  } catch (err) {
    console.warn("Chưa thể tải dữ liệu từ Firebase:", err);
  }
}

const ROLE_MENUS = {
  guest:   [{ id: 'home', label: 'Trang chủ', short: 'Trang chủ', icon: 'fa-house' }],
  shipper: [
    { id: 'booking',  label: 'Đặt xe ngay',  short: 'Đặt xe',   icon: 'fa-bolt' },
    { id: 'tracking', label: 'Theo dõi GPS', short: 'GPS',      icon: 'fa-location-dot' },
    { id: 'history',  label: 'Đơn của tôi',  short: 'Đơn hàng', icon: 'fa-receipt' }
  ],
  carrier: [
    { id: 'driver',   label: 'Nhận chuyến',  short: 'Nhận cuốc', icon: 'fa-steering-wheel' },
    { id: 'tracking', label: 'Bản đồ GPS',   short: 'GPS',       icon: 'fa-route' },
    { id: 'fleet',    label: 'Đội xe & ESG', short: 'ESG',       icon: 'fa-leaf' },
    { id: 'history',  label: 'Thu nhập',     short: 'Thu nhập',  icon: 'fa-wallet' }
  ],
  admin: [
    { id: 'admin',    label: 'Tổng quan Admin', short: 'Admin',  icon: 'fa-user-shield' },
    { id: 'escrow',   label: 'Ví Escrow',       short: 'Escrow', icon: 'fa-vault' },
    { id: 'tracking', label: 'Giám sát GPS',    short: 'GPS',    icon: 'fa-map-location-dot' },
    { id: 'fleet',    label: 'Báo cáo ESG',     short: 'ESG',    icon: 'fa-leaf' }
  ]
};

function getEffectiveRole() { return currentUser ? currentUser.role : 'guest'; }

function calcDistanceKm(originKey, destKey) {
  if (originKey === destKey) return 25;
  const a = HUBS[originKey].coords, b = HUBS[destKey].coords;
  const R = 6371, dLat = (b[0] - a[0]) * Math.PI / 180, dLon = (b[1] - a[1]) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return Math.max(30, Math.round(2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s)) * 1.25));
}

function calcTierPrice(tier, km, weight) {
  return Math.round((tier.baseFee + (km * tier.ratePerKm) + (weight * 60000)) / 50000) * 50000;
}

// ==========================================
// 1. ĐIỀU HƯỚNG & PHÂN QUYỀN
// ==========================================
function renderNavigation() {
  const role = getEffectiveRole();
  const menus = ROLE_MENUS[role];
  const banner = document.getElementById('topRoleBanner');
  document.getElementById('topBannerText').textContent = "TruckM4te";
  if (role === 'admin') banner.className = "bg-amber-900 text-amber-100 text-[11px] sm:text-xs py-1.5 px-3 text-center font-medium border-b border-amber-800 flex items-center justify-center gap-2";
  else if (role === 'carrier') banner.className = "bg-slate-900 text-emerald-100 text-[11px] sm:text-xs py-1.5 px-3 text-center font-medium border-b border-slate-800 flex items-center justify-center gap-2";
  else banner.className = "bg-emerald-900 text-emerald-100 text-[11px] sm:text-xs py-1.5 px-3 text-center font-medium border-b border-emerald-800 flex items-center justify-center gap-2";

  document.getElementById('desktopNav').innerHTML = menus.map(m => {
    const isActive = m.id === activeTabName;
    const isAmber = m.id === 'escrow' || m.id === 'admin';
    const cls = isAmber
      ? (isActive ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'text-amber-800 hover:bg-amber-50')
      : (isActive ? 'bg-emerald-50 text-emerald-700' : 'hover:text-emerald-600');
    return `<button onclick="switchTab('${m.id}')" class="px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 ${cls}"><i class="fa-solid ${m.icon} text-xs"></i> ${m.label}</button>`;
  }).join('');

  document.getElementById('mobileDrawerGrid').innerHTML = menus.map(m => `
    <button onclick="switchTab('${m.id}')" class="flex items-center gap-2 p-2.5 rounded-xl text-left ${m.id === activeTabName ? 'bg-emerald-50 text-emerald-700' : 'hover:bg-slate-50'}">
      <i class="fa-solid ${m.icon} w-4 text-center text-emerald-600"></i> ${m.label}
    </button>
  `).join('');

  const bnav = document.getElementById('mobileBottomNav');
  if (role === 'guest') {
    bnav.classList.add('hidden');
  } else {
    bnav.classList.remove('hidden');
    bnav.className = `lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 px-1 py-1.5 grid grid-cols-${Math.min(4, menus.length)} text-[10px] font-bold text-slate-500 shadow-lg`;
    bnav.innerHTML = menus.slice(0, 4).map(m => `
      <button onclick="switchTab('${m.id}')" class="flex flex-col items-center justify-center py-1 rounded-xl ${m.id === activeTabName ? 'text-emerald-700 bg-emerald-50/80' : ''}">
        <i class="fa-solid ${m.icon} text-sm mb-0.5"></i><span>${m.short}</span>
      </button>
    `).join('');
  }
}

function goHomeByRole() {
  const r = getEffectiveRole();
  if (r === 'admin') switchTab('admin');
  else if (r === 'carrier') switchTab('driver');
  else if (r === 'shipper') switchTab('booking');
  else switchTab('home');
}

function switchTab(tabName) {
  const role = getEffectiveRole();
  if (role === 'guest' && tabName !== 'home') {
    alert("Vui lòng Đăng nhập hoặc Đăng ký tài khoản để sử dụng tính năng này!");
    openAuthModal('login');
    return;
  }
  if ((tabName === 'escrow' || tabName === 'admin') && role !== 'admin') return alert("Chức năng này chỉ dành riêng cho Quản trị viên (Admin)!");
  if (tabName === 'booking' && role !== 'shipper') return;
  if (tabName === 'driver' && role !== 'carrier') return;
  if (tabName === 'fleet' && role === 'shipper') return;

  activeTabName = tabName;
  closeMobileMenu();
  document.querySelectorAll('.view-panel').forEach(p => { p.classList.add('hidden'); p.classList.remove('block'); });
  const target = document.getElementById(`view-${tabName}`);
  if (target) { target.classList.remove('hidden'); target.classList.add('block'); }

  renderNavigation();
  if (tabName === 'booking') recalculateBookingQuote();
  if (tabName === 'driver') renderDriverView();
  if (tabName === 'tracking') renderTrackingView();
  if (tabName === 'history') renderHistoryView();
  if (tabName === 'fleet') renderFleetView();
  if (tabName === 'escrow') renderAdminEscrowView();
  if (tabName === 'admin') renderAdminDashboard();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMobileMenu() {
  const d = document.getElementById('mobileMenuDrawer');
  const i = document.getElementById('mobileMenuIcon');
  d.classList.toggle('hidden');
  i.className = d.classList.contains('hidden') ? "fa-solid fa-bars text-base" : "fa-solid fa-xmark text-lg";
}

function closeMobileMenu() {
  document.getElementById('mobileMenuDrawer')?.classList.add('hidden');
  const i = document.getElementById('mobileMenuIcon');
  if (i) i.className = "fa-solid fa-bars text-base";
}

// ==========================================
// 2. ĐẶT XE THẬT (CHỦ HÀNG) + GỢI Ý CHỦ ĐỘNG
// ==========================================
function updateProactiveBookingTip() {
  const tipEl = document.getElementById('bookingCopilotTip');
  if (!tipEl) return;
  const originKey = document.getElementById('bookOrigin').value;
  const destKey = document.getElementById('bookDest').value;
  const cargo = (document.getElementById('bookCargo').value || '').toLowerCase();
  const km = calcDistanceKm(originKey, destKey);
  const matchingCarriers = getMatchingOnlineCarriers(originKey, destKey);
  let tip = '';
  if ((cargo.includes('hải sản') || cargo.includes('tươi') || cargo.includes('thịt') || cargo.includes('trái cây')) && selectedTierId !== 'lanh') {
    tip = `<b>AI Copilot gợi ý:</b> Hàng tươi sống nên chọn hạng <b>TruckM4te Đông Lạnh (-18°C)</b> cho hành trình ${km} km.`;
  } else if (matchingCarriers.length > 0) {
    tip = `<b>AI Copilot phát hiện:</b> Hiện có <b>${matchingCarriers.length} nhà xe đang Online</b> sẵn sàng nhận tuyến <b>${HUBS[originKey].short} ➔ ${HUBS[destKey].short}</b>!`;
  } else if (km >= 400 && selectedTierId === 'bat') {
    tip = `<b>AI Copilot gợi ý:</b> Tuyến dài ${km} km, bạn nên cân nhắc <b>TruckM4te Tiêu Chuẩn (Thùng kín)</b> để tránh mưa nắng.`;
  }
  if (tip) {
    tipEl.innerHTML = `<i class="fa-solid fa-lightbulb text-amber-500 mt-0.5 shrink-0"></i><span>${tip}</span>`;
    tipEl.classList.remove('hidden');
  } else {
    tipEl.classList.add('hidden');
  }
}

function recalculateBookingQuote() {
  const originKey = document.getElementById('bookOrigin').value;
  const destKey = document.getElementById('bookDest').value;
  const weight = parseFloat(document.getElementById('bookWeight').value) || 5;
  const km = calcDistanceKm(originKey, destKey);
  document.getElementById('quoteDistanceBadge').textContent = `${km} km · Giảm ${Math.round(km * 0.37)} kg CO₂`;
  document.getElementById('vehicleTierList').innerHTML = pricingConfig.tiers.map(t => {
    const price = calcTierPrice(t, km, weight);
    const active = t.id === selectedTierId;
    return `
      <div onclick="selectVehicleTier('${t.id}')" class="cursor-pointer p-3 rounded-2xl border-2 transition flex items-center justify-between ${active ? 'border-emerald-600 bg-emerald-50/70 shadow-sm' : 'border-slate-200 bg-white hover:border-emerald-300'}">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl ${active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'} flex items-center justify-center text-base"><i class="fa-solid ${t.icon}"></i></div>
          <div><div class="font-extrabold text-xs text-slate-900">${t.name}</div><div class="text-[11px] text-slate-500">${t.sub}</div></div>
        </div>
        <div class="text-right">
          <div class="font-black text-sm text-emerald-700">${price.toLocaleString('vi-VN')} đ</div>
          <span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">-${t.discountPct}%</span>
        </div>
      </div>
    `;
  }).join('');
  const chosen = pricingConfig.tiers.find(t => t.id === selectedTierId) || pricingConfig.tiers[0];
  const finalPrice = calcTierPrice(chosen, km, weight);
  const marketPrice = Math.round((finalPrice / (1 - chosen.discountPct / 100)) / 50000) * 50000;
  document.getElementById('quoteFinalPrice').textContent = finalPrice.toLocaleString('vi-VN') + " đ";
  document.getElementById('quoteMarketStrike').textContent = marketPrice.toLocaleString('vi-VN') + " đ";
  updateProactiveBookingTip();
  setTimeout(() => renderBookingPreviewMap(originKey, destKey), 60);
}

function selectVehicleTier(id) { selectedTierId = id; recalculateBookingQuote(); }

function renderBookingPreviewMap(originKey, destKey) {
  const mapEl = document.getElementById('bookingPreviewMap');
  if (!mapEl || typeof L === 'undefined') return;
  if (bookingMapInstance) { bookingMapInstance.remove(); bookingMapInstance = null; }
  const o = HUBS[originKey], d = HUBS[destKey];
  bookingMapInstance = L.map('bookingPreviewMap').setView(o.coords, 7);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(bookingMapInstance);
  L.circleMarker(o.coords, { radius: 8, fillColor: "#059669", color: "#fff", weight: 2, fillOpacity: 1 }).addTo(bookingMapInstance).bindPopup(`<b>Lấy hàng:</b> ${o.name}`);
  L.circleMarker(d.coords, { radius: 8, fillColor: "#ef4444", color: "#fff", weight: 2, fillOpacity: 1 }).addTo(bookingMapInstance).bindPopup(`<b>Giao hàng:</b> ${d.name}`);
  L.polyline([o.coords, d.coords], { color: '#059669', weight: 4, dashArray: '8, 8' }).addTo(bookingMapInstance);
  if (originKey !== destKey) bookingMapInstance.fitBounds(L.latLngBounds([o.coords, d.coords]), { padding: [35, 35] });
}

async function bookTruckNow() {
  if (!currentUser || currentUser.role !== 'shipper') return alert("Vui lòng đăng nhập tài khoản Chủ hàng để đặt xe!");
  const originKey = document.getElementById('bookOrigin').value;
  const destKey = document.getElementById('bookDest').value;
  if (originKey === destKey) return alert("Điểm lấy hàng và Điểm giao hàng không được trùng nhau!");
  const weight = parseFloat(document.getElementById('bookWeight').value) || 6;
  const cargo = document.getElementById('bookCargo').value.trim() || "Hàng bách hóa";
  const km = calcDistanceKm(originKey, destKey);
  const tier = pricingConfig.tiers.find(t => t.id === selectedTierId) || pricingConfig.tiers[0];
  const price = calcTierPrice(tier, km, weight);
  const newCode = "TM-" + Math.floor(100 + Math.random() * 899);
  const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  bookingsDB.unshift({
    code: newCode, shipperId: currentUser.id, shipper: currentUser.fullName,
    carrierId: null, carrier: "Đang chờ Nhà xe nhận chuyến...", plate: "Chưa ghép",
    originKey, destKey, route: `${HUBS[originKey].short} ➔ ${HUBS[destKey].short}`,
    distanceKm: km, tierName: tier.name, cargo: `${weight} Tấn ${cargo}`,
    rawPrice: price, co2Saved: Math.round(km * 0.37), status: "pending", progress: 10,
    province: HUBS[originKey].name, location: "Đã phát đơn thật tới các Nhà xe đang Online",
    eta: "Đang chờ Nhà xe xác nhận", escrowStatus: "Chờ khớp tài xế",
    coords: { origin: HUBS[originKey].coords, current: HUBS[originKey].coords, dest: HUBS[destKey].coords },
    steps: [
      { time: nowStr, title: `Chủ hàng đặt xe giá cố định (${price.toLocaleString('vi-VN')}đ)`, desc: `${tier.name} · ${weight}T ${cargo} (${km} km).`, done: true, current: true },
      { time: "Chờ", title: "Nhà xe nhận chuyến & Bốc hàng", desc: "Đơn đang hiển thị trên màn hình Nhà xe.", done: false },
      { time: "Chờ", title: `Giao hàng tại ${HUBS[destKey].short} & e-POD`, desc: "Hoàn tất và tất toán Escrow.", done: false }
    ]
  });
  selectedTrackingId = newCode;
  await saveDatabase();
  alert(`✅ Đặt xe thành công! Mã đơn: #${newCode}\nĐơn hàng thật đã được gửi ngay tới các Nhà xe đang Online.`);
  switchTab('tracking');
}

// ==========================================
// 3. NHẬN CHUYẾN THẬT & CÀI ĐẶT TUYẾN CHIỀU VỀ (NHÀ XE)
// ==========================================
async function toggleDriverOnline() {
  driverIsOnline = !driverIsOnline;
  if (currentUser && currentUser.role === 'carrier') {
    const u = usersDB.find(x => x.id === currentUser.id);
    if (u) { u.isOnline = driverIsOnline; currentUser.isOnline = driverIsOnline; await saveDatabase(); }
  }
  const dot = document.getElementById('driverOnlineDot');
  const lbl = document.getElementById('driverStatusLabel');
  const btn = document.getElementById('btnToggleOnline');
  dot.className = driverIsOnline ? "w-3 h-3 rounded-full bg-emerald-400 animate-pulse" : "w-3 h-3 rounded-full bg-slate-500";
  lbl.textContent = driverIsOnline ? "Đang bật nhận chuyến (Online)" : "Đang tắt nhận chuyến (Offline)";
  btn.className = driverIsOnline ? "w-full md:w-auto px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs transition" : "w-full md:w-auto px-5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 font-extrabold text-xs transition";
  btn.innerHTML = `<i class="fa-solid fa-power-off mr-1"></i> ${driverIsOnline ? 'Đang Online (Bấm để tắt)' : 'Đang Offline (Bấm để bật)'}`;
  renderDriverView();
  updateAiNotificationBadge();
}

async function updateCarrierReturnRoute() {
  if (!currentUser || currentUser.role !== 'carrier') return;
  const o = document.getElementById('driverRouteOrigin')?.value || 'danang';
  const d = document.getElementById('driverRouteDest')?.value || 'quynhon';
  const u = usersDB.find(x => x.id === currentUser.id);
  if (u) {
    u.originHub = o; u.destHub = d;
    currentUser.originHub = o; currentUser.destHub = d;
    localStorage.setItem('tm4_session_v3', JSON.stringify(currentUser));
    await saveDatabase();
    alert(`Đã cập nhật tuyến chiều về của bạn: ${HUBS[o].short} ➔ ${HUBS[d].short}! AI Copilot sẽ ưu tiên giới thiệu bạn cho Chủ hàng trên tuyến này.`);
  }
}

function renderDriverView() {
  if (!currentUser) return;
  driverIsOnline = currentUser.isOnline !== false;
  const oHub = currentUser.originHub || 'danang';
  const dHub = currentUser.destHub || 'quynhon';
  document.getElementById('driverVehicleInfo').innerHTML = `
    ${currentUser.fullName} · ${currentUser.extraInfo || 'Xe tải chiều về'}
    <div class="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
      <span class="text-slate-400">Tuyến chiều về:</span>
      <select id="driverRouteOrigin" class="bg-slate-800 text-white px-2 py-1 rounded-lg border border-slate-700 outline-none">
        ${Object.keys(HUBS).map(k => `<option value="${k}" ${k === oHub ? 'selected' : ''}>${HUBS[k].short}</option>`).join('')}
      </select>
      <span>➔</span>
      <select id="driverRouteDest" class="bg-slate-800 text-white px-2 py-1 rounded-lg border border-slate-700 outline-none">
        ${Object.keys(HUBS).map(k => `<option value="${k}" ${k === dHub ? 'selected' : ''}>${HUBS[k].short}</option>`).join('')}
      </select>
      <button onclick="updateCarrierReturnRoute()" class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold">Lưu tuyến</button>
    </div>
  `;
  const activeJob = bookingsDB.find(b => b.carrierId === currentUser.id && ['driver_accepted', 'picked_up', 'in_transit'].includes(b.status));
  const activeBox = document.getElementById('driverActiveJobBox');
  if (activeJob) {
    activeBox.classList.remove('hidden');
    const netEarn = Math.round(activeJob.rawPrice * (1 - pricingConfig.platformFeePercent / 100));
    let nextBtnText = "Xác nhận: Đã bốc hàng", nextStatus = "picked_up";
    if (activeJob.status === 'picked_up') { nextBtnText = "Xác nhận: Đang vận chuyển"; nextStatus = "in_transit"; }
    else if (activeJob.status === 'in_transit') { nextBtnText = "Hoàn tất giao hàng (e-POD)"; nextStatus = "completed"; }
    activeBox.innerHTML = `
      <div class="bg-emerald-50 border-2 border-emerald-500 rounded-3xl p-5 shadow-sm space-y-3">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-600 text-white">CHUYẾN ĐANG CHẠY #${activeJob.code}</span>
          <span class="text-sm font-black text-emerald-800">Thực nhận: ${netEarn.toLocaleString('vi-VN')} đ</span>
        </div>
        <div class="text-base font-black text-slate-900">${activeJob.route} (${activeJob.distanceKm} km) · ${activeJob.cargo}</div>
        <div class="text-xs text-slate-600">Chủ hàng: <b>${activeJob.shipper}</b> · Hạng xe: <b>${activeJob.tierName}</b></div>
        <div class="flex flex-col sm:flex-row gap-2 pt-2">
          <button onclick="driverAdvanceJob('${activeJob.code}', '${nextStatus}')" class="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs">${nextBtnText}</button>
          <button onclick="selectTracking('${activeJob.code}'); switchTab('tracking');" class="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 rounded-xl font-bold text-xs">Mở bản đồ GPS</button>
        </div>
      </div>
    `;
  } else activeBox.classList.add('hidden');

  const grid = document.getElementById('driverPendingJobsGrid');
  if (!driverIsOnline) { grid.innerHTML = `<div class="col-span-3 text-center py-10 bg-white rounded-3xl border border-slate-200 text-xs text-slate-400">Bạn đang ở chế độ Offline.</div>`; return; }
  const pending = bookingsDB.filter(b => b.status === 'pending');
  if (pending.length === 0) { grid.innerHTML = `<div class="col-span-3 text-center py-10 bg-white rounded-3xl border border-slate-200 text-xs text-slate-400">Hiện chưa có đơn hàng mới nào từ Chủ hàng.</div>`; return; }
  grid.innerHTML = pending.map(job => {
    const netEarn = Math.round(job.rawPrice * (1 - pricingConfig.platformFeePercent / 100));
    return `
      <div class="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
        <div>
          <div class="flex justify-between items-center mb-2"><span class="font-mono font-black text-xs text-emerald-700">#${job.code}</span><span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">${job.distanceKm} km</span></div>
          <h4 class="font-black text-slate-900 text-sm">${job.route}</h4>
          <p class="text-xs text-slate-500 mt-1">${job.cargo} · ${job.tierName}</p>
          <p class="text-[11px] text-slate-400 mt-1">Chủ hàng: <b>${job.shipper}</b></p>
          <div class="mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 flex justify-between items-center text-xs">
            <span class="text-slate-600">Thực nhận (sau phí ${pricingConfig.platformFeePercent}%):</span>
            <b class="text-emerald-700 text-sm">${netEarn.toLocaleString('vi-VN')} đ</b>
          </div>
        </div>
        <button onclick="driverAcceptJob('${job.code}')" class="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-extrabold text-xs"><i class="fa-solid fa-check mr-1"></i> Nhận chuyến ngay</button>
      </div>
    `;
  }).join('');
}

async function driverAcceptJob(code) {
  await syncFromCloud(false);
  const job = bookingsDB.find(b => b.code === code && b.status === 'pending');
  if (!job) return alert("Đơn này đã được nhà xe khác nhận hoặc không còn tồn tại!");
  const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  job.status = 'driver_accepted'; job.carrierId = currentUser.id; job.carrier = currentUser.fullName;
  job.plate = currentUser.extraInfo || "Xe tải chiều về"; job.progress = 25; job.escrowStatus = "Đang khóa quỹ Escrow";
  job.location = `Nhà xe ${currentUser.fullName} đã nhận chuyến`; job.eta = "Đang đến điểm lấy hàng";
  job.steps[0].current = false;
  job.steps[1] = { time: nowStr, title: `Nhà xe ${currentUser.fullName} đã nhận chuyến`, desc: `Phương tiện: ${job.plate}.`, done: true, current: true };
  await saveDatabase();
  if (activeTabName === 'driver') renderDriverView();
  updateAiNotificationBadge();
  alert(`✅ Bạn đã nhận thành công chuyến #${code}!`);
}

async function driverAdvanceJob(code, nextStatus) {
  const job = bookingsDB.find(b => b.code === code);
  if (!job) return;
  const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  job.status = nextStatus;
  if (nextStatus === 'picked_up') { job.progress = 50; job.location = "Đã bốc hàng lên xe, chuẩn bị xuất bến"; }
  else if (nextStatus === 'in_transit') {
    job.progress = 75;
    job.coords.current = [(job.coords.origin[0] + job.coords.dest[0]) / 2, (job.coords.origin[1] + job.coords.dest[1]) / 2];
    job.province = `Đang di chuyển trên tuyến ${job.route}`; job.location = "Xe đang vận chuyển trên lộ trình chính";
  } else if (nextStatus === 'completed') {
    job.progress = 100; job.coords.current = job.coords.dest; job.province = `Đã giao tại ${HUBS[job.destKey].short}`;
    job.location = "Hoàn tất giao hàng (e-POD)"; job.eta = "Hoàn tất"; job.escrowStatus = "Chờ Admin giải ngân e-POD";
    job.steps.forEach(s => { s.done = true; s.current = false; });
    job.steps[job.steps.length - 1] = { time: nowStr, title: "Đã giao hàng thành công (e-POD)", desc: "Chờ Admin duyệt giải ngân.", done: true, current: true };
    alert(`🎉 Chuyến #${code} đã hoàn tất giao hàng!`);
  }
  await saveDatabase();
  renderDriverView();
}

// ==========================================
// 4. GPS, LỊCH SỬ & ESG
// ==========================================
function getVisibleBookingsForCurrentUser() {
  const r = getEffectiveRole();
  if (r === 'admin') return bookingsDB;
  if (r === 'shipper') return bookingsDB.filter(b => b.shipperId === currentUser.id);
  if (r === 'carrier') return bookingsDB.filter(b => b.carrierId === currentUser.id);
  return [];
}

function renderTrackingView() {
  const role = getEffectiveRole();
  const visible = getVisibleBookingsForCurrentUser();
  const listEl = document.getElementById('trackingOrderList');
  const detailEl = document.getElementById('trackingDetailPanel');
  if (visible.length === 0) {
    listEl.innerHTML = `<div class="p-4 rounded-2xl bg-white border border-slate-200 text-xs text-slate-400 text-center">Chưa có chuyến xe nào.</div>`;
    detailEl.innerHTML = `<div class="text-center py-14 text-slate-400 text-xs">Chưa có dữ liệu GPS để hiển thị.</div>`;
    return;
  }
  if (!visible.some(o => o.code === selectedTrackingId)) selectedTrackingId = visible[0].code;
  listEl.innerHTML = visible.map(order => `
    <div onclick="selectTracking('${order.code}')" class="cursor-pointer p-4 rounded-2xl border transition ${order.code === selectedTrackingId ? 'bg-emerald-50/70 border-emerald-500 shadow-sm' : 'bg-white border-slate-200 hover:border-emerald-300'}">
      <div class="flex justify-between items-center mb-1"><span class="font-mono font-black text-xs text-emerald-800">#${order.code}</span><span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${order.progress === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}">${order.progress === 100 ? 'Hoàn tất' : order.progress + '%'}</span></div>
      <p class="font-extrabold text-sm text-slate-900">${order.route}</p>
      <p class="text-[11px] font-semibold text-emerald-700 mt-1"><i class="fa-solid fa-location-dot mr-1"></i> ${order.province}</p>
    </div>
  `).join('');
  const order = visible.find(o => o.code === selectedTrackingId) || visible[0];
  const stepsHtml = order.steps.map(st => `
    <div class="relative pl-6 pb-4 border-l-2 ${st.done ? 'border-emerald-500' : 'border-slate-200'} last:pb-0">
      <span class="absolute -left-[9px] top-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${st.current ? 'bg-emerald-600 text-white ring-4 ring-emerald-100' : (st.done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500')}">${st.done ? '<i class="fa-solid fa-check"></i>' : ''}</span>
      <div class="flex justify-between items-center"><h5 class="text-xs font-extrabold ${st.done ? 'text-slate-900' : 'text-slate-400'}">${st.title}</h5><span class="text-[11px] font-mono font-bold text-emerald-700">${st.time}</span></div>
      <p class="text-[11px] text-slate-500 mt-0.5">${st.desc}</p>
    </div>
  `).join('');
  const badge = role === 'admin'
    ? `<span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800"><i class="fa-solid fa-vault mr-1"></i>${order.escrowStatus}</span>`
    : `<span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">${order.progress === 100 ? 'Đã giao hàng' : (order.status === 'pending' ? 'Đang chờ Nhà xe' : 'Đang vận chuyển')}</span>`;
  detailEl.innerHTML = `
    <div class="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pb-4 border-b border-slate-100">
      <div><div class="flex flex-wrap items-center gap-2"><span class="font-mono font-black text-base text-emerald-700">#${order.code}</span>${badge}</div><h3 class="text-base sm:text-lg font-black text-slate-900 mt-1">${order.route} · ${order.cargo}</h3></div>
      <div class="sm:text-right"><span class="text-[10px] uppercase font-bold text-slate-400 block">Giá niêm yết</span><span class="text-base font-black text-slate-900">${order.rawPrice.toLocaleString('vi-VN')} đ</span></div>
    </div>
    <div class="space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl text-xs">
        <span class="font-bold text-emerald-900"><i class="fa-solid fa-location-crosshairs mr-1"></i> ${order.province}</span>
        <span class="text-[11px] text-emerald-700 font-semibold">Nhà xe: <b>${order.carrier}</b></span>
      </div>
      <div id="liveOrderMap" class="w-full h-60 sm:h-72 rounded-2xl border border-slate-300 overflow-hidden"></div>
    </div>
    <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
      <div class="flex justify-between text-xs font-bold"><span class="text-emerald-700">${order.location}</span><span>${order.progress}%</span></div>
      <div class="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden"><div class="bg-emerald-600 h-full rounded-full" style="width:${order.progress}%"></div></div>
      <div class="flex justify-between text-[11px] text-slate-500"><span>Chủ hàng: <b>${order.shipper}</b></span><span>${order.eta}</span></div>
    </div>
    <div><h4 class="text-xs font-extrabold uppercase text-slate-500 mb-3">Tiến trình chuyến xe</h4><div class="ml-2">${stepsHtml}</div></div>
  `;
  setTimeout(() => initOrderMap(order), 80);
}

function initOrderMap(order) {
  const mapEl = document.getElementById('liveOrderMap');
  if (!mapEl || typeof L === 'undefined') return;
  if (trackingMapInstance) { trackingMapInstance.remove(); trackingMapInstance = null; }
  trackingMapInstance = L.map('liveOrderMap').setView(order.coords.current, 8);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(trackingMapInstance);
  L.circleMarker(order.coords.origin, { radius: 7, fillColor: "#0f172a", color: "#fff", weight: 2, fillOpacity: 1 }).addTo(trackingMapInstance).bindPopup("Điểm lấy hàng");
  L.circleMarker(order.coords.dest, { radius: 7, fillColor: "#dc2626", color: "#fff", weight: 2, fillOpacity: 1 }).addTo(trackingMapInstance).bindPopup("Điểm giao hàng");
  L.polyline([order.coords.origin, order.coords.current], { color: '#059669', weight: 4 }).addTo(trackingMapInstance);
  L.polyline([order.coords.current, order.coords.dest], { color: '#10b981', weight: 3, dashArray: '8, 8' }).addTo(trackingMapInstance);
  const ic = L.divIcon({ className: 'truck-gps-marker', html: '<i class="fa-solid fa-truck text-xs"></i>', iconSize: [32, 32], iconAnchor: [16, 16] });
  L.marker(order.coords.current, { icon: ic }).addTo(trackingMapInstance).bindPopup(`<b>#${order.code}</b><br/>${order.province}`).openPopup();
  trackingMapInstance.fitBounds(L.latLngBounds([order.coords.origin, order.coords.current, order.coords.dest]), { padding: [30, 30] });
}

function selectTracking(code) { selectedTrackingId = code; renderTrackingView(); }

function searchTrackingOrder() {
  const q = document.getElementById('trackingSearchInput').value.trim().toUpperCase().replace('#', '');
  const found = getVisibleBookingsForCurrentUser().find(o => o.code.includes(q));
  if (found) { selectedTrackingId = found.code; renderTrackingView(); }
  else alert("Không tìm thấy mã đơn trong danh sách của bạn!");
}

function renderHistoryView() {
  const isCarrier = getEffectiveRole() === 'carrier';
  const list = getVisibleBookingsForCurrentUser();
  document.getElementById('historyTitle').textContent = isCarrier ? "Thu nhập & Chuyến đã nhận" : "Đơn đặt xe của tôi";
  document.getElementById('historySub').textContent = isCarrier ? "Thống kê doanh thu thực tế từ các cuốc xe bạn đã nhận." : "Danh sách toàn bộ chuyến xe bạn đã đặt.";
  document.getElementById('historyRolePill').textContent = isCarrier ? `Nhà xe: ${currentUser.fullName}` : `Chủ hàng: ${currentUser.fullName}`;
  const totalValue = list.reduce((a, b) => a + b.rawPrice, 0);
  document.getElementById('historyStatsGrid').innerHTML = isCarrier
    ? `<div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Chuyến đã nhận</span><div class="text-2xl font-black text-slate-800 mt-1">${list.length} chuyến</div></div>
       <div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Thu nhập thực nhận</span><div class="text-2xl font-black text-emerald-700 mt-1">${Math.round(totalValue * (1 - pricingConfig.platformFeePercent / 100)).toLocaleString('vi-VN')} đ</div></div>
       <div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">CO₂ đã cắt giảm</span><div class="text-2xl font-black text-emerald-600 mt-1">${list.reduce((a, b) => a + (b.co2Saved || 0), 0)} kg</div></div>`
    : `<div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Tổng đơn đã đặt</span><div class="text-2xl font-black text-slate-800 mt-1">${list.length} đơn</div></div>
       <div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Tổng cước phí</span><div class="text-2xl font-black text-emerald-700 mt-1">${totalValue.toLocaleString('vi-VN')} đ</div></div>
       <div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Ước tính tiết kiệm</span><div class="text-2xl font-black text-emerald-600 mt-1">${Math.round(totalValue * 0.3).toLocaleString('vi-VN')} đ</div></div>`;
  const tbody = document.getElementById('historyTableBody');
  tbody.innerHTML = list.length === 0 ? `<tr><td colspan="6" class="p-8 text-center text-slate-400">Chưa có chuyến hàng nào.</td></tr>` : list.map(b => `
    <tr>
      <td class="p-3 font-mono font-bold">#${b.code}</td>
      <td class="p-3 font-semibold">${b.route} (${b.distanceKm} km)</td>
      <td class="p-3"><div>${b.tierName}</div><div class="text-slate-400">${b.cargo}</div></td>
      <td class="p-3 font-bold text-emerald-700">${b.rawPrice.toLocaleString('vi-VN')} đ</td>
      <td class="p-3"><span class="px-2 py-0.5 rounded font-bold ${b.progress === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}">${b.progress === 100 ? 'Hoàn tất' : b.progress + '%'}</span></td>
      <td class="p-3"><button onclick="selectTracking('${b.code}'); switchTab('tracking');" class="text-emerald-700 font-bold underline">Xem GPS</button></td>
    </tr>
  `).join('');
}

function renderFleetView() {
  const list = getVisibleBookingsForCurrentUser();
  const totalCo2 = list.reduce((a, b) => a + (b.co2Saved || 0), 0);
  const totalKm = list.reduce((a, b) => a + (b.distanceKm || 0), 0);
  document.getElementById('fleetEsgCards').innerHTML = `
    <div class="bg-gradient-to-br from-emerald-800 to-teal-900 text-white p-6 rounded-3xl shadow-md"><span class="text-xs font-bold uppercase text-emerald-200">Lượng CO₂ cắt giảm</span><div class="text-3xl font-black mt-2">${totalCo2} <span class="text-base font-normal">kg CO₂</span></div><p class="text-xs text-emerald-100 mt-2">Tính trên ${list.length} chuyến ghép.</p></div>
    <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm"><span class="text-xs font-bold uppercase text-slate-400">Km chạy rỗng lấp đầy</span><div class="text-3xl font-black text-slate-800 mt-2">${totalKm.toLocaleString('vi-VN')} km</div></div>
    <div class="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between"><div><span class="text-xs font-bold uppercase text-slate-400">Chứng nhận xanh GRI 305</span><p class="text-xs text-slate-600 mt-1">Xuất báo cáo ESG cho đối tác B2B.</p></div><button onclick="alert('Đang xuất báo cáo ESG (${totalCo2} kg CO2)...')" class="w-full bg-emerald-600 text-white py-2.5 rounded-xl text-xs font-bold hover:bg-emerald-700 mt-4"><i class="fa-solid fa-file-arrow-down mr-1"></i> Tải báo cáo ESG</button></div>
  `;
}

// ==========================================
// 5. ADMIN & VÍ ESCROW (ĐỘC QUYỀN ADMIN)
// ==========================================
function renderAdminEscrowView() {
  const locked = bookingsDB.filter(x => x.escrowStatus.includes('khóa') || x.escrowStatus.includes('Chờ Admin'));
  const done = bookingsDB.filter(x => x.escrowStatus === 'Đã giải ngân e-POD');
  const lockedSum = locked.reduce((a, b) => a + b.rawPrice, 0);
  const doneSum = done.reduce((a, b) => a + b.rawPrice, 0);
  const feeTotal = Math.round((lockedSum + doneSum) * (pricingConfig.platformFeePercent / 100));
  document.getElementById('escrowAdminKpis').innerHTML = `
    <div class="bg-white p-5 rounded-2xl border border-amber-200"><span class="text-xs text-slate-400 font-bold uppercase">Tiền đang giữ (Escrow)</span><div class="text-2xl font-black text-amber-700 mt-1">${lockedSum.toLocaleString('vi-VN')} đ</div></div>
    <div class="bg-white p-5 rounded-2xl border border-emerald-200"><span class="text-xs text-slate-400 font-bold uppercase">Đã giải ngân e-POD</span><div class="text-2xl font-black text-emerald-700 mt-1">${doneSum.toLocaleString('vi-VN')} đ</div></div>
    <div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Phí sàn (${pricingConfig.platformFeePercent}%)</span><div class="text-2xl font-black text-slate-900 mt-1">+${feeTotal.toLocaleString('vi-VN')} đ</div></div>
  `;
  const tbody = document.getElementById('escrowLedgerBody');
  tbody.innerHTML = bookingsDB.length === 0 ? `<tr><td colspan="7" class="p-8 text-center text-slate-400">Chưa có giao dịch Escrow nào.</td></tr>` : bookingsDB.map(b => {
    const fee = Math.round(b.rawPrice * (pricingConfig.platformFeePercent / 100));
    const isSettled = b.escrowStatus === 'Đã giải ngân e-POD' || b.escrowStatus.includes('hoàn tiền');
    return `
      <tr>
        <td class="p-3 font-mono font-bold">#${b.code}</td>
        <td class="p-3"><div class="font-bold">${b.route}</div><div class="text-slate-400">${b.tierName}</div></td>
        <td class="p-3"><div><b>Gửi:</b> ${b.shipper}</div><div class="text-slate-400"><b>Xe:</b> ${b.carrier}</div></td>
        <td class="p-3 font-bold">${b.rawPrice.toLocaleString('vi-VN')} đ</td>
        <td class="p-3 font-bold text-emerald-700">+${fee.toLocaleString('vi-VN')} đ</td>
        <td class="p-3"><span class="px-2 py-0.5 rounded font-bold ${isSettled ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${b.escrowStatus}</span></td>
        <td class="p-3 text-right space-x-1">${!isSettled ? `<button onclick="adminSettleEscrow('${b.code}')" class="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-bold">Giải ngân</button><button onclick="adminRefundEscrow('${b.code}')" class="px-2.5 py-1 bg-red-50 text-red-600 border border-red-200 rounded-lg font-bold">Hoàn tiền</button>` : `<span class="text-emerald-700 font-bold">Đã tất toán</span>`}</td>
      </tr>
    `;
  }).join('');
}

async function adminSettleEscrow(code) { const b = bookingsDB.find(x => x.code === code); if (!b) return; b.progress = 100; b.status = 'completed'; b.coords.current = b.coords.dest; b.escrowStatus = "Đã giải ngân e-POD"; await saveDatabase(); renderAdminEscrowView(); }

async function adminRefundEscrow(code) { if (!confirm(`Hoàn tiền ký quỹ #${code}?`)) return; const b = bookingsDB.find(x => x.code === code); if (!b) return; b.progress = 100; b.status = 'cancelled'; b.escrowStatus = "Đã hoàn tiền (Admin)"; await saveDatabase(); renderAdminEscrowView(); }

function switchAdminSubTab(tab) {
  document.querySelectorAll('.adm-sub-panel').forEach(p => { p.classList.add('hidden'); p.classList.remove('block'); });
  document.getElementById(`adm-panel-${tab}`).classList.remove('hidden'); document.getElementById(`adm-panel-${tab}`).classList.add('block');
  document.querySelectorAll('.adm-sub-btn').forEach(b => b.className = "adm-sub-btn shrink-0 px-4 py-2 rounded-xl text-xs font-extrabold bg-white border border-slate-200 text-slate-600");
  document.getElementById(`adm-tab-${tab}`).className = "adm-sub-btn shrink-0 px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 text-white";
}

function renderAdminDashboard() {
  const totalEscrow = bookingsDB.reduce((a, b) => a + b.rawPrice, 0);
  document.getElementById('adminKpiCards').innerHTML = `
    <div class="bg-white p-4 rounded-2xl border border-slate-200"><span class="text-[11px] text-slate-400 font-bold uppercase">Tài khoản User</span><div class="text-2xl font-black text-slate-900 mt-1">${usersDB.length}</div></div>
    <div class="bg-white p-4 rounded-2xl border border-slate-200"><span class="text-[11px] text-slate-400 font-bold uppercase">Tổng chuyến xe</span><div class="text-2xl font-black text-emerald-700 mt-1">${bookingsDB.length}</div></div>
    <div onclick="switchTab('escrow')" class="cursor-pointer bg-amber-50 p-4 rounded-2xl border border-amber-200 hover:border-amber-400"><span class="text-[11px] text-amber-800 font-bold uppercase">Ví Escrow (Độc quyền)</span><div class="text-xl font-black text-amber-900 mt-1">${totalEscrow.toLocaleString('vi-VN')} đ</div></div>
    <div class="bg-white p-4 rounded-2xl border border-slate-200"><span class="text-[11px] text-slate-400 font-bold uppercase">Phí sàn</span><div class="text-2xl font-black text-slate-900 mt-1">${pricingConfig.platformFeePercent}%</div></div>
  `;
  document.getElementById('adminBookingsBody').innerHTML = bookingsDB.length === 0 ? `<tr><td colspan="7" class="p-8 text-center text-slate-400">Chưa có chuyến đặt xe nào.</td></tr>` : bookingsDB.map(b => `
    <tr>
      <td class="p-3 font-mono font-bold">#${b.code}</td><td class="p-3 font-bold">${b.shipper}</td><td class="p-3">${b.carrier}</td>
      <td class="p-3">${b.route} · ${b.cargo}</td><td class="p-3 font-bold text-emerald-700">${b.rawPrice.toLocaleString('vi-VN')} đ</td>
      <td class="p-3"><span class="px-2 py-0.5 rounded bg-slate-100 font-bold">${b.status}</span></td>
      <td class="p-3 text-right"><button onclick="adminDeleteBooking('${b.code}')" class="px-2.5 py-1 bg-red-50 text-red-600 border border-red-200 rounded-lg font-bold">Xóa</button></td>
    </tr>
  `).join('');
  document.getElementById('adminUsersTableBody').innerHTML = usersDB.map(u => `
    <tr>
      <td class="p-3 font-mono font-bold">#${u.id}</td><td class="p-3 font-bold">${u.fullName}<div class="text-[10px] text-slate-400 font-normal">${u.extraInfo || ''}</div></td>
      <td class="p-3"><div>${u.email}</div><div class="text-slate-400">${u.phone}</div></td><td class="p-3 uppercase text-[10px] font-extrabold">${u.role}</td>
      <td class="p-3"><span class="px-2 py-0.5 rounded font-bold ${u.status === 'Hoạt động' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}">${u.status}</span></td>
      <td class="p-3 text-right">${u.role !== 'admin' ? `<button onclick="adminToggleUserStatus(${u.id})" class="px-2.5 py-1 bg-slate-800 text-white rounded-lg font-bold">${u.status === 'Hoạt động' ? 'Khóa' : 'Mở'}</button>` : '<span class="text-slate-400">Admin gốc</span>'}</td>
    </tr>
  `).join('');
  document.getElementById('cfgPlatformFee').value = pricingConfig.platformFeePercent;
  document.getElementById('cfgRateBat').value = pricingConfig.tiers[0].ratePerKm;
  document.getElementById('cfgRateKin').value = pricingConfig.tiers[1].ratePerKm;
  document.getElementById('cfgRateLanh').value = pricingConfig.tiers[2].ratePerKm;
}

async function adminDeleteBooking(code) { if (!confirm(`Xóa đơn #${code}?`)) return; bookingsDB = bookingsDB.filter(x => x.code !== code); await saveDatabase(); renderAdminDashboard(); }

async function adminToggleUserStatus(id) { const u = usersDB.find(x => x.id === id); if (u) { u.status = u.status === "Hoạt động" ? "Đã khóa" : "Hoạt động"; await saveDatabase(); renderAdminDashboard(); } }

async function saveAdminPricing(e) {
  e.preventDefault();
  pricingConfig.platformFeePercent = parseFloat(document.getElementById('cfgPlatformFee').value) || 4;
  pricingConfig.tiers[0].ratePerKm = parseInt(document.getElementById('cfgRateBat').value) || 9500;
  pricingConfig.tiers[1].ratePerKm = parseInt(document.getElementById('cfgRateKin').value) || 11000;
  pricingConfig.tiers[2].ratePerKm = parseInt(document.getElementById('cfgRateLanh').value) || 13500;
  await saveDatabase(); alert("Đã lưu bảng giá niêm yết!"); renderAdminDashboard();
}

async function resetDatabaseToDefault() {
  if (!confirm("Xóa toàn bộ dữ liệu thử nghiệm trên Cloud và đưa về mặc định?")) return;
  usersDB = JSON.parse(JSON.stringify(defaultUsersDB));
  bookingsDB = [];
  await saveDatabase();
  localStorage.clear();
  location.reload();
}

function exportDatabaseJSON() { const a = document.createElement('a'); a.href = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ usersDB, bookingsDB, pricingConfig }, null, 2)); a.download = "truckm4te_database.json"; a.click(); }

// ==========================================
// 6. ĐĂNG NHẬP & ĐĂNG KÝ THẬT
// ==========================================
function openAuthModal(mode) {
  closeMobileMenu();
  document.getElementById('modalAuth').classList.remove('hidden');
  const isLogin = mode === 'login';
  document.getElementById('formLogin').classList.toggle('hidden', !isLogin);
  document.getElementById('formRegister').classList.toggle('hidden', isLogin);
  document.getElementById('tabBtnLogin').className = isLogin ? "py-2 rounded-lg bg-white text-emerald-700 shadow-sm" : "py-2 rounded-lg text-slate-500";
  document.getElementById('tabBtnRegister').className = !isLogin ? "py-2 rounded-lg bg-white text-emerald-700 shadow-sm" : "py-2 rounded-lg text-slate-500";
  document.getElementById('authModalTitle').textContent = isLogin ? "Đăng nhập TruckM4te" : "Đăng ký tài khoản mới";
  if (!isLogin) toggleRegisterFields();
}

function closeAuthModal() { document.getElementById('modalAuth').classList.add('hidden'); }

function toggleRegisterFields() {
  const isShipper = document.getElementById('regRole').value === 'shipper';
  document.getElementById('regNameLabel').textContent = isShipper ? "Tên Doanh nghiệp / Chủ hàng" : "Tên Nhà xe / Chủ phương tiện";
  document.getElementById('regExtraLabel').textContent = isShipper ? "Mã số thuế / Địa chỉ kho" : "Biển số xe & Tải trọng";
}

async function submitLogin(e) {
  e.preventDefault();
  await syncFromCloud(false);
  const id = document.getElementById('loginIdentifier').value.trim().toLowerCase();
  const pw = document.getElementById('loginPassword').value;
  const u = usersDB.find(x => (x.email.toLowerCase() === id || x.phone === id) && x.password === pw);
  if (!u) return alert("Sai Email/SĐT hoặc Mật khẩu! Nếu chưa có tài khoản, hãy chuyển sang tab Đăng ký.");
  if (u.status !== "Hoạt động") return alert("Tài khoản đang bị khóa bởi Quản trị viên!");
  document.getElementById('formLogin').reset();
  loginSuccess(u);
}

async function submitRegister(e) {
  e.preventDefault();
  await syncFromCloud(false);
  const email = document.getElementById('regEmail').value.trim();
  if (usersDB.some(x => x.email.toLowerCase() === email.toLowerCase())) return alert("Email này đã tồn tại!");
  const role = document.getElementById('regRole').value;
  const u = {
    id: Date.now(), role,
    fullName: document.getElementById('regFullName').value.trim(), email,
    phone: document.getElementById('regPhone').value.trim(),
    extraInfo: document.getElementById('regExtraInfo').value.trim(),
    password: document.getElementById('regPassword').value,
    status: "Hoạt động",
    isOnline: role === 'carrier',
    originHub: 'danang',
    destHub: 'quynhon'
  };
  usersDB.push(u);
  await saveDatabase();
  document.getElementById('formRegister').reset();
  alert(`Đăng ký thành công tài khoản ${role === 'shipper' ? 'Chủ hàng' : 'Nhà xe'}: ${u.fullName}!`);
  loginSuccess(u);
}

function loginSuccess(user) { currentUser = user; localStorage.setItem('tm4_session_v3', JSON.stringify(user)); closeAuthModal(); updateAuthHeaderUI(); goHomeByRole(); refreshAiChatContext(); }

function logoutAccount() { currentUser = null; localStorage.removeItem('tm4_session_v3'); updateAuthHeaderUI(); switchTab('home'); refreshAiChatContext(); }

function updateAuthHeaderUI() {
  const area = document.getElementById('authHeaderArea');
  if (currentUser) {
    const badge = currentUser.role === 'admin' ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-extrabold text-[10px]">ADMIN</span>` : (currentUser.role === 'shipper' ? `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[10px] hidden sm:inline">CHỦ HÀNG</span>` : `<span class="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-extrabold text-[10px] hidden sm:inline">NHÀ XE</span>`);
    area.innerHTML = `<div class="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200 text-xs">${badge}<span class="font-bold text-slate-800 max-w-[90px] sm:max-w-[140px] truncate">${currentUser.fullName}</span><button onclick="logoutAccount()" title="Đăng xuất" class="text-red-500 hover:text-red-700 px-1"><i class="fa-solid fa-right-from-bracket"></i></button></div>`;
  } else {
    area.innerHTML = `<button onclick="openAuthModal('login')" class="border border-emerald-300 text-emerald-700 hover:bg-emerald-50 px-3 py-1.5 rounded-lg text-xs font-bold transition">Đăng nhập</button><button onclick="openAuthModal('register')" class="bg-emerald-600 text-white hover:bg-emerald-700 px-3 py-1.5 rounded-lg text-xs font-bold transition">Đăng ký</button>`;
  }
}

// ==========================================
// 7. TRUCKM4TE AI COPILOT ENGINE (QUẢN LÝ DỮ LIỆU TOÀN SÀN + ĐA Ý ĐỊNH)
// ==========================================
function getActiveCarriers() {
  return usersDB.filter(u => u.role === 'carrier' && u.status === 'Hoạt động');
}

function getOnlineCarriers() {
  return getActiveCarriers().filter(u => u.isOnline !== false);
}

function getMatchingOnlineCarriers(originKey, destKey) {
  return getOnlineCarriers().filter(c => {
    const o = c.originHub || 'danang';
    const d = c.destHub || 'quynhon';
    return (o === originKey && d === destKey) || (o === destKey && d === originKey);
  });
}

function parseLogisticsText(rawText) {
  const val = rawText.toLowerCase();
  let weightNum = 6;
  const mTon = val.match(/(\d+(?:[.,]\d+)?)\s*(tấn|tan|t\b)/i);
  const mKg = val.match(/(\d+(?:[.,]\d+)?)\s*(kg|ký)/i);
  if (mTon) weightNum = parseFloat(mTon[1].replace(',', '.'));
  else if (mKg) weightNum = Math.max(1, parseFloat((parseFloat(mKg[1].replace(',', '.')) / 1000).toFixed(1)));
  let tierId = 'bat';
  if (val.includes("kín") || val.includes("chống nước")) tierId = 'kin';
  else if (val.includes("lạnh") || val.includes("bảo ôn") || val.includes("hải sản") || val.includes("tươi") || val.includes("thịt") || val.includes("trái cây")) tierId = 'lanh';
  const hubMap = [
    { key: 'danang', keys: ['đà nẵng', 'da nang', 'hòa khánh', 'liên chiểu', 'đn'] },
    { key: 'quangnam', keys: ['quảng nam', 'quang nam', 'tam kỳ', 'chu lai', 'hội an'] },
    { key: 'quangngai', keys: ['quảng ngãi', 'quang ngai', 'tịnh phong', 'sa huỳnh'] },
    { key: 'quynhon', keys: ['quy nhơn', 'quy nhon', 'bình định', 'binh dinh', 'qn'] },
    { key: 'hue', keys: ['huế', 'hue', 'phú bài'] },
    { key: 'hanoi', keys: ['hà nội', 'ha noi', 'ngọc hồi', 'hn'] }
  ];
  let foundHubs = [];
  hubMap.forEach(h => {
    for (const k of h.keys) {
      const idx = val.indexOf(k);
      if (idx !== -1) { foundHubs.push({ key: h.key, idx }); break; }
    }
  });
  foundHubs.sort((a, b) => a.idx - b.idx);
  const originKey = foundHubs[0]?.key || 'danang';
  const destKey = foundHubs[1]?.key || (originKey === 'quynhon' ? 'danang' : 'quynhon');
  let cargo = "Nông sản đóng bao";
  const cargoMap = [
    { k: ["nông sản", "gạo", "lúa", "cà phê", "tiêu", "sắn", "ngô"], l: "Nông sản" },
    { k: ["trái cây", "sầu riêng", "hoa quả", "dưa hấu", "xoài"], l: "Trái cây tươi" },
    { k: ["hải sản", "thủy sản", "cá", "tôm", "mực", "thịt"], l: "Thủy hải sản" },
    { k: ["bao bì", "carton", "giấy", "nhựa", "pallet"], l: "Bao bì Carton" },
    { k: ["xi măng", "sắt", "thép", "gạch", "vlxd", "cát"], l: "Vật liệu xây dựng" },
    { k: ["gỗ", "nội thất", "ván ép"], l: "Gỗ & Nội thất" },
    { k: ["tiêu dùng", "nước ngọt", "bia", "sữa", "bánh kẹo", "tạp hóa"], l: "Hàng tiêu dùng" }
  ];
  for (const c of cargoMap) if (c.k.some(w => val.includes(w))) { cargo = c.l; break; }
  const km = calcDistanceKm(originKey, destKey);
  const tier = pricingConfig.tiers.find(t => t.id === tierId) || pricingConfig.tiers[0];
  const price = calcTierPrice(tier, km, weightNum);
  const marketPrice = Math.round((price / (1 - tier.discountPct / 100)) / 50000) * 50000;
  return {
    originKey, destKey, cargo, weightNum, tierId,
    tierName: tier.name, discountPct: tier.discountPct,
    km, price, marketPrice, co2Saved: Math.round(km * 0.37),
    hasExplicitRoute: foundHubs.length >= 2
  };
}

function applyBookingAI() {
  const txt = document.getElementById('bookingAiInput').value.trim();
  if (!txt) return;
  const p = parseLogisticsText(txt);
  document.getElementById('bookOrigin').value = p.originKey;
  document.getElementById('bookDest').value = p.destKey;
  document.getElementById('bookCargo').value = p.cargo;
  document.getElementById('bookWeight').value = p.weightNum;
  selectedTierId = p.tierId;
  recalculateBookingQuote();
}

let bookingRecActive = false;
function toggleBookingVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert("Trình duyệt không hỗ trợ ghi âm (Hãy dùng Chrome/Edge/Cốc Cốc).");
  const rec = new SR(); rec.lang = 'vi-VN';
  const btn = document.getElementById('bookingMicBtn');
  if (!bookingRecActive) {
    rec.start(); btn.classList.add('mic-active'); bookingRecActive = true;
    rec.onresult = (e) => { document.getElementById('bookingAiInput').value = e.results[0][0].transcript; applyBookingAI(); };
    rec.onend = () => { btn.classList.remove('mic-active'); bookingRecActive = false; };
  }
}

function updateAiNotificationBadge() {
  const badge = document.getElementById('aiFabBadge');
  if (!badge) return;
  const role = getEffectiveRole();
  const pendingCount = bookingsDB.filter(b => b.status === 'pending').length;
  if (role === 'carrier' && driverIsOnline && pendingCount > 0) {
    badge.textContent = pendingCount;
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

function toggleAiChat() {
  const w = document.getElementById('aiChatWindow');
  w.classList.toggle('hidden');
  if (!w.classList.contains('hidden')) document.getElementById('aiChatInput').focus();
}

function refreshAiChatContext() {
  const role = getEffectiveRole();
  const sub = document.getElementById('aiChatRoleSubtitle');
  const chips = document.getElementById('aiQuickChips');
  const box = document.getElementById('aiChatMessages');
  updateAiNotificationBadge();
  if (role === 'guest') {
    sub.textContent = "Tư vấn & Dữ liệu trực tiếp TruckM4te";
    chips.innerHTML = `
      <button onclick="sendQuickChat('Hiện có bao nhiêu nhà xe đang hoạt động?')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">🚛 Số nhà xe</button>
      <button onclick="sendQuickChat('Từ Đà Nẵng đi Quy Nhơn 6 tấn nông sản giá bao nhiêu?')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">💵 Báo giá thử</button>
      <button onclick="sendQuickChat('Hướng dẫn đăng ký tài khoản')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">🔑 Đăng ký</button>
    `;
    box.innerHTML = `<div class="p-3 rounded-2xl bg-white border border-slate-200 leading-relaxed">
      Chào mừng bạn đến với <b>TruckM4te</b>! Tôi là <b>AI Copilot</b> kết nối trực tiếp dữ liệu toàn sàn. Bạn có thể hỏi tôi hiện có bao nhiêu nhà xe đang hoạt động, kiểm tra xe trống trên từng tuyến, báo giá cước hoặc hướng dẫn đăng ký.
    </div>`;
  } else if (role === 'admin') {
    sub.textContent = "AI Kiểm toán & Quản trị Toàn sàn";
    chips.innerHTML = `
      <button onclick="sendQuickChat('Báo cáo tổng quan Ví Escrow')" class="shrink-0 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold">💰 Quỹ Escrow</button>
      <button onclick="sendQuickChat('Hiện có bao nhiêu chủ hàng và nhà xe đang hoạt động?')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">📊 Thống kê User</button>
      <button onclick="sendQuickChat('Thống kê toàn hệ thống')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">🛡️ Toàn sàn</button>
    `;
    box.innerHTML = `<div class="p-3 rounded-2xl bg-white border border-slate-200 leading-relaxed">
      Xin chào <b>Admin</b>! Tôi nắm toàn bộ dữ liệu trực tiếp: tài khoản Chủ hàng/Nhà xe, số xe Online trên từng tuyến, tiến độ đơn hàng và độc quyền <b>Ví Ký quỹ Escrow</b>. Bạn cần phân tích dữ liệu nào?
    </div>`;
  } else if (role === 'carrier') {
    const pending = bookingsDB.filter(b => b.status === 'pending');
    const potential = pending.reduce((a, b) => a + Math.round(b.rawPrice * (1 - pricingConfig.platformFeePercent / 100)), 0);
    sub.textContent = "Copilot Điều phối · Dành cho Nhà xe";
    chips.innerHTML = `
      <button onclick="sendQuickChat('Tìm đơn hàng chiều về đang chờ nhận')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">📦 Tìm đơn ngay</button>
      <button onclick="sendQuickChat('Xem thu nhập và CO2 của tôi')" class="shrink-0 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-bold">💵 Thu nhập & ESG</button>
      <button onclick="sendQuickChat('Hiện có bao nhiêu nhà xe đang hoạt động?')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">🚛 Đội xe sàn</button>
    `;
    const proactiveMsg = pending.length > 0
      ? `<div class="mt-2 p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900">🔔 Hiện có <b>${pending.length} đơn hàng thật</b> đang chờ nhận (tổng thu nhập dự kiến <b>${potential.toLocaleString('vi-VN')} đ</b>).</div>`
      : ``;
    box.innerHTML = `<div class="p-3 rounded-2xl bg-white border border-slate-200 leading-relaxed">
      Chào bác tài <b>${currentUser.fullName}</b>! Tôi là <b>AI Copilot</b> hỗ trợ lọc đơn thuận tuyến chiều về, tính thu nhập thực nhận và theo dõi báo cáo ESG.${proactiveMsg}
    </div>`;
  } else {
    sub.textContent = "Copilot Đặt xe & Phân tích Cung – Cầu";
    chips.innerHTML = `
      <button onclick="sendQuickChat('Có bao nhiêu nhà xe đang hoạt động từ Đà Nẵng đi Quy Nhơn và giá 6 tấn nông sản bao nhiêu?')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">✨ Kiểm tra xe & Báo giá</button>
      <button onclick="sendQuickChat('Kiểm tra đơn hàng của tôi')" class="shrink-0 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-bold">📍 Tra đơn GPS</button>
      <button onclick="sendQuickChat('Hướng dẫn đặt xe nhanh')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">📖 Hướng dẫn</button>
    `;
    box.innerHTML = `<div class="p-3 rounded-2xl bg-white border border-slate-200 leading-relaxed">
      Chào <b>${currentUser.fullName}</b>! Tôi có thể kiểm tra trực tiếp <b>số lượng nhà xe đang Online trên tuyến bạn cần</b>, phân tích nguồn cung rồi báo giá cố định và đặt xe giúp bạn ngay tại đây!
    </div>`;
  }
}

function sendQuickChat(t) { document.getElementById('aiChatInput').value = ''; processAiChatMessage(t); }

function handleAiChatSubmit(e) { e.preventDefault(); const i = document.getElementById('aiChatInput'); const t = i.value.trim(); if (!t) return; i.value = ''; processAiChatMessage(t); }

function formatMd(t) {
  return t.replace(/&/g, "&").replace(/</g, "<").replace(/>/g, ">").replace(/\*\*(.*?)\*\*/g, "<b>$1</b>").replace(/\*(.*?)\*/g, "<i>$1</i>").replace(/\n/g, "<br/>");
}

function appendChatBubble(html, isUser = false, id = '') {
  const b = document.getElementById('aiChatMessages');
  b.innerHTML += isUser
    ? `<div ${id ? `id="${id}"` : ''} class="p-2.5 rounded-2xl bg-emerald-600 text-white ml-auto max-w-[85%] shadow-sm">${html}</div>`
    : `<div ${id ? `id="${id}"` : ''} class="p-3 rounded-2xl bg-white border border-slate-200 text-slate-700 max-w-[94%] shadow-sm space-y-2 leading-relaxed">${html}</div>`;
  b.scrollTop = b.scrollHeight;
}

// --- CÔNG CỤ 1: BÁO GIÁ KÈM PHÂN TÍCH NGUỒN CUNG NHÀ XE THỰC TẾ ---
function toolRenderQuoteCard(p, role) {
  lastCopilotParsed = p;
  const saved = Math.max(0, p.marketPrice - p.price);
  const matchedCarriers = getMatchingOnlineCarriers(p.originKey, p.destKey);
  const allOnline = getOnlineCarriers();
  const supplyHtml = matchedCarriers.length > 0
    ? `<div class="p-2 rounded-xl bg-emerald-100/80 text-emerald-900 text-[11px]">
         ✅ <b>Nguồn cung thực tế:</b> Có <b>${matchedCarriers.length} nhà xe đang Online</b> khớp tuyến <b>${HUBS[p.originKey].short} ➔ ${HUBS[p.destKey].short}</b> (${matchedCarriers.map(c => c.fullName).slice(0, 2).join(', ')}). Khả năng khớp chuyến tức thì!
       </div>`
    : `<div class="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
         ⚠️ <b>Nguồn cung thực tế:</b> Hiện có <b>${allOnline.length} nhà xe Online</b> toàn sàn nhưng chưa có xe nào cài sẵn tuyến ${HUBS[p.originKey].short} ➔ ${HUBS[p.destKey].short}. Bạn vẫn có thể đặt đơn để hệ thống phát thông báo tới toàn bộ nhà xe!
       </div>`;
  const actionButtons = role === 'shipper'
    ? `<div class="flex gap-1.5 pt-1">
         <button onclick="applyChatToBookingScreen(false)" class="flex-1 py-2 bg-slate-800 text-white rounded-xl font-bold text-[11px] hover:bg-slate-700 transition">Điền vào Form</button>
         <button onclick="applyChatToBookingScreen(true)" class="flex-1 py-2 bg-emerald-600 text-white rounded-xl font-bold text-[11px] hover:bg-emerald-700 transition">Đặt xe ngay</button>
       </div>`
    : (role === 'guest'
      ? `<button onclick="toggleAiChat(); openAuthModal('register');" class="w-full py-2 bg-emerald-600 text-white rounded-xl font-bold text-[11px] hover:bg-emerald-700 transition">Đăng ký Chủ hàng để đặt chuyến này</button>`
      : ``);
  return `
    <div class="mt-1 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
      <div class="flex justify-between items-center">
        <span class="font-extrabold text-emerald-900 text-[11px]"><i class="fa-solid fa-wand-magic-sparkles text-emerald-600 mr-1"></i> AI Copilot · Phân tích & Báo giá</span>
        <span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-200 text-emerald-900">Tiết kiệm -${p.discountPct}%</span>
      </div>
      ${supplyHtml}
      <div class="grid grid-cols-2 gap-1.5 text-[11px] text-slate-700 bg-white p-2 rounded-xl border border-emerald-100">
        <div>Lấy hàng: <b>${HUBS[p.originKey].short}</b></div>
        <div>Giao hàng: <b>${HUBS[p.destKey].short}</b></div>
        <div>Hàng hóa: <b>${p.cargo}</b></div>
        <div>Khối lượng: <b>${p.weightNum} Tấn</b></div>
        <div>Quãng đường: <b>${p.km} km</b></div>
        <div>Giảm CO₂: <b class="text-emerald-700">${p.co2Saved} kg</b></div>
        <div class="col-span-2 pt-1 border-t border-slate-100 flex justify-between items-center">
          <span class="text-slate-500">${p.tierName}:</span>
          <span class="text-sm font-black text-emerald-700">${p.price.toLocaleString('vi-VN')} đ</span>
        </div>
      </div>
      <div class="text-[10px] text-emerald-800">💡 Rẻ hơn <b>${saved.toLocaleString('vi-VN')} đ</b> so với thuê nguyên chuyến (~${p.marketPrice.toLocaleString('vi-VN')} đ).</div>
      ${actionButtons}
    </div>
  `;
}

// --- CÔNG CỤ 2: BÁO CÁO SỐ LƯỢNG NHÀ XE / TÀI XẾ ĐANG HOẠT ĐỘNG ---
function toolAnalyzeLiveFleet(text) {
  const allCarriers = getActiveCarriers();
  const onlineCarriers = getOnlineCarriers();
  const shippersCount = usersDB.filter(u => u.role === 'shipper' && u.status === 'Hoạt động').length;
  const p = parseLogisticsText(text);
  let routeDetail = '';
  if (p.hasExplicitRoute) {
    const matched = getMatchingOnlineCarriers(p.originKey, p.destKey);
    routeDetail = matched.length > 0
      ? `<div class="mt-1.5 p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px]">📍 Trên tuyến <b>${HUBS[p.originKey].short} ➔ ${HUBS[p.destKey].short}</b> hiện có <b>${matched.length} nhà xe đang Online</b> sẵn sàng nhận chuyến: <b>${matched.map(c => c.fullName).join(', ')}</b>.</div>`
      : `<div class="mt-1.5 p-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px]">📍 Trên tuyến <b>${HUBS[p.originKey].short} ➔ ${HUBS[p.destKey].short}</b> hiện chưa có nhà xe nào cài tuyến cố định, nhưng hệ thống sẽ phát đơn tới toàn bộ <b>${onlineCarriers.length} nhà xe đang Online</b>.</div>`;
  } else if (onlineCarriers.length > 0) {
    const listStr = onlineCarriers.slice(0, 4).map(c => `• <b>${c.fullName}</b> (${HUBS[c.originHub || 'danang'].short} ➔ ${HUBS[c.destHub || 'quynhon'].short})`).join('<br/>');
    routeDetail = `<div class="mt-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px]"><b>Các nhà xe đang Online:</b><br/>${listStr}</div>`;
  }
  return `
    <div>
      <b>Dữ liệu đội xe trực tiếp trên TruckM4te:</b><br/>
      • Nhà xe / Tài xế đang hoạt động: <b>${allCarriers.length}</b> (trong đó <b>${onlineCarriers.length}</b> đang bật Online)<br/>
      • Chủ hàng đang hoạt động: <b>${shippersCount}</b> · Đơn chờ nhận: <b>${bookingsDB.filter(b => b.status === 'pending').length}</b>
      ${routeDetail}
    </div>
  `;
}

// --- CÔNG CỤ 3: LỌC ĐƠN THẬT CHO NHÀ XE ---
function toolFindReturnJobsForCarrier(rawText) {
  const pending = bookingsDB.filter(b => b.status === 'pending');
  if (pending.length === 0) {
    return `Hiện chưa có đơn hàng mới nào đang chờ nhận. Bạn hãy giữ công tắc <b>Online</b> ở mục <b>Nhận chuyến</b>, ngay khi Chủ hàng đặt đơn tôi sẽ báo ngay!`;
  }
  const val = rawText.toLowerCase();
  let matched = pending.filter(j => val.includes(HUBS[j.originKey].short.toLowerCase()) || val.includes(HUBS[j.destKey].short.toLowerCase()));
  if (matched.length === 0) matched = pending;
  const cards = matched.slice(0, 3).map(j => {
    const net = Math.round(j.rawPrice * (1 - pricingConfig.platformFeePercent / 100));
    return `
      <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
        <div class="flex justify-between items-center"><span class="font-mono font-black text-emerald-700">#${j.code}</span><span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">${j.distanceKm} km</span></div>
        <div class="font-bold text-slate-900">${j.route} · ${j.cargo}</div>
        <div class="flex justify-between items-center text-[11px]"><span class="text-slate-500">Thực nhận:</span><b class="text-emerald-700">${net.toLocaleString('vi-VN')} đ</b></div>
        <button onclick="driverAcceptJob('${j.code}'); toggleAiChat();" class="w-full py-1.5 bg-emerald-600 text-white rounded-lg font-bold text-[11px] hover:bg-emerald-700">Nhận chuyến #${j.code} ngay</button>
      </div>
    `;
  }).join('');
  return `Tôi đã quét sàn và tìm thấy <b>${matched.length} đơn hàng thật</b> phù hợp chiều quay đầu:${cards}`;
}

// --- CÔNG CỤ 4: KIỂM TOÁN ESCROW (ĐỘC QUYỀN ADMIN) ---
function toolAuditEscrowForAdmin() {
  const locked = bookingsDB.filter(x => x.escrowStatus.includes('khóa') || x.escrowStatus.includes('Chờ Admin'));
  const done = bookingsDB.filter(x => x.escrowStatus === 'Đã giải ngân e-POD');
  const lockedSum = locked.reduce((a, b) => a + b.rawPrice, 0);
  const doneSum = done.reduce((a, b) => a + b.rawPrice, 0);
  const feeTotal = Math.round((lockedSum + doneSum) * (pricingConfig.platformFeePercent / 100));
  return `
    <b>Báo cáo kiểm toán Ví Ký quỹ Escrow:</b>
    <div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1 text-[11px]">
      <div class="flex justify-between"><span>Đang khóa an toàn (${locked.length} đơn):</span><b class="text-amber-800">${lockedSum.toLocaleString('vi-VN')} đ</b></div>
      <div class="flex justify-between"><span>Đã giải ngân e-POD (${done.length} đơn):</span><b class="text-emerald-700">${doneSum.toLocaleString('vi-VN')} đ</b></div>
      <div class="flex justify-between pt-1 border-t border-amber-200"><span>Phí sàn thu (${pricingConfig.platformFeePercent}%):</span><b class="text-slate-900">+${feeTotal.toLocaleString('vi-VN')} đ</b></div>
    </div>
    <button onclick="switchTab('escrow'); toggleAiChat();" class="w-full py-2 bg-amber-600 text-white rounded-xl font-bold text-[11px] hover:bg-amber-700">Mở Sổ cái Ví Escrow →</button>
  `;
}

// --- BỘ PHÂN TÍCH ĐA Ý ĐỊNH (MULTI-INTENT ENGINE) ---
function processAiChatMessage(text) {
  appendChatBubble(formatMd(text), true);
  const tid = "typing-" + Date.now();
  appendChatBubble(`<div class="flex items-center gap-1.5 py-0.5"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span></div>`, false, tid);
  setTimeout(() => {
    document.getElementById(tid)?.remove();
    appendChatBubble(generateSmartCopilotResponse(text));
  }, 380);
}

function generateSmartCopilotResponse(text) {
  const val = text.toLowerCase().trim();
  const role = getEffectiveRole();
  const parts = [];

  const codeMatch = text.toUpperCase().match(/TM-\d{3}/);
  if (codeMatch) {
    const found = getVisibleBookingsForCurrentUser().find(b => b.code === codeMatch[0]);
    if (found) {
      parts.push(`<b>Chi tiết vận đơn #${found.code}:</b><br/>• Tuyến: <b>${found.route}</b> (${found.distanceKm} km)<br/>• Hàng: ${found.cargo} (${found.tierName})<br/>• Tiến độ: <b>${found.progress}%</b> — ${found.province}<br/>• Nhà xe: ${found.carrier}<button onclick="selectTracking('${found.code}'); switchTab('tracking'); toggleAiChat();" class="w-full mt-1.5 py-2 bg-emerald-600 text-white rounded-xl font-bold text-[11px]">Mở bản đồ GPS #${found.code} →</button>`);
    } else {
      parts.push(`Không tìm thấy mã đơn <b>#${codeMatch[0]}</b> trong tài khoản của bạn.`);
    }
  }

  if (/(bao nhiêu|số lượng|có mấy|danh sách|ai đang).*(nhà xe|chủ xe|tài xế|xe|chủ hàng|user)/i.test(val) || /(nhà xe|chủ xe|tài xế).*(hoạt động|online|rảnh|nhận chuyến)/i.test(val)) {
    parts.push(toolAnalyzeLiveFleet(text));
  }

  const hasRouteOrWeight = /(\d+\s*(tấn|tan|t\b|kg))|((từ|ở).+(đi|về|đến|ra|vào))|(đà nẵng|quy nhơn|quảng ngãi|quảng nam|huế|hà nội).*(đà nẵng|quy nhơn|quảng ngãi|quảng nam|huế|hà nội)|(thùng bạt|thùng kín|đông lạnh)/i.test(val);
  if (hasRouteOrWeight && !val.includes('hướng dẫn') && !val.includes('tìm đơn') && role !== 'carrier') {
    const p = parseLogisticsText(text);
    parts.push(toolRenderQuoteCard(p, role));
  }

  if (role === 'carrier' && /(tìm đơn|tìm chuyến|có đơn|cuốc|hàng chiều về|nhận hàng)/i.test(val)) {
    parts.push(toolFindReturnJobsForCarrier(text));
  }

  if (/(escrow|ký quỹ|giải ngân|hoàn tiền)/i.test(val)) {
    parts.push(role === 'admin'
      ? toolAuditEscrowForAdmin()
      : `<b>Ví Ký quỹ Escrow:</b> Tiền cước được giữ an toàn dưới sự giám sát độc quyền của <b>Admin</b> và chỉ giải ngân cho Nhà xe sau khi hoàn tất giao hàng (e-POD).`);
  }

  if (role === 'admin' && /(thống kê|toàn sàn|tổng quan)/i.test(val) && parts.length === 0) {
    parts.push(toolAnalyzeLiveFleet(text) + `<button onclick="switchTab('admin'); toggleAiChat();" class="w-full mt-2 py-2 bg-slate-900 text-white rounded-xl font-bold text-[11px]">Mở Bảng điều khiển Admin →</button>`);
  }

  if (/(đơn hàng của tôi|kiểm tra đơn|tra đơn|gps|theo dõi)/i.test(val) && !codeMatch) {
    if (role === 'guest') {
      parts.push(`Bạn cần đăng nhập để xem và theo dõi GPS đơn hàng.<button onclick="toggleAiChat(); openAuthModal('login');" class="w-full mt-1 py-2 bg-emerald-600 text-white rounded-xl font-bold text-[11px]">Đăng nhập ngay</button>`);
    } else {
      const list = getVisibleBookingsForCurrentUser();
      if (list.length === 0) parts.push(`Tài khoản của bạn hiện chưa có chuyến xe nào.`);
      else {
        const latest = list[0];
        parts.push(`Bạn có <b>${list.length} chuyến</b>. Gần nhất là <b>#${latest.code}</b> (${latest.route}, tiến độ <b>${latest.progress}%</b>).<button onclick="selectTracking('${latest.code}'); switchTab('tracking'); toggleAiChat();" class="w-full mt-1 py-2 bg-emerald-600 text-white rounded-xl font-bold text-[11px]">Xem GPS #${latest.code} →</button>`);
      }
    }
  }

  if (/(thu nhập|doanh thu|esg|co2|xanh)/i.test(val) && parts.length === 0) {
    const list = getVisibleBookingsForCurrentUser();
    const totalCo2 = list.reduce((a, b) => a + (b.co2Saved || 0), 0);
    if (role === 'carrier') {
      const earn = Math.round(list.reduce((a, b) => a + b.rawPrice, 0) * (1 - pricingConfig.platformFeePercent / 100));
      parts.push(`<b>Tổng hợp Nhà xe:</b> Đã nhận <b>${list.length} chuyến</b> · Thu nhập thực nhận: <b>${earn.toLocaleString('vi-VN')} đ</b> · Cắt giảm: <b>${totalCo2} kg CO₂</b> (chuẩn GRI 305).`);
    } else {
      parts.push(`<b>Logistics Xanh (ESG):</b> Mỗi km ghép xe chiều về giúp giảm trung bình <b>0.37 kg CO₂</b>, hỗ trợ xuất báo cáo chuẩn <b>GRI 305</b>.`);
    }
  }

  if (/(bảng giá|giá cước|phí sàn|tính giá)/i.test(val) && !hasRouteOrWeight) {
    const t = pricingConfig.tiers;
    parts.push(`<b>Bảng giá niêm yết cố định:</b><br/>• ${t[0].name}: <b>${t[0].ratePerKm.toLocaleString('vi-VN')}đ/km</b> (-${t[0].discountPct}%)<br/>• ${t[1].name}: <b>${t[1].ratePerKm.toLocaleString('vi-VN')}đ/km</b> (-${t[1].discountPct}%)<br/>• ${t[2].name}: <b>${t[2].ratePerKm.toLocaleString('vi-VN')}đ/km</b> (-${t[2].discountPct}%)<br/>• Phí nền tảng: <b>${pricingConfig.platformFeePercent}%</b>/chuyến.`);
  }

  if (/(hướng dẫn|cách|đăng ký|dùng|dự án|vấn đề|là gì)/i.test(val) && parts.length === 0) {
    if (role === 'shipper') parts.push(`<b>Hướng dẫn Chủ hàng:</b> 1. Vào <b>Đặt xe ngay</b> (hoặc nhắn tuyến + số tấn vào đây) → 2. Chọn hạng xe giá cố định → 3. Bấm <b>Đặt xe ngay</b> & theo dõi GPS.`);
    else if (role === 'carrier') parts.push(`<b>Hướng dẫn Nhà xe:</b> 1. Vào <b>Nhận chuyến</b>, cài tuyến chiều về & bật <b>Online</b> → 2. Bấm <b>Nhận chuyến ngay</b> → 3. Cập nhật tiến độ đến hoàn tất e-POD.`);
    else if (role === 'admin') parts.push(`<b>Hướng dẫn Admin:</b> Quản lý User & chỉnh bảng giá tại <b>Tổng quan Admin</b>; kiểm soát dòng tiền & duyệt giải ngân tại <b>Ví Escrow</b>.`);
    else parts.push(`<b>TruckM4te</b> giải quyết bài toán 40–60% xe tải chạy rỗng chiều về. Bấm <b>Đăng ký</b> chọn vai trò Chủ hàng hoặc Nhà xe để trải nghiệm đặt & nhận chuyến thật!<button onclick="toggleAiChat(); openAuthModal('register');" class="w-full mt-1 py-2 bg-emerald-600 text-white rounded-xl font-bold text-[11px]">Đăng ký ngay</button>`);
  }

  if (parts.length > 0) return parts.join('<hr class="my-2 border-slate-100"/>');

  if (/^(chào|hi|hello|alo|hey|xin chào)/i.test(val)) {
    return `Chào bạn! Tôi là <b>TruckM4te AI Copilot</b>. Tôi đang kết nối trực tiếp dữ liệu toàn sàn (hiện có <b>${getOnlineCarriers().length} nhà xe Online</b> và <b>${bookingsDB.filter(b => b.status === 'pending').length} đơn chờ nhận</b>). Bạn cần tôi kiểm tra tuyến nào?`;
  }
  if (/(cảm ơn|thanks|ok|tuyệt|hay quá)/i.test(val)) {
    return `Rất vui được hỗ trợ bạn! Bất cứ khi nào cần kiểm tra nguồn xe, báo giá tuyến mới hoặc tra cứu đơn GPS, cứ nhắn cho tôi nhé.`;
  }

  return `Tôi đã đọc yêu cầu của bạn nhưng cần thêm chút thông tin cụ thể để tra cứu dữ liệu sàn chính xác nhất. Bạn có thể hỏi theo các kiểu như:<br/>• <i>"Hiện có bao nhiêu nhà xe đang hoạt động từ Đà Nẵng đi Quy Nhơn?"</i><br/>• <i>"Báo giá 6 tấn nông sản Đà Nẵng đi Quy Nhơn xe thùng bạt"</i><br/>• <i>"Kiểm tra đơn hàng của tôi"</i> hoặc <i>"Báo cáo Ví Escrow"</i> (Admin).`;
}

function applyChatToBookingScreen(autoBook = false) {
  if (!lastCopilotParsed) return;
  const p = lastCopilotParsed;
  toggleAiChat();
  switchTab('booking');
  document.getElementById('bookOrigin').value = p.originKey;
  document.getElementById('bookDest').value = p.destKey;
  document.getElementById('bookCargo').value = p.cargo;
  document.getElementById('bookWeight').value = p.weightNum;
  selectedTierId = p.tierId;
  recalculateBookingQuote();
  if (autoBook) setTimeout(() => bookTruckNow(), 200);
}

let chatRecActive = false;
function toggleAiChatVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert("Trình duyệt không hỗ trợ ghi âm (Hãy dùng Chrome/Edge/Cốc Cốc).");
  const rec = new SR(); rec.lang = 'vi-VN';
  const btn = document.getElementById('aiChatMicBtn');
  if (!chatRecActive) {
    rec.start(); btn.classList.add('mic-active'); chatRecActive = true;
    rec.onresult = (e) => { processAiChatMessage(e.results[0][0].transcript); };
    rec.onend = () => { btn.classList.remove('mic-active'); chatRecActive = false; };
  }
}

// ==========================================
// KHỞI CHẠY ỨNG DỤNG & ĐỒNG BỘ FIREBASE
// ==========================================
const savedSession = localStorage.getItem('tm4_session_v3');
if (savedSession) {
  const parsedUser = JSON.parse(savedSession);
  const liveUser = usersDB.find(u => u.id === parsedUser.id && u.status === 'Hoạt động');
  if (liveUser) currentUser = liveUser;
}
updateAuthHeaderUI();
goHomeByRole();
refreshAiChatContext();
syncFromCloud(true);
setInterval(() => syncFromCloud(false), 3000);