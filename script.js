// ==========================================
// TRẠNG THÁI HỆ THỐNG & CẤU HÌNH GIÁ (GRAB / XANH SM)
// ==========================================
let currentUser = null;
let activeTabName = 'booking';
let selectedTierId = 'bat';
let selectedTrackingId = "TM-801";
let bookingMapInstance = null;
let trackingMapInstance = null;
let driverIsOnline = true;
let lastCopilotParsed = null;

// Trạng thái Trí tuệ nhân tạo (Gemini AI + Lịch sử hội thoại)
let aiChatHistory = [];
let geminiApiKey = localStorage.getItem('tm4_gemini_api_key') || '';

const HUBS = {
  danang:    { name: "KCN Hòa Khánh, TP. Đà Nẵng", short: "Đà Nẵng", coords: [16.0544, 108.2022] },
  quangnam:  { name: "KCN Chu Lai / Tam Kỳ, Quảng Nam", short: "Quảng Nam", coords: [15.5736, 108.4740] },
  quangngai: { name: "KCN Tịnh Phong, Quảng Ngãi", short: "Quảng Ngãi", coords: [15.1214, 108.8044] },
  quynhon:   { name: "Cảng Quy Nhơn, Bình Định", short: "Quy Nhơn", coords: [13.7829, 109.2196] },
  hue:       { name: "KCN Phú Bài, TP. Huế", short: "TP. Huế", coords: [16.4637, 107.5909] },
  hanoi:     { name: "KCN Ngọc Hồi, TP. Hà Nội", short: "Hà Nội", coords: [20.9508, 105.8442] }
};

let pricingConfig = JSON.parse(localStorage.getItem('tm4_pricingConfig')) || {
  platformFeePercent: 4,
  tiers: [
    { id: 'bat',  name: 'TruckM4te Tiết Kiệm', sub: 'Thùng bạt · Xe chiều về (-30%)', icon: 'fa-truck', ratePerKm: 9500, baseFee: 350000, eta: 'Xe tới trong 15 phút', discountPct: 30 },
    { id: 'kin',  name: 'TruckM4te Tiêu Chuẩn', sub: 'Thùng kín chống nước (-25%)', icon: 'fa-truck-moving', ratePerKm: 11000, baseFee: 420000, eta: 'Xe tới trong 20 phút', discountPct: 25 },
    { id: 'lanh', name: 'TruckM4te Đông Lạnh', sub: 'Bảo ôn -18°C · Hàng tươi sống', icon: 'fa-snowflake', ratePerKm: 13500, baseFee: 550000, eta: 'Xe tới trong 25 phút', discountPct: 20 }
  ]
};

const ROLE_MENUS = {
  shipper: [
    { id: 'booking',  label: 'Đặt xe ngay',   short: 'Đặt xe',   icon: 'fa-bolt' },
    { id: 'tracking', label: 'Theo dõi GPS',  short: 'GPS',      icon: 'fa-location-dot' },
    { id: 'history',  label: 'Đơn của tôi',   short: 'Đơn hàng', icon: 'fa-receipt' }
  ],
  carrier: [
    { id: 'driver',   label: 'Nhận chuyến',   short: 'Nhận cuốc', icon: 'fa-steering-wheel' },
    { id: 'tracking', label: 'Bản đồ GPS',    short: 'GPS',       icon: 'fa-route' },
    { id: 'fleet',    label: 'Đội xe & ESG',  short: 'ESG',       icon: 'fa-leaf' },
    { id: 'history',  label: 'Thu nhập',      short: 'Thu nhập',  icon: 'fa-wallet' }
  ],
  admin: [
    { id: 'admin',    label: 'Tổng quan Admin', short: 'Admin',  icon: 'fa-user-shield' },
    { id: 'escrow',   label: 'Ví Escrow',       short: 'Escrow', icon: 'fa-vault' },
    { id: 'tracking', label: 'Giám sát GPS',    short: 'GPS',    icon: 'fa-map-location-dot' },
    { id: 'fleet',    label: 'Báo cáo ESG',     short: 'ESG',    icon: 'fa-leaf' }
  ]
};

const defaultUsersDB = [
  { id: 1, fullName: "Quản Trị Viên (Admin)", email: "admin@truckm4te.vn", phone: "0905000111", password: "admin123", role: "admin", extraInfo: "Toàn quyền hệ thống", status: "Hoạt động" },
  { id: 2, fullName: "Công ty Nông sản Hòa Vang", email: "hoavang@shipper.vn", phone: "0905123456", password: "123456", role: "shipper", extraInfo: "MST: 0401882910 - Đà Nẵng", status: "Hoạt động" },
  { id: 3, fullName: "Nhà xe Hùng Phát", email: "hungphat@carrier.vn", phone: "0905112334", password: "123456", role: "carrier", extraInfo: "43C-289.14 · Thùng bạt 8T", status: "Hoạt động" }
];

const defaultBookingsDB = [
  {
    code: "TM-801", originKey: "danang", destKey: "quynhon", route: "Đà Nẵng ➔ Quy Nhơn", distanceKm: 305,
    tierName: "TruckM4te Tiết Kiệm (Thùng bạt)", cargo: "6.0 Tấn Nông sản khô",
    shipper: "Công ty Nông sản Hòa Vang", carrier: "Nguyễn Văn Hùng (Nhà xe Hùng Phát)", plate: "43C-289.14",
    rawPrice: 3350000, status: "in_transit", progress: 65,
    province: "Tỉnh Quảng Ngãi (Sa Huỳnh)", location: "Đang qua QL1A Sa Huỳnh, Quảng Ngãi (Cách đích 115 km)",
    eta: "Dự kiến đến 18:45 hôm nay", escrowStatus: "Đang khóa quỹ Escrow",
    coords: { origin: [16.0544, 108.2022], current: [14.6644, 109.0561], dest: [13.7829, 109.2196] },
    steps: [
      { time: "13:15", title: "Khách đặt xe giá cố định 3.350.000đ", desc: "Hệ thống khớp tự động tài xế Hùng Phát (43C-289.14).", done: true },
      { time: "14:10", title: "Tài xế đã bốc hàng tại KCN Hòa Khánh", desc: "Đủ 240 bao hàng nguyên vẹn.", done: true },
      { time: "16:30", title: "Đang vận chuyển qua Quảng Ngãi", desc: "Độ lệch lộ trình 3.1% (<10%).", done: true, current: true },
      { time: "18:45", title: "Giao hàng & Hoàn tất (e-POD)", desc: "Chờ giao tại Cảng Quy Nhơn.", done: false }
    ]
  },
  {
    code: "TM-802", originKey: "quangngai", destKey: "danang", route: "Quảng Ngãi ➔ Đà Nẵng", distanceKm: 135,
    tierName: "TruckM4te Tiêu Chuẩn (Thùng kín)", cargo: "5.0 Tấn Bao bì Carton",
    shipper: "Nhà máy Bao bì Việt Úc", carrier: "Chờ tài xế nhận chuyến...", plate: "Đang ghép",
    rawPrice: 1950000, status: "pending", progress: 10,
    province: "KCN Tịnh Phong, Quảng Ngãi", location: "Đang chờ tài xế chiều về bấm Nhận chuyến",
    eta: "Giao trong ngày", escrowStatus: "Chờ khớp tài xế",
    coords: { origin: [15.1214, 108.8044], current: [15.1214, 108.8044], dest: [16.0544, 108.2022] },
    steps: [
      { time: "Vừa đặt", title: "Đơn đặt xe mới (Giá niêm yết 1.950.000đ)", desc: "Đang phát tín hiệu tới các xe tải trống gần Quảng Ngãi.", done: true, current: true },
      { time: "Dự kiến", title: "Tài xế nhận chuyến & Giao hàng tại Đà Nẵng", desc: "Tự động cập nhật GPS khi tài xế nhận.", done: false }
    ]
  },
  {
    code: "TM-803", originKey: "danang", destKey: "hanoi", route: "Đà Nẵng ➔ Hà Nội", distanceKm: 765,
    tierName: "TruckM4te Tiết Kiệm (Thùng bạt)", cargo: "12.0 Tấn Hàng tiêu dùng",
    shipper: "Công ty Phân phối Miền Trung", carrier: "Lê Minh Tuấn (Bắc Nam Express)", plate: "43H-051.77",
    rawPrice: 7800000, status: "completed", progress: 100,
    province: "KCN Ngọc Hồi, TP. Hà Nội", location: "Đã giao hàng thành công",
    eta: "Hoàn tất", escrowStatus: "Đã giải ngân e-POD",
    coords: { origin: [16.0544, 108.2022], current: [20.9508, 105.8442], dest: [20.9508, 105.8442] },
    steps: [
      { time: "Hôm qua", title: "Đặt xe & Bốc hàng tại Đà Nẵng", desc: "Khớp tài xế thành công.", done: true },
      { time: "08:30", title: "Giao hàng thành công & Hoàn tất e-POD", desc: "Đã tất toán hợp đồng.", done: true, current: true }
    ]
  }
];

let usersDB = JSON.parse(localStorage.getItem('tm4_usersDB_v2')) || JSON.parse(JSON.stringify(defaultUsersDB));
let bookingsDB = JSON.parse(localStorage.getItem('tm4_bookingsDB_v2')) || JSON.parse(JSON.stringify(defaultBookingsDB));

function saveDatabase() {
  localStorage.setItem('tm4_usersDB_v2', JSON.stringify(usersDB));
  localStorage.setItem('tm4_bookingsDB_v2', JSON.stringify(bookingsDB));
  localStorage.setItem('tm4_pricingConfig', JSON.stringify(pricingConfig));
}

function getEffectiveRole() { return currentUser ? currentUser.role : 'shipper'; }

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
// 1. ĐIỀU HƯỚNG ĐỘNG THEO VAI TRÒ
// ==========================================
function renderNavigation() {
  const role = getEffectiveRole();
  const menus = ROLE_MENUS[role];

  const banner = document.getElementById('topRoleBanner');
  const bannerText = document.getElementById('topBannerText');
  if (role === 'admin') {
    banner.className = "bg-amber-900 text-amber-100 text-[11px] sm:text-xs py-1.5 px-3 text-center font-medium border-b border-amber-800 flex items-center justify-center gap-2";
    bannerText.innerHTML = "QUẢN TRỊ VIÊN (ADMIN) · Toàn quyền giám sát hệ thống & Độc quyền Ví Ký quỹ Escrow";
  } else if (role === 'carrier') {
    banner.className = "bg-slate-900 text-emerald-100 text-[11px] sm:text-xs py-1.5 px-3 text-center font-medium border-b border-slate-800 flex items-center justify-center gap-2";
    bannerText.innerHTML = "TRUCKM4TE TÀI XẾ · Bật Online để nhận cuốc xe chiều về giá niêm yết";
  } else {
    banner.className = "bg-emerald-900 text-emerald-100 text-[11px] sm:text-xs py-1.5 px-3 text-center font-medium border-b border-emerald-800 flex items-center justify-center gap-2";
    bannerText.innerHTML = "TRUCKM4TE · Đặt xe tải chiều về giá cố định — Không mặc cả, khớp xe trong 3 phút";
  }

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
  bnav.className = `lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 px-1 py-1.5 grid grid-cols-${Math.min(4, menus.length)} text-[10px] font-bold text-slate-500 shadow-lg`;
  bnav.innerHTML = menus.slice(0, 4).map(m => `
    <button onclick="switchTab('${m.id}')" class="flex flex-col items-center justify-center py-1 rounded-xl ${m.id === activeTabName ? 'text-emerald-700 bg-emerald-50/80' : ''}">
      <i class="fa-solid ${m.icon} text-sm mb-0.5"></i><span>${m.short}</span>
    </button>
  `).join('');
}

function goHomeByRole() {
  const r = getEffectiveRole();
  if (r === 'admin') switchTab('admin');
  else if (r === 'carrier') switchTab('driver');
  else switchTab('booking');
}

function switchTab(tabName) {
  const role = getEffectiveRole();
  if ((tabName === 'escrow' || tabName === 'admin') && role !== 'admin') {
    alert("Chức năng này chỉ dành riêng cho Quản trị viên (Admin)!");
    openAuthModal('login');
    return;
  }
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
// 2. MÀN HÌNH ĐẶT XE KIỂU GRAB / XANH SM
// ==========================================
function recalculateBookingQuote() {
  const originKey = document.getElementById('bookOrigin').value;
  const destKey = document.getElementById('bookDest').value;
  const weight = parseFloat(document.getElementById('bookWeight').value) || 5;
  const km = calcDistanceKm(originKey, destKey);
  const co2Saved = Math.round(km * 0.37);

  document.getElementById('quoteDistanceBadge').textContent = `${km} km · Giảm ${co2Saved} kg CO₂`;

  document.getElementById('vehicleTierList').innerHTML = pricingConfig.tiers.map(t => {
    const price = calcTierPrice(t, km, weight);
    const active = t.id === selectedTierId;
    return `
      <div onclick="selectVehicleTier('${t.id}')" class="cursor-pointer p-3 rounded-2xl border-2 transition flex items-center justify-between ${active ? 'border-emerald-600 bg-emerald-50/70 shadow-sm' : 'border-slate-200 bg-white hover:border-emerald-300'}">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl ${active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'} flex items-center justify-center text-base"><i class="fa-solid ${t.icon}"></i></div>
          <div>
            <div class="font-extrabold text-xs text-slate-900">${t.name}</div>
            <div class="text-[11px] text-slate-500">${t.sub}</div>
            <div class="text-[10px] text-emerald-700 font-semibold">${t.eta}</div>
          </div>
        </div>
        <div class="text-right">
          <div class="font-black text-sm text-emerald-700">${price.toLocaleString('vi-VN')} đ</div>
          <span class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">-${t.discountPct}%</span>
        </div>
      </div>
    `;
  }).join('');

  const chosenTier = pricingConfig.tiers.find(t => t.id === selectedTierId) || pricingConfig.tiers[0];
  const finalPrice = calcTierPrice(chosenTier, km, weight);
  const marketPrice = Math.round((finalPrice / (1 - chosenTier.discountPct / 100)) / 50000) * 50000;

  document.getElementById('quoteFinalPrice').textContent = finalPrice.toLocaleString('vi-VN') + " đ";
  document.getElementById('quoteMarketStrike').textContent = marketPrice.toLocaleString('vi-VN') + " đ";

  setTimeout(() => renderBookingPreviewMap(originKey, destKey), 60);
}

function selectVehicleTier(tierId) { selectedTierId = tierId; recalculateBookingQuote(); }

function renderBookingPreviewMap(originKey, destKey) {
  const mapEl = document.getElementById('bookingPreviewMap');
  if (!mapEl || typeof L === 'undefined') return;
  if (bookingMapInstance) { bookingMapInstance.remove(); bookingMapInstance = null; }

  const o = HUBS[originKey], d = HUBS[destKey];
  bookingMapInstance = L.map('bookingPreviewMap').setView(o.coords, 7);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(bookingMapInstance);

  L.circleMarker(o.coords, { radius: 8, fillColor: "#059669", color: "#fff", weight: 2, fillOpacity: 1 }).addTo(bookingMapInstance).bindPopup(`<b>Điểm lấy hàng:</b> ${o.name}`);
  L.circleMarker(d.coords, { radius: 8, fillColor: "#ef4444", color: "#fff", weight: 2, fillOpacity: 1 }).addTo(bookingMapInstance).bindPopup(`<b>Điểm giao hàng:</b> ${d.name}`);
  L.polyline([o.coords, d.coords], { color: '#059669', weight: 4, dashArray: '8, 8' }).addTo(bookingMapInstance);

  [[0.08, 0.06], [-0.07, 0.09], [0.05, -0.08]].forEach((off, idx) => {
    const ic = L.divIcon({ className: 'truck-gps-marker', html: '<i class="fa-solid fa-truck text-[10px]"></i>', iconSize: [24, 24], iconAnchor: [12, 12] });
    L.marker([o.coords[0] + off[0], o.coords[1] + off[1]], { icon: ic }).addTo(bookingMapInstance).bindPopup(`Xe rỗng sẵn sàng #${idx + 1}`);
  });

  if (originKey !== destKey) bookingMapInstance.fitBounds(L.latLngBounds([o.coords, d.coords]), { padding: [35, 35] });
}

function bookTruckNow() {
  const originKey = document.getElementById('bookOrigin').value;
  const destKey = document.getElementById('bookDest').value;
  if (originKey === destKey) return alert("Vui lòng chọn Điểm lấy hàng và Điểm giao hàng khác nhau!");

  const weight = parseFloat(document.getElementById('bookWeight').value) || 6;
  const cargo = document.getElementById('bookCargo').value.trim() || "Hàng bách hóa";
  const km = calcDistanceKm(originKey, destKey);
  const tier = pricingConfig.tiers.find(t => t.id === selectedTierId) || pricingConfig.tiers[0];
  const price = calcTierPrice(tier, km, weight);
  const newCode = "TM-" + Math.floor(820 + Math.random() * 170);

  document.getElementById('modalMatching').classList.remove('hidden');
  document.getElementById('matchingRadarState').classList.remove('hidden');
  document.getElementById('matchingFoundState').classList.add('hidden');

  setTimeout(() => {
    const newBooking = {
      code: newCode, originKey, destKey, route: `${HUBS[originKey].short} ➔ ${HUBS[destKey].short}`,
      distanceKm: km, tierName: tier.name, cargo: `${weight} Tấn ${cargo}`,
      shipper: currentUser ? currentUser.fullName : "Khách hàng TruckM4te",
      carrier: "Nguyễn Văn Hùng (Nhà xe Hùng Phát)", plate: "43C-289.14",
      rawPrice: price, status: "driver_accepted", progress: 20,
      province: HUBS[originKey].name, location: `Tài xế đang di chuyển tới điểm lấy hàng (${HUBS[originKey].short})`,
      eta: "Xe tới lấy hàng trong 15 phút", escrowStatus: "Đang khóa quỹ Escrow",
      coords: { origin: HUBS[originKey].coords, current: HUBS[originKey].coords, dest: HUBS[destKey].coords },
      steps: [
        { time: "Vừa xong", title: `Đặt xe thành công (${price.toLocaleString('vi-VN')}đ)`, desc: `Hạng xe: ${tier.name} · Quãng đường ${km} km.`, done: true, current: true },
        { time: "Dự kiến", title: "Bốc hàng & Vận chuyển", desc: "Tài xế Nguyễn Văn Hùng đang tới điểm lấy hàng.", done: false },
        { time: "Dự kiến", title: `Giao hàng tại ${HUBS[destKey].short}`, desc: "Hoàn tất đơn hàng & e-POD.", done: false }
      ]
    };
    bookingsDB.unshift(newBooking);
    selectedTrackingId = newCode;
    saveDatabase();

    document.getElementById('matchedOrderCode').textContent = "#" + newCode;
    document.getElementById('matchedOrderPrice').textContent = price.toLocaleString('vi-VN') + " đ";
    document.getElementById('matchingRadarState').classList.add('hidden');
    document.getElementById('matchingFoundState').classList.remove('hidden');
  }, 1600);
}

function goToMatchedTracking() { document.getElementById('modalMatching').classList.add('hidden'); switchTab('tracking'); }

// ==========================================
// 3. MÀN HÌNH TÀI XẾ / NHÀ XE
// ==========================================
function toggleDriverOnline() {
  driverIsOnline = !driverIsOnline;
  const dot = document.getElementById('driverOnlineDot');
  const lbl = document.getElementById('driverStatusLabel');
  const btn = document.getElementById('btnToggleOnline');
  if (driverIsOnline) {
    dot.className = "w-3 h-3 rounded-full bg-emerald-400 animate-pulse";
    lbl.textContent = "Đang bật nhận chuyến chiều về (Online)";
    btn.className = "flex-1 md:flex-initial px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs transition";
    btn.innerHTML = `<i class="fa-solid fa-power-off mr-1"></i> Đang Online (Bấm để tắt)`;
  } else {
    dot.className = "w-3 h-3 rounded-full bg-slate-500";
    lbl.textContent = "Đang tắt nhận chuyến (Offline)";
    btn.className = "flex-1 md:flex-initial px-5 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 font-extrabold text-xs transition";
    btn.innerHTML = `<i class="fa-solid fa-power-off mr-1"></i> Đang Offline (Bấm để bật)`;
  }
  renderDriverView();
}

function renderDriverView() {
  const activeJob = bookingsDB.find(b => ['driver_accepted', 'picked_up', 'in_transit'].includes(b.status));
  const activeBox = document.getElementById('driverActiveJobBox');

  if (activeJob) {
    activeBox.classList.remove('hidden');
    const netEarn = Math.round(activeJob.rawPrice * (1 - pricingConfig.platformFeePercent / 100));
    let nextBtnText = "Đã bốc hàng xong", nextStatus = "picked_up";
    if (activeJob.status === 'picked_up') { nextBtnText = "Bắt đầu chạy tuyến"; nextStatus = "in_transit"; }
    else if (activeJob.status === 'in_transit') { nextBtnText = "Hoàn tất giao hàng (e-POD)"; nextStatus = "completed"; }

    activeBox.innerHTML = `
      <div class="bg-emerald-50 border-2 border-emerald-500 rounded-3xl p-5 shadow-sm space-y-3">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-600 text-white">CHUYẾN ĐANG THỰC HIỆN #${activeJob.code}</span>
          <span class="text-sm font-black text-emerald-800">Thực nhận: ${netEarn.toLocaleString('vi-VN')} đ</span>
        </div>
        <div class="text-base font-black text-slate-900">${activeJob.route} (${activeJob.distanceKm} km) · ${activeJob.cargo}</div>
        <div class="text-xs text-slate-600">Khách gửi: <b>${activeJob.shipper}</b> · Hạng xe: <b>${activeJob.tierName}</b></div>
        <div class="flex flex-col sm:flex-row gap-2 pt-2">
          <button onclick="driverAdvanceJob('${activeJob.code}', '${nextStatus}')" class="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition">${nextBtnText}</button>
          <button onclick="selectTracking('${activeJob.code}'); switchTab('tracking');" class="px-4 py-2.5 bg-white border border-slate-300 text-slate-700 rounded-xl font-bold text-xs hover:bg-slate-50">Mở bản đồ GPS</button>
        </div>
      </div>
    `;
  } else activeBox.classList.add('hidden');

  const grid = document.getElementById('driverPendingJobsGrid');
  if (!driverIsOnline) {
    grid.innerHTML = `<div class="col-span-3 text-center py-10 bg-white rounded-3xl border border-slate-200 text-xs text-slate-400">Bạn đang ở chế độ Offline. Hãy bật Online ở trên để nhận cuốc xe chiều về.</div>`;
    return;
  }

  const pending = bookingsDB.filter(b => b.status === 'pending');
  if (pending.length === 0) {
    grid.innerHTML = `<div class="col-span-3 text-center py-10 bg-white rounded-3xl border border-slate-200 text-xs text-slate-400">Hiện chưa có cuốc xe mới đang chờ.</div>`;
    return;
  }

  grid.innerHTML = pending.map(job => {
    const netEarn = Math.round(job.rawPrice * (1 - pricingConfig.platformFeePercent / 100));
    return `
      <div class="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
        <div>
          <div class="flex justify-between items-center mb-2">
            <span class="font-mono font-black text-xs text-emerald-700">#${job.code}</span>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">${job.distanceKm} km</span>
          </div>
          <h4 class="font-black text-slate-900 text-sm">${job.route}</h4>
          <p class="text-xs text-slate-500 mt-1">${job.cargo} · ${job.tierName}</p>
          <div class="mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 flex justify-between items-center text-xs">
            <span class="text-slate-600">Thực nhận (sau phí ${pricingConfig.platformFeePercent}%):</span>
            <b class="text-emerald-700 text-sm">${netEarn.toLocaleString('vi-VN')} đ</b>
          </div>
        </div>
        <button onclick="driverAcceptJob('${job.code}')" class="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-extrabold text-xs transition"><i class="fa-solid fa-check mr-1"></i> Nhận chuyến ngay</button>
      </div>
    `;
  }).join('');
}

function driverAcceptJob(code) {
  const job = bookingsDB.find(b => b.code === code);
  if (!job) return;
  job.status = 'driver_accepted'; job.carrier = currentUser ? currentUser.fullName : "Nhà xe Hùng Phát";
  job.plate = "43C-289.14"; job.progress = 25; job.escrowStatus = "Đang khóa quỹ Escrow";
  job.location = "Tài xế đã nhận cuốc và đang tới điểm lấy hàng";
  job.steps.push({ time: "Vừa xong", title: `Tài xế ${job.carrier} đã nhận chuyến`, desc: "Đang di chuyển đến kho lấy hàng.", done: true, current: true });
  saveDatabase(); renderDriverView(); alert(`Đã nhận chuyến #${code} thành công!`);
}

function driverAdvanceJob(code, nextStatus) {
  const job = bookingsDB.find(b => b.code === code);
  if (!job) return;
  job.status = nextStatus;
  if (nextStatus === 'picked_up') { job.progress = 50; job.location = "Đã bốc hàng xong, chuẩn bị xuất bến"; }
  else if (nextStatus === 'in_transit') { job.progress = 75; job.location = "Đang vận chuyển trên lộ trình chính"; }
  else if (nextStatus === 'completed') {
    job.progress = 100; job.coords.current = job.coords.dest; job.province = "Đã đến điểm giao hàng";
    job.location = "Hoàn tất giao hàng thành công"; job.escrowStatus = "Đã giải ngân e-POD";
    job.steps.forEach(s => { s.done = true; s.current = false; });
    alert(`Chuyến #${code} đã hoàn tất!`);
  }
  saveDatabase(); renderDriverView();
}

// ==========================================
// 4. THEO DÕI GPS TRỰC TIẾP
// ==========================================
function renderTrackingView() {
  const role = getEffectiveRole();
  document.getElementById('trackingOrderList').innerHTML = bookingsDB.map(order => `
    <div onclick="selectTracking('${order.code}')" class="cursor-pointer p-4 rounded-2xl border transition ${order.code === selectedTrackingId ? 'bg-emerald-50/70 border-emerald-500 shadow-sm' : 'bg-white border-slate-200 hover:border-emerald-300'}">
      <div class="flex justify-between items-center mb-1">
        <span class="font-mono font-black text-xs text-emerald-800">#${order.code}</span>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${order.progress === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}">${order.progress === 100 ? 'Hoàn tất' : order.progress + '%'}</span>
      </div>
      <p class="font-extrabold text-sm text-slate-900">${order.route}</p>
      <p class="text-[11px] font-semibold text-emerald-700 mt-1"><i class="fa-solid fa-location-dot mr-1"></i> ${order.province}</p>
    </div>
  `).join('');

  const order = bookingsDB.find(o => o.code === selectedTrackingId) || bookingsDB[0];
  if (!order) return;

  const stepsHtml = order.steps.map(st => `
    <div class="relative pl-6 pb-4 border-l-2 ${st.done ? 'border-emerald-500' : 'border-slate-200'} last:pb-0">
      <span class="absolute -left-[9px] top-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${st.current ? 'bg-emerald-600 text-white ring-4 ring-emerald-100' : (st.done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500')}">${st.done ? '<i class="fa-solid fa-check"></i>' : ''}</span>
      <div class="flex justify-between items-center"><h5 class="text-xs font-extrabold ${st.done ? 'text-slate-900' : 'text-slate-400'}">${st.title}</h5><span class="text-[11px] font-mono font-bold text-emerald-700">${st.time}</span></div>
      <p class="text-[11px] text-slate-500 mt-0.5">${st.desc}</p>
    </div>
  `).join('');

  const badge = role === 'admin'
    ? `<span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800"><i class="fa-solid fa-vault mr-1"></i>${order.escrowStatus}</span>`
    : `<span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">${order.progress === 100 ? 'Đã giao hàng' : 'Đang hoạt động'}</span>`;

  document.getElementById('trackingDetailPanel').innerHTML = `
    <div class="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pb-4 border-b border-slate-100">
      <div><div class="flex flex-wrap items-center gap-2"><span class="font-mono font-black text-base text-emerald-700">#${order.code}</span>${badge}</div><h3 class="text-base sm:text-lg font-black text-slate-900 mt-1">${order.route} · ${order.cargo}</h3></div>
      <div class="sm:text-right"><span class="text-[10px] uppercase font-bold text-slate-400 block">Giá niêm yết</span><span class="text-base font-black text-slate-900">${order.rawPrice.toLocaleString('vi-VN')} đ</span></div>
    </div>
    <div class="space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-xl text-xs">
        <span class="font-bold text-emerald-900"><i class="fa-solid fa-location-crosshairs mr-1"></i> ${order.province}</span>
        <span class="text-[11px] text-emerald-700 font-semibold">Tài xế: <b>${order.carrier} (${order.plate})</b></span>
      </div>
      <div id="liveOrderMap" class="w-full h-60 sm:h-72 rounded-2xl border border-slate-300 overflow-hidden"></div>
    </div>
    <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
      <div class="flex justify-between text-xs font-bold"><span class="text-emerald-700">${order.location}</span><span>${order.progress}%</span></div>
      <div class="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden"><div class="bg-emerald-600 h-full rounded-full" style="width:${order.progress}%"></div></div>
      <div class="flex justify-between text-[11px] text-slate-500"><span>Khách hàng: <b>${order.shipper}</b></span><span>${order.eta}</span></div>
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

  const truckIcon = L.divIcon({ className: 'truck-gps-marker', html: '<i class="fa-solid fa-truck text-xs"></i>', iconSize: [32, 32], iconAnchor: [16, 16] });
  L.marker(order.coords.current, { icon: truckIcon }).addTo(trackingMapInstance).bindPopup(`<b>#${order.code} (${order.plate})</b><br/>${order.province}`).openPopup();
  trackingMapInstance.fitBounds(L.latLngBounds([order.coords.origin, order.coords.current, order.coords.dest]), { padding: [30, 30] });
}

function selectTracking(code) { selectedTrackingId = code; renderTrackingView(); }

function searchTrackingOrder() {
  const q = document.getElementById('trackingSearchInput').value.trim().toUpperCase().replace('#', '');
  const found = bookingsDB.find(o => o.code.includes(q));
  if (found) { selectedTrackingId = found.code; renderTrackingView(); }
  else alert("Không tìm thấy mã chuyến! Thử nhập: TM-801, TM-802 hoặc TM-803.");
}

// ==========================================
// 5. LỊCH SỬ ĐƠN / THU NHẬP
// ==========================================
function renderHistoryView() {
  const isCarrier = getEffectiveRole() === 'carrier';
  document.getElementById('historyTitle').textContent = isCarrier ? "Thu nhập & Lịch sử chuyến xe" : "Đơn đặt xe của tôi";
  document.getElementById('historySub').textContent = isCarrier ? "Doanh thu thực nhận từ các cuốc xe chiều về." : "Lịch sử các chuyến xe đã đặt với giá niêm yết cố định.";
  document.getElementById('historyRolePill').textContent = isCarrier ? "Tài khoản: Nhà xe" : "Tài khoản: Chủ hàng";

  const totalValue = bookingsDB.reduce((a, b) => a + b.rawPrice, 0);
  document.getElementById('historyStatsGrid').innerHTML = isCarrier
    ? `<div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Tổng chuyến đã nhận</span><div class="text-2xl font-black text-slate-800 mt-1">${bookingsDB.length} chuyến</div></div>
       <div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Thu nhập thực nhận</span><div class="text-2xl font-black text-emerald-700 mt-1">${Math.round(totalValue * (1 - pricingConfig.platformFeePercent / 100)).toLocaleString('vi-VN')} đ</div></div>
       <div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Đánh giá tài xế</span><div class="text-2xl font-black text-amber-500 mt-1">4.9 ⭐</div></div>`
    : `<div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Tổng đơn đã đặt</span><div class="text-2xl font-black text-slate-800 mt-1">${bookingsDB.length} đơn</div></div>
       <div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Chi phí đã tiết kiệm</span><div class="text-2xl font-black text-emerald-700 mt-1">${Math.round(totalValue * 0.3).toLocaleString('vi-VN')} đ</div></div>
       <div class="bg-white p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Thời gian khớp TB</span><div class="text-2xl font-black text-slate-800 mt-1">3 phút</div></div>`;

  document.getElementById('historyTableBody').innerHTML = bookingsDB.map(b => `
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

// ==========================================
// 6. QUẢN TRỊ ADMIN & VÍ ESCROW ĐỘC QUYỀN ADMIN
// ==========================================
function renderAdminEscrowView() {
  const locked = bookingsDB.filter(x => x.progress < 100);
  const done = bookingsDB.filter(x => x.progress === 100);
  const lockedSum = locked.reduce((a, b) => a + b.rawPrice, 0);
  const doneSum = done.reduce((a, b) => a + b.rawPrice, 0);
  const feeTotal = Math.round((lockedSum + doneSum) * (pricingConfig.platformFeePercent / 100));

  document.getElementById('escrowAdminKpis').innerHTML = `
    <div class="bg-white p-5 rounded-2xl border border-amber-200 shadow-sm"><span class="text-xs text-slate-400 font-bold uppercase">Tiền đang khóa (Escrow)</span><div class="text-2xl font-black text-amber-700 mt-1">${lockedSum.toLocaleString('vi-VN')} đ</div></div>
    <div class="bg-white p-5 rounded-2xl border border-emerald-200 shadow-sm"><span class="text-xs text-slate-400 font-bold uppercase">Đã giải ngân e-POD</span><div class="text-2xl font-black text-emerald-700 mt-1">${doneSum.toLocaleString('vi-VN')} đ</div></div>
    <div class="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm"><span class="text-xs text-slate-400 font-bold uppercase">Phí sàn thu (${pricingConfig.platformFeePercent}%)</span><div class="text-2xl font-black text-slate-900 mt-1">+${feeTotal.toLocaleString('vi-VN')} đ</div></div>
  `;

  document.getElementById('escrowLedgerBody').innerHTML = bookingsDB.map(b => {
    const fee = Math.round(b.rawPrice * (pricingConfig.platformFeePercent / 100));
    return `
      <tr>
        <td class="p-3 font-mono font-bold">#${b.code}</td>
        <td class="p-3"><div class="font-bold">${b.route}</div><div class="text-slate-400">${b.tierName}</div></td>
        <td class="p-3"><div><b>Gửi:</b> ${b.shipper}</div><div class="text-slate-400"><b>Xe:</b> ${b.carrier}</div></td>
        <td class="p-3 font-bold">${b.rawPrice.toLocaleString('vi-VN')} đ</td>
        <td class="p-3 font-bold text-emerald-700">+${fee.toLocaleString('vi-VN')} đ</td>
        <td class="p-3"><span class="px-2 py-0.5 rounded font-bold ${b.progress === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${b.escrowStatus}</span></td>
        <td class="p-3 text-right space-x-1">
          ${b.progress < 100
            ? `<button onclick="adminSettleEscrow('${b.code}')" class="px-2.5 py-1 bg-emerald-600 text-white rounded-lg font-bold">Giải ngân</button>
               <button onclick="adminRefundEscrow('${b.code}')" class="px-2.5 py-1 bg-red-50 text-red-600 border border-red-200 rounded-lg font-bold">Hoàn tiền</button>`
            : `<span class="text-emerald-700 font-bold">Đã tất toán</span>`}
        </td>
      </tr>
    `;
  }).join('');
}

function adminSettleEscrow(code) {
  const b = bookingsDB.find(x => x.code === code);
  if (!b) return;
  b.progress = 100; b.status = 'completed'; b.coords.current = b.coords.dest; b.escrowStatus = "Đã giải ngân e-POD";
  saveDatabase(); renderAdminEscrowView();
}

function adminRefundEscrow(code) {
  if (!confirm(`Hoàn tiền ký quỹ chuyến #${code} về Khách hàng?`)) return;
  const b = bookingsDB.find(x => x.code === code);
  if (!b) return;
  b.progress = 100; b.status = 'cancelled'; b.escrowStatus = "Đã hoàn tiền (Admin)";
  saveDatabase(); renderAdminEscrowView();
}

function switchAdminSubTab(tab) {
  document.querySelectorAll('.adm-sub-panel').forEach(p => { p.classList.add('hidden'); p.classList.remove('block'); });
  document.getElementById(`adm-panel-${tab}`).classList.remove('hidden');
  document.getElementById(`adm-panel-${tab}`).classList.add('block');
  document.querySelectorAll('.adm-sub-btn').forEach(b => b.className = "adm-sub-btn shrink-0 px-4 py-2 rounded-xl text-xs font-extrabold bg-white border border-slate-200 text-slate-600");
  document.getElementById(`adm-tab-${tab}`).className = "adm-sub-btn shrink-0 px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 text-white";
}

function renderAdminDashboard() {
  const totalEscrow = bookingsDB.reduce((a, b) => a + b.rawPrice, 0);
  document.getElementById('adminKpiCards').innerHTML = `
    <div class="bg-white p-4 rounded-2xl border border-slate-200"><span class="text-[11px] text-slate-400 font-bold uppercase">Tài khoản User</span><div class="text-2xl font-black text-slate-900 mt-1">${usersDB.length}</div></div>
    <div class="bg-white p-4 rounded-2xl border border-slate-200"><span class="text-[11px] text-slate-400 font-bold uppercase">Tổng chuyến đặt xe</span><div class="text-2xl font-black text-emerald-700 mt-1">${bookingsDB.length}</div></div>
    <div onclick="switchTab('escrow')" class="cursor-pointer bg-amber-50 p-4 rounded-2xl border border-amber-200 hover:border-amber-400"><span class="text-[11px] text-amber-800 font-bold uppercase">Ví Escrow (Độc quyền)</span><div class="text-xl font-black text-amber-900 mt-1">${totalEscrow.toLocaleString('vi-VN')} đ</div></div>
    <div class="bg-white p-4 rounded-2xl border border-slate-200"><span class="text-[11px] text-slate-400 font-bold uppercase">Phí sàn chiết khấu</span><div class="text-2xl font-black text-slate-900 mt-1">${pricingConfig.platformFeePercent}%</div></div>
  `;

  document.getElementById('adminBookingsBody').innerHTML = bookingsDB.map(b => `
    <tr>
      <td class="p-3 font-mono font-bold">#${b.code}</td>
      <td class="p-3 font-bold">${b.shipper}</td>
      <td class="p-3">${b.route} (${b.distanceKm} km)</td>
      <td class="p-3">${b.tierName} · ${b.cargo}</td>
      <td class="p-3 font-bold text-emerald-700">${b.rawPrice.toLocaleString('vi-VN')} đ</td>
      <td class="p-3"><span class="px-2 py-0.5 rounded bg-slate-100 font-bold">${b.status}</span></td>
      <td class="p-3 text-right"><button onclick="adminDeleteBooking('${b.code}')" class="px-2.5 py-1 bg-red-50 text-red-600 border border-red-200 rounded-lg font-bold">Xóa</button></td>
    </tr>
  `).join('');

  document.getElementById('adminUsersTableBody').innerHTML = usersDB.map(u => `
    <tr>
      <td class="p-3 font-mono font-bold">#${u.id}</td>
      <td class="p-3 font-bold">${u.fullName}<div class="text-[10px] text-slate-400 font-normal">${u.extraInfo || ''}</div></td>
      <td class="p-3"><div>${u.email}</div><div class="text-slate-400">${u.phone}</div></td>
      <td class="p-3 uppercase text-[10px] font-extrabold">${u.role}</td>
      <td class="p-3"><span class="px-2 py-0.5 rounded font-bold ${u.status === 'Hoạt động' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}">${u.status}</span></td>
      <td class="p-3 text-right">${u.role !== 'admin' ? `<button onclick="adminToggleUserStatus(${u.id})" class="px-2.5 py-1 bg-slate-800 text-white rounded-lg font-bold">${u.status === 'Hoạt động' ? 'Khóa' : 'Mở'}</button>` : '<span class="text-slate-400">Admin gốc</span>'}</td>
    </tr>
  `).join('');

  document.getElementById('cfgPlatformFee').value = pricingConfig.platformFeePercent;
  document.getElementById('cfgRateBat').value = pricingConfig.tiers[0].ratePerKm;
  document.getElementById('cfgRateKin').value = pricingConfig.tiers[1].ratePerKm;
  document.getElementById('cfgRateLanh').value = pricingConfig.tiers[2].ratePerKm;
}

function adminDeleteBooking(code) { if (!confirm(`Xóa đơn #${code}?`)) return; bookingsDB = bookingsDB.filter(x => x.code !== code); saveDatabase(); renderAdminDashboard(); }
function adminToggleUserStatus(id) { const u = usersDB.find(x => x.id === id); if (u) { u.status = u.status === "Hoạt động" ? "Đã khóa" : "Hoạt động"; saveDatabase(); renderAdminDashboard(); } }

function saveAdminPricing(e) {
  e.preventDefault();
  pricingConfig.platformFeePercent = parseFloat(document.getElementById('cfgPlatformFee').value) || 4;
  pricingConfig.tiers[0].ratePerKm = parseInt(document.getElementById('cfgRateBat').value) || 9500;
  pricingConfig.tiers[1].ratePerKm = parseInt(document.getElementById('cfgRateKin').value) || 11000;
  pricingConfig.tiers[2].ratePerKm = parseInt(document.getElementById('cfgRateLanh').value) || 13500;
  saveDatabase(); alert("Đã cập nhật bảng giá niêm yết toàn sàn thành công!"); renderAdminDashboard();
}

function resetDatabaseToDefault() { if (confirm("Khôi phục dữ liệu mặc định?")) { localStorage.clear(); location.reload(); } }
function exportDatabaseJSON() {
  const data = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ usersDB, bookingsDB, pricingConfig }, null, 2));
  const a = document.createElement('a'); a.href = data; a.download = "truckm4te_db_v2.json"; a.click();
}

// ==========================================
// 7. ĐĂNG NHẬP & ĐĂNG KÝ
// ==========================================
function openAuthModal(mode) {
  closeMobileMenu();
  document.getElementById('modalAuth').classList.remove('hidden');
  const isLogin = mode === 'login';
  document.getElementById('formLogin').classList.toggle('hidden', !isLogin);
  document.getElementById('formRegister').classList.toggle('hidden', isLogin);
  document.getElementById('tabBtnLogin').className = isLogin ? "py-2 rounded-lg bg-white text-emerald-700 shadow-sm" : "py-2 rounded-lg text-slate-500";
  document.getElementById('tabBtnRegister').className = !isLogin ? "py-2 rounded-lg bg-white text-emerald-700 shadow-sm" : "py-2 rounded-lg text-slate-500";
}
function closeAuthModal() { document.getElementById('modalAuth').classList.add('hidden'); }
function toggleRegisterFields() {
  const isShipper = document.getElementById('regRole').value === 'shipper';
  document.getElementById('regNameLabel').textContent = isShipper ? "Tên Doanh nghiệp / Chủ hàng" : "Tên Nhà xe / Chủ xe";
  document.getElementById('regExtraLabel').textContent = isShipper ? "Mã số thuế / Địa chỉ kho" : "Biển số xe & Tải trọng";
}
function submitLogin(e) {
  e.preventDefault();
  const id = document.getElementById('loginIdentifier').value.trim().toLowerCase();
  const pw = document.getElementById('loginPassword').value;
  const u = usersDB.find(x => (x.email.toLowerCase() === id || x.phone === id) && x.password === pw);
  if (!u) return alert("Sai tài khoản hoặc mật khẩu! Bạn có thể chọn nút Đăng nhập nhanh Demo bên dưới.");
  if (u.status !== "Hoạt động") return alert("Tài khoản đã bị Admin khóa!");
  loginSuccess(u);
}
function quickDemoLogin(role) { const u = usersDB.find(x => x.role === role); if (u) loginSuccess(u); }
function submitRegister(e) {
  e.preventDefault();
  const u = {
    id: Date.now(), role: document.getElementById('regRole').value,
    fullName: document.getElementById('regFullName').value.trim(),
    email: document.getElementById('regEmail').value.trim(),
    phone: document.getElementById('regPhone').value.trim(),
    extraInfo: document.getElementById('regExtraInfo').value.trim(),
    password: document.getElementById('regPassword').value, status: "Hoạt động"
  };
  usersDB.push(u); saveDatabase(); document.getElementById('formRegister').reset(); loginSuccess(u);
}
function loginSuccess(user) {
  currentUser = user;
  localStorage.setItem('tm4_currentUser_v2', JSON.stringify(user));
  closeAuthModal();
  updateAuthHeaderUI();
  goHomeByRole();
  refreshAiChatContext();
}
function logoutAccount() {
  currentUser = null;
  localStorage.removeItem('tm4_currentUser_v2');
  updateAuthHeaderUI();
  switchTab('booking');
  refreshAiChatContext();
}
function updateAuthHeaderUI() {
  const area = document.getElementById('authHeaderArea');
  if (currentUser) {
    const badge = currentUser.role === 'admin'
      ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-extrabold text-[10px]">ADMIN</span>`
      : (currentUser.role === 'shipper'
        ? `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[10px] hidden sm:inline">CHỦ HÀNG</span>`
        : `<span class="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-extrabold text-[10px] hidden sm:inline">NHÀ XE</span>`);
    area.innerHTML = `
      <div class="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200 text-xs">
        ${badge}
        <span class="font-bold text-slate-800 max-w-[90px] sm:max-w-[140px] truncate">${currentUser.fullName}</span>
        <button onclick="logoutAccount()" title="Đăng xuất" class="text-red-500 hover:text-red-700 px-1"><i class="fa-solid fa-right-from-bracket"></i></button>
      </div>
    `;
  } else {
    area.innerHTML = `
      <button onclick="openAuthModal('login')" class="border border-emerald-300 text-emerald-700 hover:bg-emerald-50 px-3 py-1.5 rounded-lg text-xs font-bold transition">Đăng nhập</button>
      <button onclick="openAuthModal('register')" class="bg-emerald-600 text-white hover:bg-emerald-700 px-3 py-1.5 rounded-lg text-xs font-bold transition hidden sm:inline-block">Đăng ký</button>
    `;
  }
}

// ==========================================
// 8. BỘ NÃO AI COPILOT + TRÍ TUỆ NHÂN TẠO GEMINI THẬT
// ==========================================
function parseLogisticsText(rawText) {
  const val = rawText.toLowerCase();
  let weightNum = 6;
  const mTon = val.match(/(\d+(?:[.,]\d+)?)\s*(tấn|tan|t\b)/i);
  if (mTon) weightNum = parseFloat(mTon[1].replace(',', '.'));

  let tierId = 'bat';
  if (val.includes("kín")) tierId = 'kin';
  else if (val.includes("lạnh") || val.includes("bảo ôn") || val.includes("hải sản") || val.includes("tươi")) tierId = 'lanh';

  const hubMap = [
    { key: 'danang', keys: ['đà nẵng', 'hòa khánh', 'liên chiểu'] },
    { key: 'quangnam', keys: ['quảng nam', 'tam kỳ', 'chu lai', 'núi thành'] },
    { key: 'quangngai', keys: ['quảng ngãi', 'tịnh phong', 'sa huỳnh'] },
    { key: 'quynhon', keys: ['quy nhơn', 'bình định'] },
    { key: 'hue', keys: ['huế', 'phú bài'] },
    { key: 'hanoi', keys: ['hà nội', 'ngọc hồi'] }
  ];

  let foundHubs = [];
  hubMap.forEach(h => {
    for (const k of h.keys) {
      const idx = val.indexOf(k);
      if (idx !== -1) { foundHubs.push({ key: h.key, idx }); break; }
    }
  });
  foundHubs.sort((a, b) => a.idx - b.idx);

  let originKey = foundHubs[0]?.key || 'danang';
  let destKey = foundHubs[1]?.key || (originKey === 'quynhon' ? 'danang' : 'quynhon');

  let cargo = "Nông sản đóng bao";
  const cargoMap = [
    { k: ["nông sản", "gạo", "lúa", "cà phê", "tiêu"], l: "Nông sản" },
    { k: ["trái cây", "sầu riêng", "dưa hấu", "hoa quả"], l: "Trái cây tươi" },
    { k: ["hải sản", "thủy sản", "cá", "tôm", "mực"], l: "Thủy hải sản" },
    { k: ["bao bì", "carton", "giấy"], l: "Bao bì Carton" },
    { k: ["xi măng", "sắt", "thép", "gạch", "vlxd"], l: "Vật liệu xây dựng" },
    { k: ["gỗ", "nội thất"], l: "Gỗ & Nội thất" }
  ];
  for (const c of cargoMap) if (c.k.some(w => val.includes(w))) { cargo = c.l; break; }

  const km = calcDistanceKm(originKey, destKey);
  const tier = pricingConfig.tiers.find(t => t.id === tierId) || pricingConfig.tiers[0];
  const price = calcTierPrice(tier, km, weightNum);

  return { originKey, destKey, cargo, weightNum, tierId, tierName: tier.name, km, price };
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

function toggleAiKeyPanel() {
  const p = document.getElementById('aiKeyPanel');
  p.classList.toggle('hidden');
  document.getElementById('geminiApiKeyInput').value = geminiApiKey;
}

function saveGeminiApiKey() {
  geminiApiKey = document.getElementById('geminiApiKeyInput').value.trim();
  localStorage.setItem('tm4_gemini_api_key', geminiApiKey);
  document.getElementById('aiKeyPanel').classList.add('hidden');
  updateAiModeBadge();
  appendChatBubble(geminiApiKey
    ? `✅ Đã kết nối thành công <b>Gemini AI thật</b>! Giờ bạn có thể trò chuyện, hỏi đáp mọi kiến thức logistics và ra lệnh đặt xe tự nhiên bằng AI Copilot.`
    : `Đã chuyển về chế độ <b>AI Smart Offline</b> (không dùng API Key).`
  );
}

function updateAiModeBadge() {
  const b = document.getElementById('aiModeBadge');
  if (!b) return;
  if (geminiApiKey) {
    b.textContent = "GEMINI LIVE";
    b.className = "text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-400 text-emerald-950 font-black uppercase";
  } else {
    b.textContent = "SMART";
    b.className = "text-[9px] px-1.5 py-0.5 rounded-full bg-white/20 font-bold uppercase";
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
  aiChatHistory = [];
  updateAiModeBadge();

  if (role === 'admin') {
    sub.textContent = "Trợ lý Quản trị viên (Admin)";
    chips.innerHTML = `
      <button onclick="sendQuickChat('Mở Ví Escrow cho tôi')" class="shrink-0 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold">💰 Ví Escrow</button>
      <button onclick="sendQuickChat('Thống kê toàn hệ thống hiện tại')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">📊 Thống kê</button>
      <button onclick="sendQuickChat('Kiểm tra đơn TM-801')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">🔍 Tra đơn TM-801</button>
    `;
    box.innerHTML = `<div class="p-3 rounded-2xl bg-white border border-slate-200">Xin chào <b>Admin</b>! Tôi là trợ lý AI của TruckM4te. Tôi nắm toàn bộ số liệu đơn hàng, người dùng và độc quyền <b>Ví Ký quỹ Escrow</b>. Bạn cần tra cứu hay điều hành mục nào?</div>`;
  } else if (role === 'carrier') {
    sub.textContent = "Hỗ trợ Tài xế / Nhà xe";
    chips.innerHTML = `
      <button onclick="sendQuickChat('Hướng dẫn tài xế nhận cuốc xe chiều về')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">📖 Cách nhận cuốc</button>
      <button onclick="sendQuickChat('Phí sàn và thu nhập tài xế tính thế nào?')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">💵 Thu nhập & Phí</button>
      <button onclick="sendQuickChat('Báo cáo ESG có lợi ích gì cho nhà xe?')" class="shrink-0 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-bold">🌿 Hỏi về ESG</button>
    `;
    box.innerHTML = `<div class="p-3 rounded-2xl bg-white border border-slate-200">Chào <b>Nhà xe</b>! Tôi có thể hướng dẫn bạn bật Online nhận cuốc chiều về giá niêm yết, giải thích cách tính thu nhập thực nhận hoặc tư vấn chứng nhận xanh ESG.</div>`;
  } else {
    sub.textContent = "Hỗ trợ Đặt xe · Liên kết Copilot";
    chips.innerHTML = `
      <button onclick="sendQuickChat('Hướng dẫn tôi cách đặt xe trên TruckM4te')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">📖 Cách đặt xe</button>
      <button onclick="sendQuickChat('Gửi 7 tấn hải sản đông lạnh từ Đà Nẵng ra Huế chiều nay')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">✨ Thử AI Copilot</button>
      <button onclick="sendQuickChat('Kiểm tra tiến độ đơn TM-801')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">📍 Tra đơn TM-801</button>
    `;
    box.innerHTML = `<div class="p-3 rounded-2xl bg-white border border-slate-200">Chào bạn! Tôi là <b>TruckM4te AI</b>. Bạn có thể hỏi tôi bất cứ điều gì về cách dùng web, cước phí, tra cứu mã đơn — hoặc <b>nhắn thẳng nhu cầu gửi hàng</b> để tôi liên kết <b>AI Copilot</b> báo giá và điền đơn tự động!</div>`;
  }
}

function sendQuickChat(t) { document.getElementById('aiChatInput').value = ''; processAiChatMessage(t); }
function handleAiChatSubmit(e) { e.preventDefault(); const i = document.getElementById('aiChatInput'); const t = i.value.trim(); if (!t) return; i.value = ''; processAiChatMessage(t); }

function appendChatBubble(html, isUser = false, id = '') {
  const b = document.getElementById('aiChatMessages');
  const idAttr = id ? `id="${id}"` : '';
  b.innerHTML += isUser
    ? `<div ${idAttr} class="p-2.5 rounded-2xl bg-emerald-600 text-white ml-auto max-w-[85%] shadow-sm">${html}</div>`
    : `<div ${idAttr} class="p-3 rounded-2xl bg-white border border-slate-200 text-slate-700 max-w-[92%] shadow-sm space-y-2 leading-relaxed">${html}</div>`;
  b.scrollTop = b.scrollHeight;
}

function buildSystemPromptForGemini() {
  const role = getEffectiveRole();
  const roleDesc = role === 'admin'
    ? 'Quản trị viên (Admin) - có toàn quyền xem Ví Ký quỹ Escrow, quản lý User, cấu hình bảng giá niêm yết.'
    : (role === 'carrier'
      ? 'Nhà xe / Tài xế (Carrier) - bật Online để nhận cuốc xe chiều về giá cố định, cập nhật GPS, xem Đội xe & ESG và Thu nhập.'
      : 'Khách hàng gửi hàng (Shipper) - đặt xe giá cố định giống Grab/Xanh SM (không mặc cả), chọn hạng xe Tiết Kiệm/Tiêu Chuẩn/Đông Lạnh và theo dõi GPS.');

  const orderSummary = bookingsDB.map(b => `${b.code}: ${b.route}, ${b.cargo}, ${b.rawPrice.toLocaleString('vi-VN')}đ, trạng thái ${b.progress}% (${b.province})`).join(' | ');
  const priceSummary = pricingConfig.tiers.map(t => `${t.name} (${t.id}): mở cửa ${t.baseFee}đ + ${t.ratePerKm}đ/km`).join('; ');

  return `Bạn là Trợ lý AI chính thức của nền tảng logistics TruckM4te (Dự án DTU Startup 2026 - đặt xe tải chiều về giá cố định giống Grab & Xanh SM).
Người dùng hiện tại đang ở vai trò: ${roleDesc}
Tên người dùng: ${currentUser ? currentUser.fullName : 'Khách chưa đăng nhập'}.
Dữ liệu thời gian thực trên hệ thống:
- Bảng giá hiện tại: ${priceSummary}. Phí sàn: ${pricingConfig.platformFeePercent}%.
- Các Hub hỗ trợ: danang (Đà Nẵng), quangnam (Quảng Nam), quangngai (Quảng Ngãi), quynhon (Quy Nhơn), hue (Huế), hanoi (Hà Nội).
- Danh sách đơn hàng hiện có: ${orderSummary}.
- Quy tắc bảo mật: Mục Ví Ký quỹ Escrow CHỈ dành riêng cho Admin. Nếu Chủ hàng hoặc Nhà xe hỏi về Escrow, giải thích ngắn gọn rằng Escrow được Admin vận hành bảo mật để bảo vệ dòng tiền an toàn.

Hãy trả lời bằng tiếng Việt tự nhiên, thân thiện, ngắn gọn, rõ ràng như một chuyên gia logistics thực thụ.
QUAN TRỌNG VỀ LIÊN KẾT AI COPILOT:
1. Nếu người dùng là Chủ hàng/Khách và nhắc đến nhu cầu gửi hàng hoặc hỏi giá một tuyến cụ thể (có điểm đi/đến hoặc số tấn/mặt hàng), hãy tư vấn tự nhiên VÀ thêm đúng 1 dòng cuối cùng theo định dạng:
[[COPILOT:{"originKey":"danang","destKey":"quynhon","cargo":"Nông sản","weightNum":6,"tierId":"bat"}]]
(chỉ dùng originKey/destKey trong: danang, quangnam, quangngai, quynhon, hue, hanoi; tierId trong: bat, kin, lanh).
2. Nếu người dùng muốn mở một màn hình cụ thể, thêm 1 dòng cuối cùng theo định dạng [[NAV:tracking]] hoặc [[NAV:booking]] hoặc [[NAV:driver]] hoặc [[NAV:escrow]] (chỉ dùng escrow khi vai trò là admin).`;
}

function formatMarkdownSimple(txt) {
  return txt
    .replace(/&/g, "&").replace(/</g, "<").replace(/>/g, ">")
    .replace(/\*\*(.*?)\*\*/g, "<b>$1</b>")
    .replace(/\*(.*?)\*/g, "<i>$1</i>")
    .replace(/\n/g, "<br/>");
}

function renderCopilotActionCard(p) {
  lastCopilotParsed = p;
  return `
    <div class="mt-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
      <div class="font-extrabold text-emerald-800 text-[11px]"><i class="fa-solid fa-wand-magic-sparkles mr-1"></i> Liên kết AI Copilot · Báo giá niêm yết</div>
      <div class="grid grid-cols-2 gap-1 text-[11px] text-slate-700">
        <div>Lấy hàng: <b>${HUBS[p.originKey].short}</b></div>
        <div>Giao hàng: <b>${HUBS[p.destKey].short}</b></div>
        <div>Hàng: <b>${p.cargo} (${p.weightNum}T)</b></div>
        <div>Quãng đường: <b>${p.km} km</b></div>
        <div class="col-span-2">Giá trọn gói (${p.tierName}): <b class="text-emerald-700">${p.price.toLocaleString('vi-VN')} đ</b></div>
      </div>
      <div class="flex gap-1.5">
        <button onclick="applyChatToBookingScreen(false)" class="flex-1 py-1.5 bg-slate-800 text-white rounded-lg font-bold text-[11px] hover:bg-slate-700">Điền vào Form</button>
        <button onclick="applyChatToBookingScreen(true)" class="flex-1 py-1.5 bg-emerald-600 text-white rounded-lg font-bold text-[11px] hover:bg-emerald-700">Đặt xe luôn</button>
      </div>
    </div>
  `;
}

async function processAiChatMessage(text) {
  appendChatBubble(formatMarkdownSimple(text), true);
  const role = getEffectiveRole();

  if (geminiApiKey) {
    const typingId = "ai-typing-" + Date.now();
    appendChatBubble(`<div class="flex items-center gap-1.5 py-1"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span><span class="text-[10px] text-slate-400 ml-1">Gemini AI đang suy nghĩ...</span></div>`, false, typingId);

    aiChatHistory.push({ role: "user", parts: [{ text }] });
    if (aiChatHistory.length > 10) aiChatHistory = aiChatHistory.slice(-10);

    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiApiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: buildSystemPromptForGemini() }] },
          contents: aiChatHistory
        })
      });

      const data = await res.json();
      document.getElementById(typingId)?.remove();

      if (!res.ok || !data.candidates?.[0]?.content?.parts?.[0]?.text) {
        throw new Error(data.error?.message || "Lỗi kết nối Gemini API");
      }

      let replyRaw = data.candidates[0].content.parts[0].text;
      aiChatHistory.push({ role: "model", parts: [{ text: replyRaw }] });

      let extraHtml = '';
      const copilotMatch = replyRaw.match(/\[\[COPILOT:(\{.*?\})\]\]/);
      if (copilotMatch) {
        replyRaw = replyRaw.replace(copilotMatch[0], '').trim();
        try {
          const obj = JSON.parse(copilotMatch[1]);
          if (role === 'shipper' && HUBS[obj.originKey] && HUBS[obj.destKey]) {
            const tier = pricingConfig.tiers.find(t => t.id === obj.tierId) || pricingConfig.tiers[0];
            const km = calcDistanceKm(obj.originKey, obj.destKey);
            const price = calcTierPrice(tier, km, obj.weightNum || 6);
            extraHtml += renderCopilotActionCard({
              originKey: obj.originKey, destKey: obj.destKey,
              cargo: obj.cargo || 'Hàng bách hóa', weightNum: obj.weightNum || 6,
              tierId: tier.id, tierName: tier.name, km, price
            });
          }
        } catch (err) {}
      }

      const navMatch = replyRaw.match(/\[\[NAV:([a-z]+)\]\]/);
      if (navMatch) {
        replyRaw = replyRaw.replace(navMatch[0], '').trim();
        const targetTab = navMatch[1];
        if (targetTab !== 'escrow' || role === 'admin') {
          extraHtml += `<button onclick="switchTab('${targetTab}'); toggleAiChat();" class="w-full mt-2 py-1.5 bg-emerald-600 text-white rounded-lg font-bold text-[11px] hover:bg-emerald-700">Mở trang ${targetTab.toUpperCase()} ngay →</button>`;
        }
      }

      appendChatBubble(formatMarkdownSimple(replyRaw) + extraHtml);
      return;
    } catch (err) {
      document.getElementById(typingId)?.remove();
      appendChatBubble(`<span class="text-amber-700 font-semibold">⚠️ Không gọi được Gemini API (${err.message}). Đang trả lời bằng bộ não dự phòng:</span>`);
    }
  }

  runSmartOfflineAI(text, role);
}

function runSmartOfflineAI(text, role) {
  const val = text.toLowerCase();

  const codeMatch = text.toUpperCase().match(/TM-\d{3}/);
  if (codeMatch) {
    const found = bookingsDB.find(b => b.code === codeMatch[0]);
    if (found) {
      appendChatBubble(`
        <b>Thông tin đơn #${found.code}:</b><br/>
        • Tuyến: <b>${found.route}</b> (${found.distanceKm} km)<br/>
        • Hàng hóa: ${found.cargo} (${found.tierName})<br/>
        • Vị trí hiện tại: <b>${found.province}</b> (${found.progress}%)<br/>
        • Tài xế: ${found.carrier} (${found.plate})
        <button onclick="selectTracking('${found.code}'); switchTab('tracking'); toggleAiChat();" class="w-full mt-2 py-1.5 bg-emerald-600 text-white rounded-lg font-bold text-[11px]">Xem trên bản đồ GPS →</button>
      `);
      return;
    }
  }

  const isBookingIntent = /(\d+\s*(tấn|tan|t\b))|((từ|ở).+(đi|về|đến|ra|vào))|(thùng bạt|thùng kín|đông lạnh)/i.test(val) && !val.includes('cách') && !val.includes('hướng dẫn');
  if (isBookingIntent && role === 'shipper') {
    const p = parseLogisticsText(text);
    appendChatBubble(`Tôi đã phân tích nhu cầu vận chuyển của bạn và tính giá cố định chiều về:` + renderCopilotActionCard(p));
    return;
  }

  if (val.includes('escrow') || val.includes('ký quỹ')) {
    if (role === 'admin') {
      appendChatBubble(`Bạn đang có quyền <b>Admin</b> (độc quyền giám sát Ví Escrow).<button onclick="switchTab('escrow'); toggleAiChat();" class="w-full mt-2 py-1.5 bg-amber-600 text-white rounded-lg font-bold">Mở Ví Ký quỹ Escrow</button>`);
    } else {
      appendChatBubble(`<b>Ví Ký quỹ Escrow</b> được vận hành bảo mật bởi bộ phận <b>Admin</b> để bảo vệ tiền cước cho cả Chủ hàng và Nhà xe. Khi bạn đặt xe, hệ thống sẽ tự động kích hoạt bảo chứng an toàn.`);
    }
    return;
  }

  if (val.includes('thống kê') && role === 'admin') {
    const sum = bookingsDB.reduce((a, b) => a + b.rawPrice, 0);
    appendChatBubble(`<b>Báo cáo nhanh toàn sàn:</b><br/>• Tổng User: <b>${usersDB.length}</b><br/>• Tổng chuyến đặt xe: <b>${bookingsDB.length}</b><br/>• Tổng dòng tiền Escrow: <b>${sum.toLocaleString('vi-VN')} đ</b>`);
    return;
  }

  if (val.includes('esg') || val.includes('co2') || val.includes('xanh')) {
    appendChatBubble(`<b>Logistics Xanh (ESG):</b> Mỗi chuyến ghép xe chiều về giúp loại bỏ 1 lượt xe chạy không tải, tiết kiệm trung bình <b>0.37 kg CO₂/km</b>. Nhà xe có thể tải báo cáo chuẩn <b>GRI 305</b> tại mục Đội xe & ESG để tăng uy tín với doanh nghiệp B2B.`);
    return;
  }

  if (val.includes('phí') || val.includes('thu nhập') || val.includes('giá')) {
    appendChatBubble(`TruckM4te áp dụng <b>giá niêm yết cố định theo km</b> (không cần mặc cả):<br/>• Thùng bạt: <b>${pricingConfig.tiers[0].ratePerKm.toLocaleString('vi-VN')}đ/km</b> (-30%)<br/>• Thùng kín: <b>${pricingConfig.tiers[1].ratePerKm.toLocaleString('vi-VN')}đ/km</b> (-25%)<br/>• Đông lạnh: <b>${pricingConfig.tiers[2].ratePerKm.toLocaleString('vi-VN')}đ/km</b> (-20%)<br/>• Phí nền tảng: <b>${pricingConfig.platformFeePercent}%</b>/chuyến hoàn tất.`);
    return;
  }

  if (val.includes('cách') || val.includes('hướng dẫn') || val.includes('dùng')) {
    if (role === 'carrier') {
      appendChatBubble(`<b>Hướng dẫn Nhà xe (3 bước):</b><br/>1. Vào mục <b>Nhận chuyến</b> và bật công tắc <b>Online</b>.<br/>2. Xem cuốc xe chiều về đã có sẵn giá thực nhận và bấm <b>Nhận chuyến ngay</b>.<br/>3. Cập nhật tiến độ bốc hàng → chạy tuyến → hoàn tất e-POD.`);
    } else if (role === 'admin') {
      appendChatBubble(`<b>Hướng dẫn Admin:</b><br/>1. <b>Tổng quan Admin:</b> Quản lý User, đơn hàng & chỉnh bảng giá theo km.<br/>2. <b>Ví Escrow:</b> Độc quyền xem dòng tiền khóa, duyệt giải ngân hoặc hoàn tiền.<br/>3. <b>Giám sát GPS:</b> Theo dõi vị trí toàn bộ xe trên bản đồ.`);
    } else {
      appendChatBubble(`<b>Hướng dẫn Đặt xe nhanh (giống Grab/Xanh SM):</b><br/>1. Chọn <b>Điểm lấy hàng</b> & <b>Điểm giao hàng</b> (hoặc nhắn trực tiếp cho tôi để AI Copilot tự điền).<br/>2. Chọn 1 trong 3 hạng xe giá niêm yết cố định.<br/>3. Bấm <b>Đặt xe ngay</b> để hệ thống khớp tài xế trong 3 phút và theo dõi GPS.`);
    }
    return;
  }

  appendChatBubble(`Tôi đã nhận được tin nhắn của bạn! Bạn có thể:<br/>• Gõ đơn hàng tự nhiên (VD: <i>"Gửi 6 tấn nông sản từ Đà Nẵng đi Quy Nhơn"</i>) để <b>AI Copilot</b> báo giá.<br/>• Hỏi <i>"Kiểm tra đơn TM-801"</i> hoặc <i>"Hướng dẫn sử dụng"</i>.<br/><span class="text-[10px] text-slate-400">💡 Mẹo: Bấm biểu tượng <b>⚙️</b> trên góc khung chat để gắn <b>Gemini API Key miễn phí</b> giúp AI trò chuyện tự do mọi chủ đề!</span>`);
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
  if (autoBook) {
    setTimeout(() => bookTruckNow(), 250);
  }
}

let chatRecActive = false;
function toggleAiChatVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert("Trình duyệt không hỗ trợ ghi âm.");
  const rec = new SR(); rec.lang = 'vi-VN';
  const btn = document.getElementById('aiChatMicBtn');
  if (!chatRecActive) {
    rec.start(); btn.classList.add('mic-active'); chatRecActive = true;
    rec.onresult = (e) => { processAiChatMessage(e.results[0][0].transcript); };
    rec.onend = () => { btn.classList.remove('mic-active'); chatRecActive = false; };
  }
}

// ==========================================
// KHỞI CHẠY ỨNG DỤNG
// ==========================================
const savedU = localStorage.getItem('tm4_currentUser_v2');
if (savedU) currentUser = JSON.parse(savedU);
updateAuthHeaderUI();
goHomeByRole();
refreshAiChatContext();