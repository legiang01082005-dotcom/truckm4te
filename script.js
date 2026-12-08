// ==========================================
// TRẠNG THÁI HỆ THỐNG & KẾT NỐI FIREBASE CLOUD
// ==========================================
const FIREBASE_DB_URL = "https://truckm4te-default-rtdb.asia-southeast1.firebasedatabase.app";
const MAX_CARGO_WEIGHT = 3.5;
let currentUser = null;
let activeTabName = 'home';
let selectedTierId = 'bat';
let selectedTrackingId = null;
let bookingMapInstance = null;
let trackingMapInstance = null;
let driverIsOnline = true;
let lastCopilotParsed = null;
const routeGeometryCache = new Map();

// Trạng thái bộ nhớ hội thoại & nhiệm vụ của AI Copilot Agent
let aiAgentState = {
  activeTask: null, // 'booking' | 'register' | 'login' | 'carrier_route' | null
  step: null,
  draft: {},
  lastSuggestedOrderCode: null,
  history: []
};

// Trạng thái giao tiếp Chat & Gọi thoại Internet (WebRTC)
let activeCommsOrderCode = null;
let tripChatsDB = JSON.parse(localStorage.getItem('tm4_chats_v3') || '{}');
let tripCallsDB = JSON.parse(localStorage.getItem('tm4_calls_v3') || '{}');
let peerConnection = null;
let localMediaStream = null;
let isVoiceCallActive = false;
let isCallMuted = false;
let callTimerInterval = null;
let callSecondsElapsed = 0;
let processedRemoteOfferSdp = null;
let processedRemoteAnswerSdp = null;
let addedIceCandidateKeys = new Set();

function clampCargoWeight(val, fallback = 3) {
  const num = parseFloat(val);
  if (Number.isNaN(num) || num <= 0) return fallback;
  return Math.min(MAX_CARGO_WEIGHT, Math.max(0.5, +num.toFixed(1)));
}

// ==========================================
// ĐẦY ĐỦ 34 TỈNH / THÀNH PHỐ & XÃ / PHƯỜNG / ĐẶC KHU (SAU SÁP NHẬP)
// ==========================================
const HUBS = {
  hanoi: {
    name: "TP. Hà Nội", short: "Hà Nội", coords: [21.0285, 105.8542],
    wards: [
      "Phường Hoàn Kiếm", "Phường Ba Đình", "Phường Ngọc Hà", "Phường Giảng Võ", "Phường Đống Đa",
      "Phường Kim Liên", "Phường Văn Miếu - Quốc Tử Giám", "Phường Láng", "Phường Ô Chợ Dừa",
      "Phường Hai Bà Trưng", "Phường Vĩnh Tuy", "Phường Bạch Mai", "Phường Cầu Giấy", "Phường Nghĩa Đô",
      "Phường Yên Hòa", "Phường Tây Hồ", "Phường Phú Thượng", "Phường Thanh Xuân", "Phường Khương Đình",
      "Phường Phương Liệt", "Phường Hoàng Mai", "Phường Vĩnh Hưng", "Phường Định Công", "Phường Tương Mai",
      "Phường Hoàng Liệt", "Phường Yên Sở", "Phường Long Biên", "Phường Bồ Đề", "Phường Việt Hưng",
      "Phường Phúc Lợi", "Phường Hà Đông", "Phường Dương Nội", "Phường Yên Nghĩa", "Phường Phú Lương",
      "Phường Kiến Hưng", "Phường Tây Mỗ", "Phường Đại Mỗ", "Phường Từ Liêm", "Phường Xuân Phương",
      "Phường Tây Tựu", "Phường Thượng Cát", "Phường Đông Ngạc", "Phường Phú Diễn", "Phường Sơn Tây",
      "Phường Tùng Thiện", "Phường Chương Mỹ", "Xã Đông Anh", "Xã Thư Lâm", "Xã Phúc Thịnh",
      "Xã Thiên Lộc", "Xã Vĩnh Thanh", "Xã Gia Lâm", "Xã Thuận An", "Xã Bát Tràng", "Xã Phù Đổng",
      "Xã Thanh Trì", "Xã Đại Thanh", "Xã Nam Phù", "Xã Ngọc Hồi", "Xã Thường Tín", "Xã Hồng Vân",
      "Xã Thượng Phúc", "Xã Chương Dương", "Xã Phú Xuyên", "Xã Phượng Dực", "Xã Chuyên Mỹ", "Xã Đại Xuyên",
      "Xã Thanh Oai", "Xã Bình Minh", "Xã Tam Hưng", "Xã Dân Hòa", "Xã Mỹ Đức", "Xã Hồng Sơn",
      "Xã Phúc Sơn", "Xã Hương Sơn", "Xã Ứng Hòa", "Xã Vân Đình", "Xã Ứng Thiên", "Xã Hòa Xá",
      "Xã Phú Nghĩa", "Xã Xuân Mai", "Xã Trần Phú", "Xã Hòa Phú", "Xã Quảng Bị", "Xã Minh Châu",
      "Xã Quảng Oai", "Xã Vật Lại", "Xã Cổ Đô", "Xã Bất Bạt", "Xã Suối Hai", "Xã Ba Vì", "Xã Yên Bài",
      "Xã Phúc Thọ", "Xã Phúc Lộc", "Xã Hát Môn", "Xã Đan Phượng", "Xã Ô Diên", "Xã Liên Minh",
      "Xã Hoài Đức", "Xã Dương Hòa", "Xã Sơn Đồng", "Xã An Khánh", "Xã Quốc Oai", "Xã Kiều Phú",
      "Xã Phú Cát", "Xã Hưng Đạo", "Xã Thạch Thất", "Xã Hạ Bằng", "Xã Tây Phương", "Xã Hòa Lạc",
      "Xã Yên Xuân", "Xã Mê Linh", "Xã Yên Lãng", "Xã Tiến Thắng", "Xã Quang Minh", "Xã Sóc Sơn",
      "Xã Đa Phúc", "Xã Nội Bài", "Xã Trung Giã", "Xã Kim Anh"
    ]
  },
  hue: {
    name: "TP. Huế", short: "Huế", coords: [16.4637, 107.5909],
    wards: [
      "Phường Thuận Hóa", "Phường Phú Xuân", "Phường Dương Nỗ", "Phường Hương Thủy", "Phường Phú Bài",
      "Phường Thanh Thủy", "Phường Hương Trà", "Phường Kim Trà", "Phường Phong Điền", "Phường Phong Dinh",
      "Phường Phong Phú", "Xã Phú Lộc", "Xã Chân Mây - Lăng Cô", "Xã Vinh Lộc", "Xã Hưng Lộc",
      "Xã Lộc An", "Xã Phú Vinh", "Xã Phú Hồ", "Xã Quảng Điền", "Xã Đan Điền", "Xã Bình Điền",
      "Xã A Lưới 1", "Xã A Lưới 2", "Xã A Lưới 3", "Xã A Lưới 4", "Xã A Lưới 5"
    ]
  },
  quangninh: {
    name: "Quảng Ninh", short: "Quảng Ninh", coords: [20.9516, 107.0748],
    wards: [
      "Phường Hạ Long", "Phường Hồng Gai", "Phường Bãi Cháy", "Phường Tuần Châu", "Phường Việt Hưng",
      "Phường Cao Xanh", "Phường Hà Tu", "Phường Hà Lầm", "Phường Cẩm Phả", "Phường Cửa Ông",
      "Phường Quang Hanh", "Phường Mông Dương", "Phường Uông Bí", "Phường Vàng Danh", "Phường Yên Tử",
      "Phường Móng Cái 1", "Phường Móng Cái 2", "Phường Móng Cái 3", "Phường Đông Triều",
      "Phường An Sinh", "Phường Bình Khê", "Phường Hoàng Quế", "Phường Mạo Khê", "Phường Quảng Yên",
      "Phường Hà An", "Phường Phong Cốc", "Phường Liên Hòa", "Phường Minh Châu",
      "Xã Vân Đồn", "Xã Cô Tô", "Xã Hải Hà", "Xã Quảng Hà", "Xã Đường Hoa", "Xã Đầm Hà",
      "Xã Quảng Tân", "Xã Ba Chẽ", "Xã Kỳ Thượng", "Xã Bình Liêu", "Xã Hoành Mô", "Xã Lục Hồn",
      "Xã Tiên Yên", "Xã Điền Xá", "Xã Đông Ngũ", "Xã Hải Lạng", "Xã Hải Sơn", "Xã Vĩnh Thực"
    ]
  },
  caobang: {
    name: "Cao Bằng", short: "Cao Bằng", coords: [22.6657, 106.2522],
    wards: [
      "Phường Thục Phán", "Phường Nùng Trí Cao", "Phường Tân Giang",
      "Xã Trùng Khánh", "Xã Đàm Thủy", "Xã Đình Phong", "Xã Lý Quốc", "Xã Trà Lĩnh",
      "Xã Nguyên Bình", "Xã Tĩnh Túc", "Xã Ca Thành", "Xã Phan Thanh", "Xã Bảo Lâm",
      "Xã Lý Bôn", "Xã Nam Quang", "Xã Bảo Lạc", "Xã Cốc Pàng", "Xã Huy Giáp",
      "Xã Quảng Uyên", "Xã Hạ Lang", "Xã Vinh Quý", "Xã Phục Hòa", "Xã Thông Nông",
      "Xã Hà Quảng", "Xã Trường Hà", "Xã Lũng Nặm", "Xã Hòa An", "Xã Nguyễn Huệ",
      "Xã Thạch An", "Xã Đông Khê", "Xã Đức Long"
    ]
  },
  langson: {
    name: "Lạng Sơn", short: "Lạng Sơn", coords: [21.8537, 106.7615],
    wards: [
      "Phường Đông Kinh", "Phường Kỳ Lừa", "Phường Tam Thanh", "Phường Lương Văn Tri",
      "Xã Cao Lộc", "Xã Công Sơn", "Xã Ba Sơn", "Xã Đồng Đăng", "Xã Hữu Lũng",
      "Xã Tuấn Sơn", "Xã Vân Nham", "Xã Cai Kinh", "Xã Yên Bình", "Xã Hữu Liên",
      "Xã Văn Lãng", "Xã Hội Hoan", "Xã Thụy Hùng", "Xã Na Sầm", "Xã Lộc Bình",
      "Xã Mẫu Sơn", "Xã Na Dương", "Xã Thống Nhất", "Xã Khuất Xá", "Xã Đình Lập",
      "Xã Châu Sơn", "Xã Thái Bình", "Xã Chi Lăng", "Xã Nhân Lý", "Xã Bằng Mạc",
      "Xã Văn Quan", "Xã Điềm He", "Xã Khánh Khê", "Xã Bình Gia", "Xã Tân Văn",
      "Xã Hoa Thám", "Xã Bắc Sơn", "Xã Vũ Lễ", "Xã Tân Triềng", "Xã Hưng Vũ"
    ]
  },
  laichau: {
    name: "Lai Châu", short: "Lai Châu", coords: [22.3964, 103.4703],
    wards: [
      "Phường Tân Phong", "Phường Đoàn Kết",
      "Xã Tam Đường", "Xã Khun Há", "Xã Bình Lư", "Xã Sin Suối Hồ", "Xã Tả Lèng",
      "Xã Phong Thổ", "Xã Dào San", "Xã Sì Lở Lầu", "Xã Mường Tè", "Xã Mù Cả",
      "Xã Tà Tổng", "Xã Thu Lũm", "Xã Pa Tần", "Xã Than Uyên", "Xã Mường Kim",
      "Xã Khoen On", "Xã Tân Uyên", "Xã Nậm Sỏ", "Xã Pắc Ta", "Xã Mường Khoa",
      "Xã Nậm Hàng", "Xã Lê Lợi", "Xã Bum Tở", "Xã Hua Bum", "Xã Nậm Cuổi",
      "Xã Pu Sam Cáp", "Xã Bản Bo", "Xã Nậm Tăm"
    ]
  },
  dienbien: {
    name: "Điện Biên", short: "Điện Biên", coords: [21.3860, 103.0230],
    wards: [
      "Phường Điện Biên Phủ", "Phường Mường Thanh", "Phường Mường Lay",
      "Xã Mường Phăng", "Xã Thanh Nưa", "Xã Thanh Yên", "Xã Sam Mứn", "Xã Núa Ngam",
      "Xã Mường Nhà", "Xã Na Son", "Xã Xa Dung", "Xã Mường Luân", "Xã Tìa Dình",
      "Xã Phình Giàng", "Xã Tuần Giáo", "Xã Quài Tở", "Xã Mường Ảng", "Xã Búng Lao",
      "Xã Mường Lạn", "Xã Chiềng Sinh", "Xã Nậm Nèn", "Xã Sín Thầu", "Xã Mường Chà",
      "Xã Na Sang", "Xã Nậm Vì", "Xã Si Pa Phìn", "Xã Chà Tở", "Xã Nậm Pồ",
      "Xã Pa Thơm", "Xã Quảng Lâm", "Xã Tủa Chùa", "Xã Sín Chải", "Xã Tủa Thàng",
      "Xã Sáng Nhè", "Xã Mường Tùng", "Xã Pu Nhi", "Xã Huổi Mí", "Xã Mường Nhé"
    ]
  },
  sonla: {
    name: "Sơn La", short: "Sơn La", coords: [21.3256, 103.9188],
    wards: [
      "Phường Tô Hiệu", "Phường Chiềng An", "Phường Chiềng Cơi", "Phường Chiềng Sinh",
      "Phường Mộc Châu", "Phường Mộc Sơn", "Phường Thảo Nguyên", "Phường Vân Sơn",
      "Xã Mai Sơn", "Xã Chiềng Mung", "Xã Cò Nòi", "Xã Phiêng Pằn", "Xã Thuận Châu",
      "Xã Bình Thuận", "Xã Chiềng La", "Xã Muổi Nọi", "Xã Phù Yên", "Xã Bắc Yên",
      "Xã Tà Xùa", "Xã Xím Vàng", "Xã Yên Châu", "Xã Chiềng Hặc", "Xã Lóng Phiêng",
      "Xã Sông Mã", "Xã Chiềng Khoong", "Xã Huổi Một", "Xã Mường Lầm", "Xã Sốp Cộp",
      "Xã Mường Lạn", "Xã Quỳnh Nhai", "Xã Mường Giôn", "Xã Mường Bang", "Xã Long Sap",
      "Xã Tân Yên", "Xã Chiềng Sơn", "Xã Ngọc Chiến", "Xã Gia Phù"
    ]
  },
  thanhhoa: {
    name: "Thanh Hóa", short: "Thanh Hóa", coords: [19.8067, 105.7852],
    wards: [
      "Phường Hạc Thành", "Phường Hàm Rồng", "Phường Đông Sơn", "Phường Quảng Phú",
      "Phường Nguyệt Viên", "Phường Sầm Sơn", "Phường Nam Sầm Sơn", "Phường Bỉm Sơn",
      "Phường Quang Trung", "Phường Nghi Sơn", "Phường Hải Lĩnh", "Phường Tĩnh Gia",
      "Phường Ngọc Sơn", "Phường Tân Dân", "Phường Đào Duy Từ", "Phường Trúc Lâm",
      "Xã Hoằng Hóa", "Xã Hoằng Châu", "Xã Hoằng Lộc", "Xã Thọ Xuân", "Xã Sao Vàng",
      "Xã Lam Sơn", "Xã Thọ Lập", "Xã Thiệu Hóa", "Xã Thiệu Quang", "Xã Thiệu Tiến",
      "Xã Yên Định", "Xã Quý Lộc", "Xã Định Hòa", "Xã Vĩnh Lộc", "Xã Tây Đô",
      "Xã Cẩm Thủy", "Xã Cẩm Tú", "Xã Thạch Thành", "Xã Ngọc Trạo", "Xã Hà Trung",
      "Xã Hoạt Giang", "Xã Nga Sơn", "Xã Nga Thắng", "Xã Hậu Lộc", "Xã Triệu Sơn",
      "Xã Thọ Ngọc", "Xã Nông Cống", "Xã Thắng Lợi", "Xã Như Xuân", "Xã Như Thanh",
      "Xã Bá Thước", "Xã Điền Lư", "Xã Quan Hóa", "Xã Hồi Xuân", "Xã Quan Sơn",
      "Xã Mường Lát", "Xã Nhi Sơn", "Xã Lang Chánh", "Xã Linh Sơn"
    ]
  },
  nghean: {
    name: "Nghệ An", short: "Nghệ An", coords: [18.6796, 105.6813],
    wards: [
      "Phường Trường Vinh", "Phường Thành Vinh", "Phường Vinh Hưng", "Phường Vinh Lộc",
      "Phường Vinh Phú", "Phường Cửa Lò", "Phường Hoàng Mai", "Phường Quỳnh Mai",
      "Phường Tân Mai", "Phường Thái Hòa", "Phường Tây Hiếu",
      "Xã Diễn Châu", "Xã An Châu", "Xã Minh Châu", "Xã Nghi Lộc", "Xã Phúc Lộc",
      "Xã Trung Lộc", "Xã Yên Thành", "Xã Vân Tụ", "Xã Quan Thành", "Xã Đô Lương",
      "Xã Lương Sơn", "Xã Bạch Ngọc", "Xã Nam Đàn", "Xã Kim Liên", "Xã Vạn An",
      "Xã Hưng Nguyên", "Xã Lam Thành", "Xã Thanh Chương", "Xã Cát Ngạn", "Xã Bích Hào",
      "Xã Anh Sơn", "Xã Nhân Hòa", "Xã Con Cuông", "Xã Môn Sơn", "Xã Tương Dương",
      "Xã Hữu Khuông", "Xã Kỳ Sơn", "Xã Mường Xén", "Xã Quế Phong", "Xã Thông Thụ",
      "Xã Quỳ Châu", "Xã Châu Bình", "Xã Quỳ Hợp", "Xã Tam Hợp", "Xã Nghĩa Đàn",
      "Xã Nghĩa Khánh", "Xã Quỳnh Lưu", "Xã Quỳnh Anh", "Xã Quỳnh Văn"
    ]
  },
  hatinh: {
    name: "Hà Tĩnh", short: "Hà Tĩnh", coords: [18.3559, 105.8877],
    wards: [
      "Phường Thành Sen", "Phường Trần Phú", "Phường Hà Huy Tập", "Phường Sông Trí",
      "Phường Hải Ninh", "Phường Kỳ Anh", "Phường Vũng Áng", "Phường Nam Hồng Lĩnh",
      "Phường Bắc Hồng Lĩnh",
      "Xã Sơn Kim 1", "Xã Sơn Kim 2", "Xã Can Lộc", "Xã Trường Lưu", "Xã Đồng Lộc",
      "Xã Nghi Xuân", "Xã Tiên Điền", "Xã Cổ Đạm", "Xã Hương Sơn", "Xã Kim Hoa",
      "Xã Đức Thọ", "Xã Đức Minh", "Xã Đức Quang", "Xã Hương Khê", "Xã Phúc Trạch",
      "Xã Hương Bình", "Xã Thạch Hà", "Xã Thạch Xuân", "Xã Lộc Hà", "Xã Mai Phụ",
      "Xã Cẩm Xuyên", "Xã Thiên Cầm", "Xã Kỳ Hoa", "Xã Kỳ Văn", "Xã Kỳ Thượng"
    ]
  },
  tuyenquang: {
    name: "Tuyên Quang", short: "Tuyên Quang", coords: [21.8233, 105.2142],
    wards: [
      "Phường Minh Xuân", "Phường An Tường", "Phường Mỹ Lâm", "Phường Nông Tiến",
      "Phường Hà Giang 1", "Phường Hà Giang 2",
      "Xã Hàm Yên", "Xã Yên Phú", "Xã Thái Sơn", "Xã Sơn Dương", "Xã Tân Trào",
      "Xã Hồng Thái", "Xã Chiêm Hóa", "Xã Yên Hoa", "Xã Lâm Bình", "Xã Thượng Lâm",
      "Xã Na Hang", "Xã Đà Vị", "Xã Yên Sơn", "Xã Nhữ Khê", "Xã Đồng Văn",
      "Xã Lũng Cú", "Xã Sà Phìn", "Xã Mèo Vạc", "Xã Sơn Vĩ", "Xã Khâu Vai",
      "Xã Yên Minh", "Xã Thắng Mo", "Xã Quản Bạ", "Xã Lùng Tám", "Xã Vị Xuyên",
      "Xã Thanh Thủy", "Xã Bắc Quang", "Xã Việt Quang", "Xã Quang Bình",
      "Xã Yên Thành", "Xã Hoàng Su Phì", "Xã Bản Máy", "Xã Xín Mần", "Xã Pà Vầy Sủ"
    ]
  },
  laocai: {
    name: "Lào Cai", short: "Lào Cai", coords: [22.4856, 103.9707],
    wards: [
      "Phường Lào Cai", "Phường Cam Đường", "Phường Sa Pa", "Phường Yên Bái",
      "Phường Nam Cường", "Phường Âu Lâu", "Phường Văn Phú", "Phường Trung Tâm",
      "Phường Cầu Thia",
      "Xã Nghĩa Lộ", "Xã Văn Yên", "Xã Mậu A", "Xã Đông Cuông", "Xã Mù Cang Chải",
      "Xã Púng Luông", "Xã Trạm Tấu", "Xã Phình Hồ", "Xã Lục Yên", "Xã Tân Lĩnh",
      "Xã Văn Chấn", "Xã Liên Sơn", "Xã Trấn Yên", "Xã Quy Mông", "Xã Yên Bình",
      "Xã Thác Bà", "Xã Bát Xát", "Xã Trịnh Tường", "Xã Y Tý", "Xã Bảo Thắng",
      "Xã Tằng Loỏng", "Xã Bảo Yên", "Xã Nghĩa Đô", "Xã Phố Ràng", "Xã Si Ma Cai",
      "Xã Sín Chéng", "Xã Mường Khương", "Xã Pha Long", "Xã Tả Van", "Xã Bản Hồ"
    ]
  },
  thainguyen: {
    name: "Thái Nguyên", short: "Thái Nguyên", coords: [21.5928, 105.8442],
    wards: [
      "Phường Phan Đình Phùng", "Phường Tích Lương", "Phường Quan Triều", "Phường Quyết Thắng",
      "Phường Sông Công", "Phường Bá Xuyên", "Phường Bách Quang", "Phường Phổ Yên",
      "Phường Vạn Xuân", "Phường Trung Thành", "Phường Phúc Thuận", "Phường Bắc Kạn",
      "Phường Đức Xuân", "Phường Xuất Hóa",
      "Xã Sảng Mộc", "Xã Thượng Quan", "Xã Đại Từ", "Xã Hùng Sơn", "Xã Quân Chu",
      "Xã Phú Lương", "Xã Yên Trạch", "Xã Đồng Hỷ", "Xã Trại Cau", "Xã Võ Nhai",
      "Xã Định Hóa", "Xã Chợ Mới", "Xã Phú Bình", "Xã Điềm Thụy", "Xã Chợ Đồn",
      "Xã Bằng Lãng", "Xã Ba Bể", "Xã Ngân Sơn", "Xã Na Rì", "Xã Pác Nặm"
    ]
  },
  phutho: {
    name: "Phú Thọ", short: "Phú Thọ", coords: [21.3227, 105.4019],
    wards: [
      "Phường Việt Trì", "Phường Nông Trang", "Phường Thanh Miếu", "Phường Vân Phú",
      "Phường Phú Thọ", "Phường Phong Châu", "Phường Âu Cơ", "Phường Vĩnh Yên",
      "Phường Vĩnh Phúc", "Phường Phúc Yên", "Phường Xuân Hòa", "Phường Hòa Bình",
      "Phường Kỳ Sơn", "Phường Tân Hòa", "Phường Thống Nhất", "Phường Hòa Sơn",
      "Xã Thanh Thủy", "Xã Thanh Sơn", "Xã Tân Sơn", "Xã Yên Lập", "Xã Cẩm Khê",
      "Xã Hạ Hòa", "Xã Đoan Hùng", "Xã Tam Nông", "Xã Lâm Thao", "Xã Phù Ninh",
      "Xã Bình Xuyên", "Xã Yên Lạc", "Xã Vĩnh Tường", "Xã Lập Thạch", "Xã Sông Lô",
      "Xã Tam Đảo", "Xã Lương Sơn", "Xã Cao Phong", "Xã Đà Bắc", "Xã Kim Bôi",
      "Xã Lạc Sơn", "Xã Lạc Thủy", "Xã Mai Châu", "Xã Tân Lạc", "Xã Yên Thủy"
    ]
  },
  bacninh: {
    name: "Bắc Ninh", short: "Bắc Ninh", coords: [21.1861, 106.0763],
    wards: [
      "Phường Kinh Bắc", "Phường Vũ Ninh", "Phường Võ Cường", "Phường Hạp Lĩnh",
      "Phường Từ Sơn", "Phường Tam Sơn", "Phường Đồng Nguyên", "Phường Phù Khê",
      "Phường Bắc Giang", "Phường Đa Mai", "Phường Tân An", "Phường Tiền Phong",
      "Phường Tân Tiến", "Phường Yên Dũng", "Phường Nếnh", "Phường Việt Yên",
      "Phường Tự Lạn", "Phường Chũ", "Phường Phượng Sơn", "Phường Quế Võ",
      "Phường Phương Liễu", "Phường Thuận Thành", "Phường Trí Quả", "Phường Song Liễu",
      "Xã Tuấn Đạo", "Xã Yên Phong", "Xã Văn Môn", "Xã Tam Đa", "Xã Tiên Du",
      "Xã Liên Bão", "Xã Gia Bình", "Xã Lương Tài", "Xã Lạng Giang", "Xã Kép",
      "Xã Tân Yên", "Xã Nhã Nam", "Xã Hiệp Hòa", "Xã Hợp Thịnh", "Xã Lục Nam",
      "Xã Lục Ngạn", "Xã Sơn Động", "Xã Tây Yên Tử"
    ]
  },
  hungyen: {
    name: "Hưng Yên", short: "Hưng Yên", coords: [20.6464, 106.0511],
    wards: [
      "Phường Phố Hiến", "Phường Hồng Châu", "Phường Sơn Nam", "Phường Mỹ Hào",
      "Phường Đường Hào", "Phường Thượng Hồng", "Phường Thái Bình", "Phường Trần Lãm",
      "Phường Trần Hưng Đạo", "Phường Trà Lý", "Phường Vũ Phúc",
      "Xã Văn Giang", "Xã Phụng Công", "Xã Mễ Sở", "Xã Khoái Châu", "Xã Triệu Việt Vương",
      "Xã Châu Ninh", "Xã Chí Minh", "Xã Ân Thi", "Xã Xuân Trúc", "Xã Phạm Ngũ Lão",
      "Xã Kim Động", "Xã Tiên Hoa", "Xã Tiên Lữ", "Xã Quang Hưng", "Xã Phù Cừ",
      "Xã Tiên Tiến", "Xã Tiền Hải", "Xã Nam Tiền Hải", "Xã Hưng Phú", "Xã Đông Tiền Hải",
      "Xã Quỳnh Phụ", "Xã Phụ Dực", "Xã Đồng Bằng", "Xã A Sào", "Xã Minh Thọ",
      "Xã Hưng Hà", "Xã Tiên La", "Xã Lê Quý Đôn", "Xã Hồng Minh", "Xã Thần Khê",
      "Xã Đông Hưng", "Xã Bắc Đông Hưng", "Xã Nam Đông Hưng", "Xã Đông Tiên Hưng",
      "Xã Thái Thụy", "Xã Đông Thụy Anh", "Xã Nam Thụy Anh", "Xã Bắc Thụy Anh",
      "Xã Kiến Xương", "Xã Bình Định", "Xã Lê Lợi", "Xã Quang Lịch", "Xã Vũ Thư",
      "Xã Thư Trì", "Xã Tân Thuận", "Xã Vũ Tiên"
    ]
  },
  haiphong: {
    name: "TP. Hải Phòng", short: "Hải Phòng", coords: [20.8449, 106.6881],
    wards: [
      "Phường Hồng Bàng", "Phường Hồng An", "Phường Ngô Quyền", "Phường Gia Viên",
      "Phường Lê Chân", "Phường An Biên", "Phường Hải An", "Phường Đông Hải",
      "Phường Kiến An", "Phường Phù Liễn", "Phường Đồ Sơn", "Phường Nam Đồ Sơn",
      "Phường Dương Kinh", "Phường Hưng Đạo", "Phường Thủy Nguyên", "Phường Thiên Hương",
      "Phường Hoa Động", "Phường Hòa Bình", "Phường Nam Triệu", "Phường Bạch Đằng",
      "Phường Lưu Kiếm", "Phường Lê Ích Mộc", "Phường An Dương", "Phường An Hải",
      "Phường An Phong", "Phường Hải Dương", "Phường Lê Thanh Nghị", "Phường Thành Đông",
      "Phường Việt Hòa", "Phường Nam Đồng", "Phường Tân Hưng", "Phường Thạch Khôi",
      "Phường Ái Quốc", "Phường Tứ Minh", "Phường Chí Linh", "Phường Chu Văn An",
      "Phường Nguyễn Trãi", "Phường Trần Hưng Đạo", "Phường Trần Nhân Tông",
      "Phường Kinh Môn", "Phường Nhị Chiểu", "Phường Phạm Sư Mạnh", "Phường An Phụ",
      "Phường Bắc An Phụ",
      "Đặc khu Cát Hải", "Đặc khu Bạch Long Vĩ",
      "Xã Kiến Thụy", "Xã Kiến Minh", "Xã Kiến Hải", "Xã Nghi Dương", "Xã Ngũ Phúc",
      "Xã An Lão", "Xã An Trường", "Xã An Quang", "Xã An Hưng", "Xã An Khánh",
      "Xã Tiên Lãng", "Xã Tân Minh", "Xã Tiên Minh", "Xã Quyết Thắng", "Xã Hùng Thắng",
      "Xã Vĩnh Bảo", "Xã Nguyễn Bỉnh Khiêm", "Xã Vĩnh Am", "Xã Vĩnh Hải", "Xã Vĩnh Hòa",
      "Xã Vĩnh Thịnh", "Xã Nam Sách", "Xã Thái Tân", "Xã Hợp Tiến", "Xã Trần Phú",
      "Xã An Phú", "Xã Thanh Hà", "Xã Hà Tây", "Xã Hà Bắc", "Xã Hà Nam", "Xã Hà Đông",
      "Xã Kim Thành", "Xã Phú Thái", "Xã Lai Khê", "Xã An Thành", "Xã Cẩm Giàng",
      "Xã Cẩm Giang", "Xã Tuệ Tĩnh", "Xã Mao Điền", "Xã Gia Lộc", "Xã Gia Phúc",
      "Xã Trường Tân", "Xã Kẻ Sặt", "Xã Bình Giang", "Xã Đường An",
      "Xã Thượng Hồng", "Xã Ninh Giang", "Xã Vĩnh Lại", "Xã Tân An", "Xã Hồng Châu",
      "Xã Khúc Thừa Dụ", "Xã Tứ Kỳ", "Xã Đại Sơn", "Xã Chí Minh", "Xã Lạc Phượng",
      "Xã Nguyên Giáp", "Xã Thanh Miện", "Xã Bắc Thanh Miện", "Xã Nam Thanh Miện",
      "Xã Hải Hưng", "Xã Hợp Tiến"
    ]
  },
  ninhbinh: {
    name: "Ninh Bình", short: "Ninh Bình", coords: [20.2506, 105.9745],
    wards: [
      "Phường Hoa Lư", "Phường Tây Hoa Lư", "Phường Nam Hoa Lư", "Phường Đông Hoa Lư",
      "Phường Tam Điệp", "Phường Yên Sơn", "Phường Trung Sơn", "Phường Yên Thắng",
      "Phường Phủ Lý", "Phường Hà Nam", "Phường Châu Sơn", "Phường Liêm Tuyền",
      "Phường Kim Bảng", "Phường Lý Thường Kiệt", "Phường Lê Hồ", "Phường Nguyễn Úy",
      "Phường Duy Tiên", "Phường Đồng Văn", "Phường Duy Hà", "Phường Tiên Sơn",
      "Phường Nam Định", "Phường Thành Nam", "Phường Thiên Trường", "Phường Đông A",
      "Phường Vị Khê", "Phường Hồng Quang", "Phường Mỹ Lộc", "Phường Trường Thi",
      "Xã Gia Viễn", "Xã Gia Hưng", "Xã Gia Phong", "Xã Gia Vân", "Xã Gia Trấn",
      "Xã Đại Hoàng", "Xã Nho Quan", "Xã Gia Lâm", "Xã Gia Tường", "Xã Phú Sơn",
      "Xã Cúc Phương", "Xã Phú Long", "Xã Thanh Sơn", "Xã Yên Mô", "Xã Yên Mạc",
      "Xã Đồng Thái", "Xã Khánh Nhạc", "Xã Khánh Hội", "Xã Khánh Thiện", "Xã Khánh Trung",
      "Xã Kim Sơn", "Xã Phát Diệm", "Xã Chất Bình", "Xã Kim Đông", "Xã Quang Thiện",
      "Xã Bình Minh", "Xã Liêm Hà", "Xã Tân Thanh", "Xã Thanh Bình", "Xã Bình Lục",
      "Xã Bình Mỹ", "Xã Bình Giang", "Xã Bình An", "Xã Lý Nhân", "Xã Bắc Lý",
      "Xã Nam Lý", "Xã Nhân Hà", "Xã Vĩnh Trụ", "Xã Trần Thương", "Xã Mỹ Thuận",
      "Xã Hiển Khánh", "Xã Liên Minh", "Xã Vụ Bản", "Xã Minh Thái", "Xã Cổ Lễ",
      "Xã Ninh Giang", "Xã Cát Thành", "Xã Trực Ninh", "Xã Ninh Cường", "Xã Quang Hưng",
      "Xã Minh Đức", "Xã Xuân Trường", "Xã Xuân Hưng", "Xã Xuân Giang", "Xã Xuân Hồng",
      "Xã Hải Hậu", "Xã Thịnh Long", "Xã Hải Thịnh", "Xã Hải Anh", "Xã Hải Tiến",
      "Xã Hải Quang", "Xã Hải Xuân", "Xã Giao Thủy", "Xã Giao Minh", "Xã Giao Hòa",
      "Xã Giao Phúc", "Xã Giao Hưng", "Xã Giao Ninh", "Xã Đồng Thịnh", "Xã Nghĩa Hưng",
      "Xã Rạng Đông", "Xã Rang Đông", "Xã Nghĩa Lâm", "Xã Nghĩa Sơn", "Xã Hồng Phong",
      "Xã Quỹ Nhất"
    ]
  },
  quangtri: {
    name: "Quảng Trị", short: "Quảng Trị", coords: [16.7504, 107.1854],
    wards: [
      "Phường Đồng Hới", "Phường Đồng Thuận", "Phường Bắc Gianh", "Phường Đông Hà",
      "Phường Nam Đông Hà", "Phường Quảng Trị",
      "Đặc khu Cồn Cỏ",
      "Xã Vĩnh Linh", "Xã Cửa Việt", "Xã Bến Quan", "Xã Cửa Tùng", "Xã Lệ Thủy",
      "Xã Lệ Ninh", "Xã Sen Ngư", "Xã Tân Mỹ", "Xã Trường Phú", "Xã Ba Đồn",
      "Xã Quảng Trạch", "Xã Hòa Trạch", "Xã Phú Trạch", "Xã Trung Thuần", "Xã Tân Gianh",
      "Xã Minh Hóa", "Xã Dân Hóa", "Xã Kim Điền", "Xã Kim Phú", "Xã Tuyên Hóa",
      "Xã Đồng Lê", "Xã Tuyên Lâm", "Xã Tuyên Sơn", "Xã Bố Trạch", "Xã Phong Nha",
      "Xã Bắc Trạch", "Xã Đông Trạch", "Xã Hoàn Lão", "Xã Nam Trạch", "Xã Thượng Trạch",
      "Xã Gio Linh", "Xã Cam Lộ", "Xã Hiếu Giang", "Xã Triệu Phong", "Xã Triệu Bình",
      "Xã Ái Tử", "Xã Hải Lăng", "Xã Diên Sanh", "Xã Mỹ Thủy", "Xã Nam Hải Lăng",
      "Xã Hướng Phùng", "Xã Khe Sanh", "Xã Lao Bảo", "Xã Tân Lập", "Xã Hướng Hiệp",
      "Xã Đakrông", "Xã Ba Lòng", "Xã Tà Rụt"
    ]
  },
  danang: {
    name: "TP. Đà Nẵng", short: "Đà Nẵng", coords: [16.0544, 108.2022],
    wards: [
      "Phường Hải Châu", "Phường Hòa Cường", "Phường Thanh Khê", "Phường An Khê",
      "Phường Sơn Trà", "Phường An Hải", "Phường Ngũ Hành Sơn", "Phường Liên Chiểu",
      "Phường Hòa Khánh", "Phường Hải Vân", "Phường Cẩm Lệ", "Phường Hòa Xuân",
      "Phường Tam Kỳ", "Phường Quảng Phú", "Phường Hương Trà", "Phường Bàn Thạch",
      "Phường Điện Bàn", "Phường Điện Bàn Đông", "Phường Điện Bàn Bắc", "Phường An Thắng",
      "Phường Hội An", "Phường Hội An Đông", "Phường Hội An Tây",
      "Đặc khu Hoàng Sa",
      "Xã Hòa Vang", "Xã Hòa Tiến", "Xã Bà Nà", "Xã Núi Thành", "Xã Tam Mỹ",
      "Xã Tam Anh", "Xã Đức Phú", "Xã Tam Xuân", "Xã Tam Hải", "Xã Tân Hiệp",
      "Xã Đại Lộc", "Xã Hà Nha", "Xã Thượng Đức", "Xã Vu Gia", "Xã Phú Thuận",
      "Xã Thu Bồn", "Xã Duy Xuyên", "Xã Duy Nghĩa", "Xã Nam Phước", "Xã Gò Nổi",
      "Xã Điện Bàn Tây", "Xã Thăng Bình", "Xã Thăng An", "Xã Thăng Trường", "Xã Thăng Điền",
      "Xã Thăng Phú", "Xã Đồng Dương", "Xã Quế Sơn", "Xã Quế Sơn Trung", "Xã Xuân Phú",
      "Xã Nông Sơn", "Xã Quế Phước", "Xã Tây Hồ", "Xã Chiên Đàn", "Xã Phú Ninh",
      "Xã Tiên Phước", "Xã Lãnh Ngọc", "Xã Thạnh Bình", "Xã Sơn Cẩm Hà", "Xã Hiệp Đức",
      "Xã Việt An", "Xã Phước Trà", "Xã Khâm Đức", "Xã Phước Năng", "Xã Phước Chánh",
      "Xã Phước Thành", "Xã Phước Hiệp", "Xã Trà My", "Xã Nam Trà My", "Xã Trà Liên",
      "Xã Trà Giáp", "Xã Trà Tân", "Xã Trà Đốc", "Xã Trà Lập", "Xã Trà Vân",
      "Xã Trà Linh", "Xã Trà Leng", "Xã Thạnh Mỹ", "Xã Bến Giằng", "Xã Nam Giang",
      "Xã Đắc Pring", "Xã La Dêê", "Xã La Êê"
    ]
  },
  quangngai: {
    name: "Quảng Ngãi", short: "Quảng Ngãi", coords: [15.1214, 108.8044],
    wards: [
      "Phường Cẩm Thành", "Phường Nghĩa Lộ", "Phường Trương Quang Trọng", "Phường Đức Phổ",
      "Phường Trà Câu", "Phường Sa Huỳnh", "Phường Kon Tum", "Phường Đắk Cấm",
      "Phường Đắk Blà",
      "Đặc khu Lý Sơn",
      "Xã Bình Sơn", "Xã Vạn Tường", "Xã Đông Sơn", "Xã Tịnh Phong", "Xã Thọ Phong",
      "Xã Sơn Tịnh", "Xã Tư Nghĩa", "Xã Nghĩa Giang", "Xã La Hà", "Xã Mộ Đức",
      "Xã Lân Phong", "Xã Long Phụng", "Xã Ba Tơ", "Xã Ba Tô", "Xã Ba Vinh",
      "Xã Ba Động", "Xã Ba Vì", "Xã Minh Long", "Xã Sơn Hà", "Xã Sơn Hạ",
      "Xã Sơn Linh", "Xã Sơn Thủy", "Xã Sơn Tây", "Xã Sơn Tây Thượng", "Xã Sơn Tây Hạ",
      "Xã Trà Bồng", "Xã Đông Trà Bồng", "Xã Tây Trà", "Xã Tây Trà Bồng", "Xã Thanh Bồng",
      "Xã Đăk Long", "Xã Ba Xa", "Xã Rờ Kơi", "Xã Mô Rai", "Xã Ia Đal",
      "Xã Đắk Hà", "Xã Đắk Mar", "Xã Đắk Pxi", "Xã Ngọk Bay", "Xã Ngọc Hồi",
      "Xã Bờ Y", "Xã Sa Loong", "Xã Đắk Tô", "Xã Tu Mơ Rông", "Xã Đắk Sao",
      "Xã Măng Ri", "Xã Kon Plông", "Xã Măng Đen", "Xã Đắk Rve", "Xã Sa Thầy",
      "Xã Ia Tơi", "Xã Ya Ly", "Xã Đắk Rơ Wa", "Xã Ngọk Réo", "Xã Đắk Kôi"
    ]
  },
  gialai: {
    name: "Gia Lai", short: "Gia Lai", coords: [13.9833, 108.0000],
    wards: [
      "Phường Pleiku", "Phường Hội Phú", "Phường Diên Hồng", "Phường Thống Nhất",
      "Phường An Phú", "Phường Quy Nhơn", "Phường Quy Nhơn Đông", "Phường Quy Nhơn Tây",
      "Phường Quy Nhơn Nam", "Phường Quy Nhơn Bắc", "Phường An Nhơn", "Phường An Nhơn Đông",
      "Phường An Nhơn Nam", "Phường An Nhơn Bắc", "Phường Bình Định", "Phường Hoài Nhơn",
      "Phường Hoài Nhơn Đông", "Phường Hoài Nhơn Tây", "Phường Hoài Nhơn Nam", "Phường Hoài Nhơn Bắc",
      "Phường Tam Quan", "Phường Bồng Sơn", "Phường An Khê", "Phường An Bình", "Phường Ayun Pa",
      "Xã Ia O", "Xã Nhơn Châu", "Xã Ia Púch", "Xã Ia Mơ", "Xã Ia Pnôn",
      "Xã Ia Nan", "Xã Ia Dom", "Xã Ia Chia", "Xã Krong", "Xã Tuy Phước",
      "Xã Tuy Phước Đông", "Xã Tuy Phước Tây", "Xã Tuy Phước Bắc", "Xã Phù Cát",
      "Xã Cát Tiến", "Xã Đề Gi", "Xã Xuân An", "Xã Phù Mỹ", "Xã Phù Mỹ Đông",
      "Xã Phù Mỹ Tây", "Xã Phù Mỹ Bắc", "Xã Bình Dương", "Xã Bình An",
      "Xã Tây Sơn", "Xã Bình Phú", "Xã Vĩnh Thạnh", "Xã Vĩnh Sơn", "Xã Vân Canh",
      "Xã Canh Liên", "Xã An Lão", "Xã An Toàn", "Xã Hoài Ân", "Xã Ân Hảo",
      "Xã Vạn Đức", "Xã Chư Păh", "Xã Ia Ly", "Xã Ia Grai", "Xã Ia Hrung",
      "Xã Chư Prông", "Xã Ia Pia", "Xã Đức Cơ", "Xã Ia Kriêng", "Xã Chư Sê",
      "Xã Ia Ko", "Xã Chư Pưh", "Xã Ia Le", "Xã Krông Pa", "Xã Phú Thiện",
      "Xã Ia Pa", "Xã Kông Chro", "Xã Ya Ma", "Xã Đak Đoa", "Xã Kon Gang",
      "Xã Đak Pơ", "Xã Ya Hội", "Xã Kbang", "Xã Kông Bơ La", "Xã Đak Rong",
      "Xã Mang Yang", "Xã Kon Chiêng", "Xã Lơ Pang"
    ]
  },
  khanhhoa: {
    name: "Khánh Hòa", short: "Khánh Hòa", coords: [12.2388, 109.1967],
    wards: [
      "Phường Nha Trang", "Phường Tây Nha Trang", "Phường Bắc Nha Trang", "Phường Nam Nha Trang",
      "Phường Cam Ranh", "Phường Cam Linh", "Phường Ba Ngòi", "Phường Bắc Cam Ranh",
      "Phường Ninh Hòa", "Phường Hòa Thắng", "Phường Đông Ninh Hòa", "Phường Ninh Ích",
      "Phường Phan Rang", "Phường Bảo An", "Phường Đô Vinh", "Phường Đông Hải",
      "Phường Ninh Chử",
      "Đặc khu Trường Sa",
      "Xã Diên Khánh", "Xã Diên Lâm", "Xã Diên Điền", "Xã Diên Lạc", "Xã Suối Hiệp",
      "Xã Cam Lâm", "Xã Cam Hiệp", "Xã Suối Dầu", "Xã Vạn Ninh", "Xã Vạn Thắng",
      "Xã Đại Lãnh", "Xã Tu Bông", "Xã Khánh Vĩnh", "Xã Khánh Sơn", "Xã Đông Khánh Sơn",
      "Xã Tây Khánh Sơn", "Xã Ninh Hải", "Xã Vĩnh Hải", "Xã Xuân Hải", "Xã Thuận Bắc",
      "Xã Công Hải", "Xã Thuận Nam", "Xã Cà Ná", "Xã Phước Hà", "Xã Ninh Phước",
      "Xã Phước Hậu", "Xã Phước Hữu", "Xã Ninh Sơn", "Xã Lâm Sơn", "Xã Anh Dũng",
      "Xã Bác Ái", "Xã Bác Ái Đông", "Xã Bác Ái Tây"
    ]
  },
  lamdong: {
    name: "Lâm Đồng", short: "Lâm Đồng", coords: [11.9404, 108.4583],
    wards: [
      "Phường Xuân Hương - Đà Lạt", "Phường Cam Ly - Đà Lạt", "Phường Lâm Viên - Đà Lạt",
      "Phường Xuân Trường - Đà Lạt", "Phường Langbiang - Đà Lạt", "Phường Bảo Lộc",
      "Phường 1 Bảo Lộc", "Phường 2 Bảo Lộc", "Phường 3 Bảo Lộc", "Phường B'Lao",
      "Phường Bắc Gia Nghĩa", "Phường Nam Gia Nghĩa", "Phường Đông Gia Nghĩa",
      "Phường Phan Thiết", "Phường Bình Thuận", "Phường Hàm Thắng", "Phường Phú Thủy",
      "Phường Mũi Né", "Phường La Gi", "Phường Phước Hội",
      "Đặc khu Phú Quý",
      "Xã Quảng Hòa", "Xã Quảng Sơn", "Xã Quảng Trực", "Xã Ninh Gia",
      "Xã Đức Trọng", "Xã Hiệp Thạnh", "Xã Liên Đương", "Xã Tà Năng", "Xã Di Linh",
      "Xã Hòa Ninh", "Xã Hòa Bắc", "Xã Đinh Trang Thượng", "Xã Lạc Dương", "Xã Đạ Tẻh",
      "Xã Đạ Tẻh 2", "Xã Đạ Tẻh 3", "Xã Cát Tiên", "Xã Cát Tiên 2", "Xã Cát Tiên 3",
      "Xã Đạ Huoai", "Xã Đạ Huoai 2", "Xã Đạ Huoai 3", "Xã Bảo Lâm", "Xã Bảo Lâm 1",
      "Xã Bảo Lâm 2", "Xã Bảo Lâm 3", "Xã Bảo Lâm 4", "Xã Bảo Lâm 5", "Xã Đam Rông",
      "Xã Đam Rông 1", "Xã Đam Rông 2", "Xã Đam Rông 3", "Xã Đam Rông 4", "Xã Đơn Dương",
      "Xã Thạnh Mỹ", "Xã D'Ran", "Xã Ka Đô", "Xã Quảng Lập", "Xã Tuy Đức",
      "Xã Đắk Mil", "Xã Đức Lập", "Xã Thuận An", "Xã Đắk Song", "Xã Trường Xuân",
      "Xã Nam Đà", "Xã Krông Nô", "Xã Đắk Sắk", "Xã Nam Nung", "Xã Cư Jút",
      "Xã Đắk R'Lấp", "Xã Kiến Đức", "Xã Nhân Cơ", "Xã Quảng Tín", "Xã Hàm Thuận",
      "Xã Hàm Thuận Bắc", "Xã Hàm Thuận Nam", "Xã Hàm Liêm", "Xã Hàm Kiệm",
      "Xã Ma Lâm", "Xã Hàm Thạnh", "Xã Hàm Tân", "Xã Tân Hải", "Xã Tân Minh",
      "Xã Tánh Linh", "Xã Bắc Ruộng", "Xã Nghị Đức", "Xã Suối Kiết", "Xã Đức Linh",
      "Xã Hoài Đức", "Xã Nam Thành", "Xã Trà Tân", "Xã Tuy Phong", "Xã Liên Hương",
      "Xã Phan Rí Cửa", "Xã Vĩnh Hảo", "Xã Phú Lạc", "Xã Bắc Bình", "Xã Chợ Lầu",
      "Xã Hải Ninh", "Xã Lương Sơn", "Xã Phan Sơn", "Xã Hồng Thái", "Xã Hòa Thắng"
    ]
  },
  daklak: {
    name: "Đắk Lắk", short: "Đắk Lắk", coords: [12.6667, 108.0500],
    wards: [
      "Phường Buôn Ma Thuột", "Phường Thành Nhất", "Phường Tân An", "Phường Tân Lập",
      "Phường Ea Kao", "Phường Khánh Xuân", "Phường Buôn Hồ", "Phường An Lạc",
      "Phường Cư Bao", "Phường Tuy Hòa", "Phường Phú Yên", "Phường Bình Kiến",
      "Phường Xuân Đài", "Phường Sông Cầu",
      "Xã Ea H'Leo", "Xã Ea Trang", "Xã Ia Lốp", "Xã Ia Rvê", "Xã Krông Nô",
      "Xã Vụ Bổn", "Xã Ea Kar", "Xã Ea Knốp", "Xã Ea Ô", "Xã Ea Păl",
      "Xã Krông Pắc", "Xã Phước An", "Xã Ea Kly", "Xã Tân Tiến", "Xã Krông Búk",
      "Xã Pơng Drang", "Xã Cư Pơng", "Xã Krông Năng", "Xã Dliê Ya", "Xã Tam Giang",
      "Xã Ea Drăng", "Xã Ea Wy", "Xã Ea Hiao", "Xã Ea Khăl", "Xã Ea Súp",
      "Xã Ea Rốk", "Xã Buôn Đôn", "Xã Krông Ana", "Xã Dur Kmăl", "Xã Băng Adrênh",
      "Xã Lắk", "Xã Liên Sơn Lắk", "Xã Đắk Liêng", "Xã Nam Ka", "Xã M'Drắk",
      "Xã Mdrắk", "Xã Cư M'gar", "Xã Quảng Phú", "Xã Cuôr Đăng", "Xã Ea Tul",
      "Xã Ea Kiết", "Xã Krông Bông", "Xã Krông Bông (mới)", "Xã Hòa Sơn", "Xã Dang Kang",
      "Xã Cư Pui", "Xã Yang Mao", "Xã Phú Xuân", "Xã Xuân Lộc", "Xã Xuân Thọ",
      "Xã Đồng Xuân", "Xã La Lan", "Xã Phú Mỡ", "Xã Tuy An", "Xã Tuy An Bắc",
      "Xã Tuy An Đông", "Xã Tuy An Nam", "Xã Ô Loan", "Xã Tây Hòa", "Xã Phú Hòa",
      "Xã Hòa Thịnh", "Xã Sơn Hòa", "Xã Vân Hòa", "Xã Suối Trai", "Xã Sông Hinh",
      "Xã Đức Bình", "Xã Ea Bá", "Xã Đông Hòa", "Xã Hòa Hiệp", "Xã Hòa Xuân"
    ]
  },
  tphcm: {
    name: "TP. Hồ Chí Minh", short: "TP.HCM", coords: [10.8231, 106.6297],
    wards: [
      "Phường Sài Gòn", "Phường Bến Thành", "Phường Tân Định", "Phường Cầu Ông Lãnh",
      "Phường Bàn Cờ", "Phường Xuân Hòa", "Phường Nhiêu Lộc", "Phường Xóm Chiếu",
      "Phường Khánh Hội", "Phường Vĩnh Hội", "Phường Chợ Quán", "Phường An Đông",
      "Phường Chợ Lớn", "Phường Bình Tây", "Phường Bình Tiên", "Phường Bình Phú",
      "Phường Phú Lâm", "Phường Minh Phụng", "Phường Bình Thới", "Phường Hòa Bình",
      "Phường Phú Thọ", "Phường Diên Hồng", "Phường Vườn Lài", "Phường Hòa Hưng",
      "Phường Tân Sơn Hòa", "Phường Tân Sơn Nhất", "Phường Tân Hòa", "Phường Bảy Hiền",
      "Phường Tân Bình", "Phường Tân Sơn", "Phường Tây Thạnh", "Phường Tân Sơn Nhì",
      "Phường Phú Thọ Hòa", "Phường Phú Thạnh", "Phường Tân Phú", "Phường Hiệp Bình",
      "Phường Thủ Đức", "Phường Tam Bình", "Phường Linh Xuân", "Phường Tăng Nhơn Phú",
      "Phường Long Bình", "Phường Long Phước", "Phường Long Trường", "Phường Cát Lái",
      "Phường Bình Trưng", "Phường An Khánh", "Phường Đông Hưng Thuận", "Phường Trung Mỹ Tây",
      "Phường Tân Thới Hiệp", "Phường Thới An", "Phường An Phú Đông", "Phường An Lạc",
      "Phường Bình Tân", "Phường Bình Hưng Hòa", "Phường Bình Trị Đông", "Phường Tân Tạo",
      "Phường Hạnh Thông", "Phường An Nhơn", "Phường Gò Vấp", "Phường An Hội Đông",
      "Phường Thông Tây Hội", "Phường An Hội Tây", "Phường Đức Nhuận", "Phường Cầu Kiệu",
      "Phường Phú Nhuận", "Phường Gia Định", "Phường Bình Thạnh", "Phường Bình Lợi Trung",
      "Phường Thạnh Mỹ Tây", "Phường Bình Dương", "Phường Chánh Hiệp", "Phường Phú Lợi",
      "Phường Phú An", "Phường Thủ Dầu Một", "Phường Hòa Lợi", "Phường Phú Mỹ",
      "Phường Tây Nam", "Phường Thới Hòa", "Phường Bến Cát", "Phường Chánh Phú Hòa",
      "Phường Bình Cơ", "Phường Tân Uyên", "Phường Vĩnh Tân", "Phường Tân Hiệp",
      "Phường Khánh Bình", "Phường Dĩ An", "Phường Tân Đông Hiệp", "Phường Đông Hòa",
      "Phường Thuận An", "Phường Thuận Giao", "Phường Bình Hòa", "Phường Lái Thiêu",
      "Phường An Phú", "Phường Vũng Tàu", "Phường Tam Thắng", "Phường Rạch Dừa",
      "Phường Phước Thắng", "Phường Bà Rịa", "Phường Long Hương", "Phường Tam Long",
      "Phường Phú Mỹ", "Phường Tân Hải", "Phường Tân Phước", "Phường Tân Thành",
      "Đặc khu Côn Đảo",
      "Xã Long Sơn", "Xã Hòa Hiệp", "Xã Bình Châu", "Xã Thạnh An",
      "Xã Củ Chi", "Xã Tân An Hội", "Xã Thái Mỹ", "Xã An Nhơn Tây", "Xã Nhuận Đức",
      "Xã Phú Hòa Đông", "Xã Bình Mỹ", "Xã Hóc Môn", "Xã Bà Điểm", "Xã Xuân Thới Sơn",
      "Xã Đông Thạnh", "Xã Vĩnh Lộc", "Xã Tân Vĩnh Lộc", "Xã Bình Lợi", "Xã Tân Nhựt",
      "Xã Bình Chánh", "Xã Hưng Long", "Xã Bình Hưng", "Xã Nhà Bè", "Xã Hiệp Phước",
      "Xã Cần Giờ", "Xã Bình Khánh", "Xã An Thới Đông", "Xã Thường Tân", "Xã Bắc Tân Uyên",
      "Xã Phú Giáo", "Xã Phước Hòa", "Xã An Long", "Xã Phước Vĩnh", "Xã Bàu Bàng",
      "Xã Long Hòa", "Xã Trừ Văn Thố", "Xã Minh Thạnh", "Xã Dầu Tiếng", "Xã Thanh An",
      "Xã Long Hải", "Xã Long Điền", "Xã Phước Hải", "Xã Đất Đỏ", "Xã Nghĩa Thành",
      "Xã Ngãi Giao", "Xã Kim Long", "Xã Châu Đức", "Xã Bình Giã", "Xã Xuân Sơn",
      "Xã Hồ Tràm", "Xã Xuyên Mộc", "Xã Bàu Lâm"
    ]
  },
  dongnai: {
    name: "Đồng Nai", short: "Đồng Nai", coords: [10.9574, 106.8426],
    wards: [
      "Phường Trấn Biên", "Phường Biên Hòa", "Phường Tam Hiệp", "Phường Long Bình",
      "Phường Trảng Dài", "Phường Hố Nai", "Phường Long Hưng", "Phường Phước Tân",
      "Phường Tam Phước", "Phường Long Khánh", "Phường Bảo Vinh", "Phường Xuân Lập",
      "Phường Hàng Gòn", "Phường Bình Lộc", "Phường Bình Phước", "Phường Đồng Xoài",
      "Phường Tân Xuân", "Phường Phước Long", "Phường Long Thủy", "Phường Bình Long",
      "Phường An Lộc", "Phường Hưng Chiến", "Phường Chơn Thành", "Phường Minh Hưng",
      "Xã Thanh Sơn", "Xã Đak Lua", "Xã Phú Lý", "Xã Bù Gia Mập", "Xã Đăk Ơ",
      "Xã Long Thành", "Xã An Phước", "Xã Bình An", "Xã Long Phước", "Xã Phước Thái",
      "Xã Nhơn Trạch", "Xã Đại Phước", "Xã Phước An", "Xã Trảng Bom", "Xã Bình Minh",
      "Xã Bàu Hàm", "Xã Hưng Thịnh", "Xã Thống Nhất", "Xã Gia Kiệm", "Xã Dầu Giây",
      "Xã Vĩnh Cửu", "Xã Trị An", "Xã Tân An", "Xã Định Quán", "Xã Phú Vinh",
      "Xã La Ngà", "Xã Túc Trưng", "Xã Xuân Quế", "Xã Xuân Đường", "Xã Cẩm Mỹ",
      "Xã Sông Ray", "Xã Xuân Đông", "Xã Xuân Lộc", "Xã Xuân Hòa", "Xã Xuân Thành",
      "Xã Xuân Phú", "Xã Xuân Bắc", "Xã Bù Đăng", "Xã Thọ Sơn", "Xã Bom Bo",
      "Xã Nghĩa Trung", "Xã Đắk Nhau", "Xã Minh Đức", "Xã Bù Đốp", "Xã Tân Tiến",
      "Xã Thiện Hưng", "Xã Tân Hưng", "Xã Tân Quan", "Xã Lộc Ninh", "Xã Lộc Tấn",
      "Xã Lộc Thành", "Xã Lộc Hưng", "Xã Lộc Quang", "Xã Phú Riềng", "Xã Phú Trung",
      "Xã Nha Bích", "Xã Đồng Phú", "Xã Tân Lợi", "Xã Đồng Tâm", "Xã Thuận Lợi"
    ]
  },
  tayninh: {
    name: "Tây Ninh", short: "Tây Ninh", coords: [11.3100, 106.0983],
    wards: [
      "Phường Tân Ninh", "Phường Bình Minh", "Phường Ninh Thạnh", "Phường Long Hoa",
      "Phường Hòa Thành", "Phường Thanh Điền", "Phường Trảng Bàng", "Phường An Tịnh",
      "Phường Gia Lộc", "Phường Gò Dầu", "Phường Long An", "Phường Tân An",
      "Phường Khánh Hậu", "Phường Kiến Tường",
      "Xã Bến Lức", "Xã Lương Hòa", "Xã Mỹ Yên", "Xã Thạnh Lợi", "Xã Bình Đức",
      "Xã Đức Hòa", "Xã Hậu Nghĩa", "Xã Đức Lập", "Xã Mỹ Hạnh", "Xã Hòa Khánh",
      "Xã Tân Trụ", "Xã Nhựt Tảo", "Xã Vàm Cỏ", "Xã Cần Đước", "Xã Rạch Kiến",
      "Xã Mỹ Lệ", "Xã Tân Lân", "Xã Cần Giuộc", "Xã Phước Lý", "Xã Tân Tập",
      "Xã Long Cang", "Xã Thủ Thừa", "Xã Mỹ Thạnh", "Xã Bình Hòa", "Xã Châu Thành",
      "Xã Tầm Vu", "Xã Vĩnh Công", "Xã Tân Hưng", "Xã Hưng Điền", "Xã Vĩnh Hưng",
      "Xã Khánh Hưng", "Xã Tuyên Thạnh", "Xã Tân Thạnh", "Xã Nhơn Hòa Lập",
      "Xã Hậu Thạnh", "Xã Nhơn Ninh", "Xã Mộc Hóa", "Xã Bình Hiệp", "Xã Dương Minh Châu",
      "Xã Cầu Khởi", "Xã Lộc Ninh", "Xã Tân Châu", "Xã Tân Đông", "Xã Tân Hội",
      "Xã Tân Hòa", "Xã Tân Phú", "Xã Tân Thành", "Xã Tân Biên", "Xã Thạnh Bình",
      "Xã Trà Vồng", "Xã Phước Vinh", "Xã Hòa Hội", "Xã Ninh Điền", "Xã Châu Điền",
      "Xã Phước Thạnh", "Xã Thạnh Đức", "Xã Phước Chỉ", "Xã Bình Thạnh"
    ]
  },
  dongthap: {
    name: "Đồng Tháp", short: "Đồng Tháp", coords: [10.4938, 105.6882],
    wards: [
      "Phường Mỹ Tho", "Phường Đạo Thạnh", "Phường Mỹ Phong", "Phường Trung An",
      "Phường Mỹ Ngãi", "Phường Cao Lãnh", "Phường Mỹ Trà", "Phường Mỹ Phước",
      "Phường Sa Đéc", "Phường Tân Quy Đông", "Phường Hồng Ngự", "Phường An Bình",
      "Phường Thường Lạc", "Phường Gò Công", "Phường Long Hưng", "Phường Bình Xuân",
      "Phường Sơn Qui",
      "Xã Cai Lậy", "Xã Nhị Quý", "Xã Thanh Hòa", "Xã Mỹ Phước Tây", "Xã Bình Phú",
      "Xã Tân Phú", "Xã Hiệp Đức", "Xã Ngũ Hiệp", "Xã Châu Thành", "Xã Tân Hương",
      "Xã Long Định", "Xã Bình Trưng", "Xã Hưng Long", "Xã Kim Sơn", "Xã Chợ Gạo",
      "Xã An Thạnh Thủy", "Xã Bình Ninh", "Xã Tân Thuận Bình", "Xã Gò Công Tây",
      "Xã Vĩnh Bình", "Xã Đồng Sơn", "Xã Phú Thành", "Xã Gò Công Đông",
      "Xã Tân Điền", "Xã Tân Hòa", "Xã Gia Thuận", "Xã Tân Đông", "Xã Tân Phú Đông",
      "Xã Tân Thới", "Xã Cái Bè", "Xã Hậu Mỹ", "Xã Mỹ Lợi", "Xã Mỹ Thiện",
      "Xã Mỹ Đức Tây", "Xã An Hữu", "Xã Lai Vung", "Xã Hòa Long", "Xã Phong Hòa",
      "Xã Lấp Vò", "Xã Bình Thành", "Xã Mỹ An Hưng", "Xã Tân Dương", "Xã Thanh Hưng",
      "Xã Tháp Mười", "Xã Đốc Binh Kiều", "Xã Mỹ Quý", "Xã Trường Xuân", "Xã Phương Thịnh",
      "Xã Thanh Bình", "Xã An Phong", "Xã Tân Long", "Xã Bình Hàng Trung",
      "Xã Tam Nông", "Xã Tràm Chim", "Xã Phú Cường", "Xã An Hòa", "Xã Phú Thọ",
      "Xã Tân Hộ Cơ", "Xã Thường Phước", "Xã Long Khê", "Xã Long Phú Thuận"
    ]
  },
  angiang: {
    name: "An Giang", short: "An Giang", coords: [10.3864, 105.4352],
    wards: [
      "Phường Long Xuyên", "Phường Bình Đức", "Phường Mỹ Thới", "Phường Châu Đốc",
      "Phường Vĩnh Tế", "Phường Rạch Giá", "Phường Vĩnh Thông", "Phường Rạch Sỏi",
      "Phường Hà Tiên", "Phường Tô Châu", "Phường Tân Châu", "Phường Long Phú",
      "Phường Tịnh Biên", "Phường Chi Lăng", "Phường Thới Sơn",
      "Đặc khu Phú Quốc", "Đặc khu Thổ Châu", "Đặc khu Kiên Hải",
      "Xã Mỹ Hòa Hưng", "Xã Bình Giang", "Xã Bình Sơn", "Xã Hòn Nghệ", "Xã Sơn Hải",
      "Xã Tiên Hải", "Xã Thoại Sơn", "Xã Óc Eo", "Xã Phú Hòa", "Xã Định Mỹ",
      "Xã Vĩnh Chánh", "Xã Châu Thành", "Xã An Châu", "Xã Bình Hòa", "Xã Vĩnh Hanh",
      "Xã Cần Đăng", "Xã Chợ Mới", "Xã Hội An", "Xã Long Điền", "Xã Long Kiến",
      "Xã Nhơn Mỹ", "Xã Mỹ Luông", "Xã Phú Tân", "Xã Phú An", "Xã Chợ Vàm",
      "Xã Bình Thạnh Đông", "Xã Hòa Lạc", "Xã Tân Phú", "Xã An Phú", "Xã Khánh Bình",
      "Xã Nhơn Hội", "Xã Phú Hữu", "Xã Vĩnh Hậu", "Xã Tri Tôn", "Xã Ba Chúc",
      "Xã Cô Tô", "Xã Ô Lâm", "Xã Vĩnh Gia", "Xã An Cư", "Xã Châu Phú",
      "Xã Mỹ Đức", "Xã Vĩnh Thạnh Trung", "Xã Bình Mỹ", "Xã Thạnh Mỹ Tây",
      "Xã Châu Phong", "Xã Tân An", "Xã Vĩnh Xương", "Xã Kiên Lương", "Xã Hòn Đất",
      "Xã Mỹ Thuận", "Xã Sơn Lương", "Xã Tân Hội", "Xã Bình An", "Xã Giồng Riềng",
      "Xã Long Thạnh", "Xã Ngọc Chúc", "Xã Thạnh Hưng", "Xã Hòa Hưng", "Xã Hòa Thuận",
      "Xã Gò Quao", "Xã Vĩnh Tuy", "Xã Định Hòa", "Xã Vĩnh Hòa Hưng", "Xã An Biên",
      "Xã Đông Yên", "Xã Tây Yên", "Xã An Minh", "Xã Đông Hòa", "Xã Tân Thạnh",
      "Xã Vân Khánh", "Xã Vĩnh Thuận", "Xã Vĩnh Phong", "Xã Vĩnh Bình", "Xã U Minh Thượng"
    ]
  },
  vinhlong: {
    name: "Vĩnh Long", short: "Vĩnh Long", coords: [10.2397, 105.9572],
    wards: [
      "Phường Long Châu", "Phường Phước Hậu", "Phường Tân Hạnh", "Phường Thanh Đức",
      "Phường Bình Minh", "Phường Cái Vồn", "Phường Đông Thành", "Phường Bến Tre",
      "Phường An Hội", "Phường Phú Khương", "Phường Sơn Đông", "Phường Phú Tân",
      "Phường Trà Vinh", "Phường Nguyệt Hóa", "Phường Long Đức", "Phường Hòa Thuận",
      "Phường Duyên Hải", "Phường Trường Long Hòa", "Phường Đông Hải",
      "Xã Long Hòa", "Xã Đông Hải", "Xã Long Vĩnh", "Xã Hòa Minh",
      "Xã Mỏ Cày", "Xã Tân Thành Bình", "Xã Nhuận Phú Tân", "Xã Hương Mỹ",
      "Xã Thạnh Phú", "Xã Quới Điền", "Xã Thạnh Hải", "Xã Thạnh Phong",
      "Xã Ba Tri", "Xã Tân Thủy", "Xã Bảo Thạnh", "Xã Tân Xuân", "Xã Mỹ Chánh Hòa",
      "Xã An Ngãi Trung", "Xã Bình Đại", "Xã Lộc Thuận", "Xã Châu Hưng",
      "Xã Phú Thuận", "Xã Thạnh Trị", "Xã Thới Thuận", "Xã Giồng Trôm",
      "Xã Lương Hòa", "Xã Hưng Nhượng", "Xã Lương Phú", "Xã Phước Long",
      "Xã Châu Thành", "Xã Tiên Thủy", "Xã Tân Phú", "Xã Quới Sơn", "Xã Giao Long",
      "Xã Phú Túc", "Xã Chợ Lách", "Xã Vĩnh Thành", "Xã Hưng Khánh Trung",
      "Xã Long Hồ", "Xã Phú Quới", "Xã An Bình", "Xã Bình Phước", "Xã Nhơn Phú",
      "Xã Mang Thít", "Xã Nhơn Bình", "Xã Quới An", "Xã Tân An Hội", "Xã Trung Ngãi",
      "Xã Tam Bình", "Xã Ngãi Tứ", "Xã Song Phú", "Xã Hòa Hiệp", "Xã Cái Nhum",
      "Xã Trà Ôn", "Xã Hòa Bình", "Xã Lục Sĩ Thành", "Xã Vĩnh Xuân", "Xã Trà Côn",
      "Xã Vũng Liêm", "Xã Hiếu Phụng", "Xã Hiếu Thành", "Xã Quới Thiện", "Xã Trung Hiệp",
      "Xã Trung Thành", "Xã Càng Long", "Xã An Trường", "Xã Bình Phú", "Xã Huyền Hội",
      "Xã Nhị Long", "Xã Tân An", "Xã Cầu Kè", "Xã An Phú Tân", "Xã Cầu Quan",
      "Xã Phong Thạnh", "Xã Tiểu Cần", "Xã Hùng Hòa", "Xã Tập Ngai", "Xã Tân Hòa",
      "Xã Châu Thành", "Xã Hưng Mỹ", "Xã Mỹ Long", "Xã Song Lộc", "Xã Trà Cú",
      "Xã Đại An", "Xã Định An", "Xã Lưu Nghiệp Anh", "Xã Ngãi Xuyên", "Xã Tập Sơn",
      "Xã Long Hữu", "Xã Long Thành", "Xã Ngũ Lạc"
    ]
  },
  cantho: {
    name: "TP. Cần Thơ", short: "Cần Thơ", coords: [10.0452, 105.7469],
    wards: [
      "Phường Ninh Kiều", "Phường Cái Khế", "Phường Tân An", "Phường An Bình",
      "Phường Cái Răng", "Phường Hưng Phú", "Phường Bình Thủy", "Phường Long Tuyền",
      "Phường Thới An Đông", "Phường Ô Môn", "Phường Phước Thới", "Phường Thới Long",
      "Phường Thốt Nốt", "Phường Thuận Hưng", "Phường Trung Nhứt", "Phường Tân Lộc",
      "Phường Vị Thanh", "Phường Vị Tân", "Phường Long Mỹ", "Phường Vĩnh Châu",
      "Phường Khánh Hòa", "Phường Vĩnh Phước", "Phường Sóc Trăng", "Phường Phú Lợi",
      "Phường Mỹ Xuyên", "Phường Ngã Năm", "Phường Ngã Bảy", "Phường Đại Thành",
      "Phường Hiệp Thành",
      "Xã Trường Long", "Xã Thạnh Phú", "Xã Thới Hưng", "Xã Phong Nẫm",
      "Xã Mỹ Phước", "Xã Lai Hòa", "Xã Vĩnh Hải", "Xã Phong Điền", "Xã Nhơn Ái",
      "Xã Thới Lai", "Xã Đông Thuận", "Xã Trường Xuân", "Xã Trường Thành",
      "Xã Cờ Đỏ", "Xã Thạnh Phú", "Xã Đông Hiệp", "Xã Trung Hưng", "Xã Vĩnh Thạnh",
      "Xã Vĩnh Trinh", "Xã Thạnh An", "Xã Thạnh Quới", "Xã Châu Thành", "Xã Đông Phước",
      "Xã Phú Hữu", "Xã Phụng Hiệp", "Xã Hòa An", "Xã Hiệp Hưng", "Xã Tân Bình",
      "Xã Thạnh Hòa", "Xã Long Phú", "Xã Đại Ngãi", "Xã Long Hưng", "Xã Trường Khánh",
      "Xã Mỹ Tú", "Xã Hưng Phú", "Xã Long Hưng", "Xã Phú Tâm", "Xã Hồ Đắc Kiện",
      "Xã Kế Sách", "Xã An Lạc Thôn", "Xã Nhơn Mỹ", "Xã Thới An Hội", "Xã Trần Đề",
      "Xã Lịch Hội Thượng", "Xã Tài Văn", "Xã Cù Lao Dung", "Xã An Thạnh",
      "Xã Thạnh Trị", "Xã Châu Hưng", "Xã Lâm Tân", "Xã Phú Lộc", "Xã Mỹ Quới",
      "Xã Long Bình", "Xã Tân Long", "Xã Lương Tâm", "Xã Xà Phiên", "Xã Vị Thủy",
      "Xã Vị Thanh 1", "Xã Vị Thủy 1", "Xã Vĩnh Tường", "Xã Lương Nghĩa",
      "Xã Châu Thành A", "Xã Một Ngàn", "Xã Thạnh Xuân", "Xã Tân Hòa", "Xã Trường Long Tây"
    ]
  },
  camau: {
    name: "Cà Mau", short: "Cà Mau", coords: [9.1769, 105.1500],
    wards: [
      "Phường An Xuyên", "Phường Tân Thành", "Phường Lý Văn Lâm", "Phường Hòa Thành",
      "Phường Bạc Liêu", "Phường Vĩnh Trạch", "Phường Hiệp Thành", "Phường Giá Rai",
      "Phường Láng Tròn",
      "Xã Hồ Thị Kỷ", "Xã Năm Căn", "Xã Đất Mới", "Xã Tam Giang", "Xã Trần Văn Thời",
      "Xã Sông Đốc", "Xã Khánh Hưng", "Xã Đá Bạc", "Xã U Minh", "Xã Khánh Lâm",
      "Xã Nguyễn Phích", "Xã Thới Bình", "Xã Biển Bạch", "Xã Trí Phải", "Xã Tân Lộc",
      "Xã Cái Nước", "Xã Hưng Mỹ", "Xã Lương Thế Trân", "Xã Phú Tân", "Xã Cái Đôi Vàm",
      "Xã Phú Mỹ", "Xã Ngọc Hiển", "Xã Phan Ngọc Hiển", "Xã Đất Mũi", "Xã Vĩnh Lợi",
      "Xã Châu Thới", "Xã Hưng Hội", "Xã Hòa Bình", "Xã Vĩnh Hậu", "Xã Vĩnh Mỹ",
      "Xã Phước Long", "Xã Vĩnh Phước", "Xã Phong Hiệp", "Xã Hồng Dân",
      "Xã Ninh Quới", "Xã Ninh Thạnh Lợi", "Xã Lộc Ninh", "Xã Đông Hải",
      "Xã Gành Hào", "Xã Long Điền", "Xã Định Thành", "Xã An Trạch"
    ]
  }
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
    extraInfo: "Toàn quyền quản trị & Ví Escrow", status: "Hoạt động",
    isOnline: true, originHub: "danang", destHub: "tphcm"
  }
];

function createSampleBooking({ code, shipperId, shipper, carrierId, carrier, plate, originKey, destKey, originWard, originStreet, destWard, destStreet, cargo, tierId, status, progress, ratio = 0.5, escrowStatus, timeStr = "08:30" }) {
  const oHub = HUBS[originKey] || HUBS.danang;
  const dHub = HUBS[destKey] || HUBS.tphcm;
  const pickupAddress = [originStreet, originWard, oHub.name].filter(Boolean).join(', ');
  const deliveryAddress = [destStreet, destWard, dHub.name].filter(Boolean).join(', ');
  const km = calcDistanceKm(originKey, destKey);
  const tier = pricingConfig.tiers.find(t => t.id === tierId) || pricingConfig.tiers[0];
  const weightMatch = cargo.match(/(\d+(?:[.,]\d+)?)/);
  const weight = clampCargoWeight(weightMatch ? parseFloat(weightMatch[1].replace(',', '.')) : 3, 3);
  const rawPrice = calcTierPrice(tier, km, weight);
  const curCoords = progress >= 100
    ? dHub.coords
    : progress <= 15
      ? oHub.coords
      : [oHub.coords[0] + (dHub.coords[0] - oHub.coords[0]) * ratio, oHub.coords[1] + (dHub.coords[1] - oHub.coords[1]) * ratio];
  return {
    code, shipperId, shipper, carrierId, carrier, plate,
    originKey, destKey,
    originWard, originStreet, destWard, destStreet,
    pickupAddress, deliveryAddress,
    route: `${oHub.short} ➔ ${dHub.short}`,
    distanceKm: km, tierName: tier.name, cargo, rawPrice,
    co2Saved: Math.round(km * 0.37),
    status, progress,
    province: progress >= 100 ? `Đã giao tại ${deliveryAddress}` : (progress >= 50 ? `Đang chạy tuyến ${oHub.short} ➔ ${dHub.short}` : pickupAddress),
    location: status === 'pending' ? "Đã phát đơn thật tới các Nhà xe đang Online" : (progress >= 100 ? "Hoàn tất giao hàng (e-POD)" : "Xe đang vận chuyển trên lộ trình chính"),
    eta: progress >= 100 ? "Hoàn tất" : (status === 'pending' ? "Đang chờ Nhà xe xác nhận" : "Dự kiến giao đúng hẹn"),
    escrowStatus,
    coords: { origin: oHub.coords, current: curCoords, dest: dHub.coords },
    steps: [
      { time: timeStr, title: `Chủ hàng đặt xe giá cố định (${rawPrice.toLocaleString('vi-VN')}đ)`, desc: `Lấy: ${pickupAddress} · Giao: ${deliveryAddress}.`, done: true, current: status === 'pending' },
      { time: status === 'pending' ? "Chờ" : "09:15", title: status === 'pending' ? "Nhà xe nhận chuyến & Bốc hàng" : `Nhà xe ${carrier} đã nhận chuyến`, desc: status === 'pending' ? "Đơn đang hiển thị trên màn hình Nhà xe." : `Phương tiện: ${plate}.`, done: status !== 'pending', current: status === 'driver_accepted' || status === 'picked_up' || status === 'in_transit' },
      { time: progress >= 100 ? "17:40" : "Chờ", title: `Giao hàng tại ${deliveryAddress} & e-POD`, desc: progress >= 100 ? "Đã hoàn tất giao hàng & xác nhận e-POD." : "Hoàn tất và tất toán Escrow.", done: progress >= 100, current: progress >= 100 }
    ]
  };
}

const defaultBookingsDB = [
  createSampleBooking({
    code: "TM-801", shipperId: 101, shipper: "Công ty Nông sản Hòa Vang",
    carrierId: null, carrier: "Đang chờ Nhà xe nhận chuyến...", plate: "Chưa ghép",
    originKey: "danang", destKey: "tphcm",
    originWard: "Phường Hòa Khánh", originStreet: "Số 120 Nguyễn Lương Bằng",
    destWard: "Phường Thủ Đức", destStreet: "Số 88 Võ Văn Ngân",
    cargo: "3 Tấn Nông sản đóng bao", tierId: "bat",
    status: "pending", progress: 10, escrowStatus: "Chờ khớp tài xế", timeStr: "08:15"
  }),
  createSampleBooking({
    code: "TM-802", shipperId: 101, shipper: "Công ty Nông sản Hòa Vang",
    carrierId: 201, carrier: "Nhà xe Miền Trung Xanh", plate: "43C-289.45 (3.5 tấn)",
    originKey: "hue", destKey: "hanoi",
    originWard: "Phường Thuận Hóa", originStreet: "Số 34 Hùng Vương",
    destWard: "Xã Đông Anh", destStreet: "Số 19 Quốc lộ 3",
    cargo: "2.5 Tấn Hàng tiêu dùng", tierId: "kin",
    status: "in_transit", progress: 65, ratio: 0.55, escrowStatus: "Đang khóa quỹ Escrow", timeStr: "06:40"
  }),
  createSampleBooking({
    code: "TM-803", shipperId: 102, shipper: "HTX Thủy sản Cửa Đại",
    carrierId: 201, carrier: "Nhà xe Miền Trung Xanh", plate: "43C-289.45 (3.5 tấn)",
    originKey: "danang", destKey: "cantho",
    originWard: "Phường Sơn Trà", originStreet: "Số 215 Ngô Quyền",
    destWard: "Phường Ninh Kiều", destStreet: "Số 62 Cách Mạng Tháng Tám",
    cargo: "2 Tấn Thủy hải sản", tierId: "lanh",
    status: "completed", progress: 100, ratio: 1, escrowStatus: "Chờ Admin giải ngân e-POD", timeStr: "05:20"
  })
];

function normalizeBookingRecord(b) {
  const originKey = HUBS[b.originKey] ? b.originKey : 'danang';
  const destKey = HUBS[b.destKey] ? b.destKey : 'tphcm';
  const oHub = HUBS[originKey];
  const dHub = HUBS[destKey];
  const originWard = b.originWard || oHub.wards[0] || "";
  const originStreet = b.originStreet || "";
  const destWard = b.destWard || dHub.wards[0] || "";
  const destStreet = b.destStreet || "";
  const pickupAddress = b.pickupAddress || [originStreet, originWard, oHub.name].filter(Boolean).join(', ');
  const deliveryAddress = b.deliveryAddress || [destStreet, destWard, dHub.name].filter(Boolean).join(', ');
  const distanceKm = b.distanceKm || calcDistanceKm(originKey, destKey);
  return {
    ...b,
    originKey, destKey,
    originWard, originStreet, destWard, destStreet,
    pickupAddress, deliveryAddress,
    route: b.route || `${oHub.short} ➔ ${dHub.short}`,
    distanceKm,
    co2Saved: b.co2Saved ?? Math.round(distanceKm * 0.37),
    coords: {
      origin: b.coords?.origin || oHub.coords,
      current: b.coords?.current || oHub.coords,
      dest: b.coords?.dest || dHub.coords
    },
    steps: Array.isArray(b.steps) && b.steps.length > 0 ? b.steps : [
      { time: "08:00", title: "Đã tạo đơn hàng", desc: `Lấy: ${pickupAddress} · Giao: ${deliveryAddress}`, done: true, current: b.status === 'pending' },
      { time: "Chờ", title: "Nhà xe nhận chuyến", desc: "Đang xử lý", done: b.status !== 'pending', current: false },
      { time: "Chờ", title: "Giao hàng & e-POD", desc: deliveryAddress, done: b.progress === 100, current: b.progress === 100 }
    ]
  };
}

let usersDB = JSON.parse(localStorage.getItem('tm4_users_v3')) || JSON.parse(JSON.stringify(defaultUsersDB));
let bookingsDB = (JSON.parse(localStorage.getItem('tm4_bookings_v3')) || JSON.parse(JSON.stringify(defaultBookingsDB))).map(normalizeBookingRecord);

function saveLocalCache() {
  localStorage.setItem('tm4_users_v3', JSON.stringify(usersDB));
  localStorage.setItem('tm4_bookings_v3', JSON.stringify(bookingsDB));
  localStorage.setItem('tm4_pricing_v3', JSON.stringify(pricingConfig));
  localStorage.setItem('tm4_chats_v3', JSON.stringify(tripChatsDB));
  localStorage.setItem('tm4_calls_v3', JSON.stringify(tripCallsDB));
}

async function saveDatabase() {
  bookingsDB = bookingsDB.map(normalizeBookingRecord);
  saveLocalCache();
  try {
    await fetch(`${FIREBASE_DB_URL}/truckm4te_v3.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        usersDB, bookingsDB, pricingConfig,
        chatsDB: tripChatsDB, callsDB: tripCallsDB,
        updatedAt: Date.now()
      })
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
      if (isInitial) {
        bookingsDB = JSON.parse(JSON.stringify(defaultBookingsDB));
        await saveDatabase();
      }
      return;
    }
    const prevSnapshot = JSON.stringify({ usersDB, bookingsDB, pricingConfig, tripChatsDB, tripCallsDB });
    if (Array.isArray(data.usersDB) && data.usersDB.length > 0) usersDB = data.usersDB;
    if (Array.isArray(data.bookingsDB)) {
      bookingsDB = data.bookingsDB.map(normalizeBookingRecord);
    } else if (isInitial) {
      bookingsDB = JSON.parse(JSON.stringify(defaultBookingsDB));
    }
    if (data.pricingConfig) pricingConfig = data.pricingConfig;
    if (data.chatsDB && typeof data.chatsDB === 'object') tripChatsDB = data.chatsDB;
    if (data.callsDB && typeof data.callsDB === 'object') tripCallsDB = data.callsDB;
    const newSnapshot = JSON.stringify({ usersDB, bookingsDB, pricingConfig, tripChatsDB, tripCallsDB });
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
      if (activeCommsOrderCode) {
        renderTripChatMessages(activeCommsOrderCode);
        await syncWebRtcSignaling(activeCommsOrderCode);
      }
    }
  } catch (err) {
    console.warn("Chưa thể tải dữ liệu từ Firebase:", err);
  }
}

// ==========================================
// GIAO TIẾP CHỦ HÀNG & NHÀ XE (CHAT + GỌI THOẠI INTERNET WEBRTC)
// ==========================================
function canCommunicateOnOrder(order) {
  if (!order || !currentUser) return false;
  const isConfirmed = Boolean(order.carrierId) && order.status !== 'pending';
  if (!isConfirmed) return false;
  if (currentUser.role === 'admin') return true;
  if (currentUser.role === 'shipper') return order.shipperId === currentUser.id;
  if (currentUser.role === 'carrier') return order.carrierId === currentUser.id;
  return false;
}

function getOrderChatMessages(code) {
  const list = tripChatsDB[code];
  return Array.isArray(list) ? list : [];
}

function renderCommsActionButtons(order) {
  if (!currentUser || (currentUser.role !== 'shipper' && currentUser.role !== 'carrier' && currentUser.role !== 'admin')) {
    return '';
  }
  if (!order.carrierId || order.status === 'pending') {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-400 text-[11px] font-semibold"><i class="fa-solid fa-clock"></i> Chờ xác nhận tài xế</span>`;
  }
  if (!canCommunicateOnOrder(order)) return '';
  const msgCount = getOrderChatMessages(order.code).length;
  return `
    <div class="flex flex-wrap items-center gap-1.5">
      <button type="button" onclick="openTripCommsModal('${order.code}', false)" class="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 transition">
        <i class="fa-solid fa-comments"></i> Chat${msgCount > 0 ? ` (${msgCount})` : ''}
      </button>
      <button type="button" onclick="openTripCommsModal('${order.code}', true)" class="px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 transition">
        <i class="fa-solid fa-phone-volume"></i> Gọi thoại
      </button>
    </div>
  `;
}

function openTripCommsModal(code, autoCall = false) {
  const order = bookingsDB.find(b => b.code === code);
  if (!order) return alert("Không tìm thấy chuyến hàng!");
  if (!canCommunicateOnOrder(order)) {
    return alert("Chức năng Chat & Gọi thoại chỉ mở sau khi chuyến hàng và Nhà xe/Tài xế đã được xác nhận!");
  }
  activeCommsOrderCode = code;
  document.getElementById('commsOrderBadge').textContent = `#${order.code}`;
  document.getElementById('commsStatusText').textContent = `${order.route} · ${order.plate}`;
  document.getElementById('commsPeerTitle').textContent = currentUser.role === 'carrier'
    ? `Chủ hàng: ${order.shipper}`
    : `Nhà xe: ${order.carrier}`;
  document.getElementById('modalTripComms').classList.remove('hidden');
  renderTripChatMessages(code);
  syncWebRtcSignaling(code);
  if (autoCall && !isVoiceCallActive) {
    startInternetVoiceCall();
  }
}

function closeTripCommsModal() {
  if (isVoiceCallActive) {
    hangupInternetVoiceCall(false);
  }
  activeCommsOrderCode = null;
  document.getElementById('modalTripComms').classList.add('hidden');
}

function renderTripChatMessages(code) {
  const box = document.getElementById('tripChatMessages');
  if (!box) return;
  const msgs = getOrderChatMessages(code);
  if (msgs.length === 0) {
    box.innerHTML = `<div class="text-center py-8 text-slate-400 text-xs">Chuyến hàng đã được xác nhận. Hãy nhắn tin hoặc bấm <b>Gọi thoại</b> qua Internet để phối hợp giao nhận.</div>`;
    return;
  }
  box.innerHTML = msgs.map(m => {
    const isMe = currentUser && m.senderId === currentUser.id;
    const roleTag = m.senderRole === 'carrier' ? 'Nhà xe' : (m.senderRole === 'admin' ? 'Admin' : 'Chủ hàng');
    return `
      <div class="flex flex-col ${isMe ? 'items-end' : 'items-start'}">
        <span class="text-[10px] text-slate-400 mb-0.5 px-1">${m.senderName} (${roleTag}) · ${m.time}</span>
        <div class="px-3 py-2 rounded-2xl max-w-[85%] break-words shadow-sm ${isMe ? 'bg-emerald-600 text-white rounded-br-sm' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'}">${escapeHtmlText(m.text)}</div>
      </div>
    `;
  }).join('');
  box.scrollTop = box.scrollHeight;
}

function escapeHtmlText(str) {
  return String(str || '')
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"');
}

async function sendTripMessage(text) {
  const clean = (text || '').trim();
  if (!clean || !activeCommsOrderCode || !currentUser) return;
  const order = bookingsDB.find(b => b.code === activeCommsOrderCode);
  if (!canCommunicateOnOrder(order)) return;
  if (!Array.isArray(tripChatsDB[activeCommsOrderCode])) {
    tripChatsDB[activeCommsOrderCode] = [];
  }
  tripChatsDB[activeCommsOrderCode].push({
    id: "MSG-" + Date.now(),
    senderId: currentUser.id,
    senderName: currentUser.fullName,
    senderRole: currentUser.role,
    text: clean,
    time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  });
  renderTripChatMessages(activeCommsOrderCode);
  await saveDatabase();
  if (activeTabName === 'history') renderHistoryView();
}

function handleTripChatSubmit(e) {
  e.preventDefault();
  const inp = document.getElementById('tripChatInput');
  const val = inp.value.trim();
  if (!val) return;
  inp.value = '';
  sendTripMessage(val);
}

function sendQuickTripMessage(preset) {
  sendTripMessage(preset);
}

// --- GỌI THOẠI QUA INTERNET (WEBRTC + SIGNALING FIREBASE) ---
function updateVoiceCallUi(stateText, active) {
  const bar = document.getElementById('tripVoiceCallBar');
  const lbl = document.getElementById('voiceCallStateLabel');
  const dot = document.getElementById('voiceCallPulseDot');
  const btnStart = document.getElementById('btnStartVoiceCall');
  if (!bar) return;
  if (active) {
    bar.classList.remove('hidden');
    if (lbl) lbl.textContent = stateText;
    if (dot) dot.className = "w-3 h-3 rounded-full bg-emerald-400 voice-call-pulse shrink-0";
    if (btnStart) btnStart.classList.add('hidden');
  } else {
    bar.classList.add('hidden');
    if (btnStart) btnStart.classList.remove('hidden');
    isCallMuted = false;
    const mIcon = document.getElementById('muteCallIcon');
    const mLbl = document.getElementById('muteCallLabel');
    if (mIcon) mIcon.className = "fa-solid fa-microphone";
    if (mLbl) mLbl.textContent = "Tắt mic";
  }
}

function startCallTimer() {
  clearInterval(callTimerInterval);
  callSecondsElapsed = 0;
  const timerEl = document.getElementById('voiceCallTimer');
  if (timerEl) timerEl.textContent = "00:00";
  callTimerInterval = setInterval(() => {
    callSecondsElapsed += 1;
    const mins = String(Math.floor(callSecondsElapsed / 60)).padStart(2, '0');
    const secs = String(callSecondsElapsed % 60).padStart(2, '0');
    if (timerEl) timerEl.textContent = `${mins}:${secs}`;
  }, 1000);
}

function createPeerConnectionInstance(code) {
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
  });
  if (localMediaStream) {
    localMediaStream.getTracks().forEach(track => pc.addTrack(track, localMediaStream));
  }
  pc.ontrack = (event) => {
    const audioEl = document.getElementById('remoteAudioPlayer');
    if (audioEl && event.streams && event.streams[0]) {
      audioEl.srcObject = event.streams[0];
      audioEl.play().catch(() => {});
    }
    updateVoiceCallUi("Đang đàm thoại qua Internet", true);
  };
  pc.onicecandidate = async (event) => {
    if (!event.candidate || !activeCommsOrderCode || !currentUser) return;
    const callObj = tripCallsDB[code] || {};
    const key = currentUser.role === 'carrier' ? 'carrierIce' : 'shipperIce';
    if (!Array.isArray(callObj[key])) callObj[key] = [];
    callObj[key].push(event.candidate.toJSON());
    tripCallsDB[code] = callObj;
    await saveDatabase();
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'connected') {
      updateVoiceCallUi("Đã kết nối thoại Internet", true);
    } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
      updateVoiceCallUi("Mất kết nối thoại, đang thử lại...", true);
    }
  };
  return pc;
}

async function startInternetVoiceCall() {
  const code = activeCommsOrderCode;
  const order = bookingsDB.find(b => b.code === code);
  if (!canCommunicateOnOrder(order)) {
    return alert("Chỉ có thể gọi thoại sau khi chuyến hàng và Nhà xe/Tài xế đã xác nhận!");
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof RTCPeerConnection === 'undefined') {
    return alert("Trình duyệt của bạn không hỗ trợ gọi thoại WebRTC qua Internet.");
  }
  try {
    localMediaStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  } catch (err) {
    return alert("Không thể truy cập micro. Hãy cấp quyền micro và mở trang qua HTTPS hoặc localhost.");
  }
  isVoiceCallActive = true;
  processedRemoteOfferSdp = null;
  processedRemoteAnswerSdp = null;
  addedIceCandidateKeys.clear();
  startCallTimer();
  updateVoiceCallUi("Đang khởi tạo cuộc gọi Internet...", true);
  peerConnection = createPeerConnectionInstance(code);
  const existingCall = tripCallsDB[code];
  if (existingCall && existingCall.status === 'calling' && existingCall.offer && existingCall.callerId !== currentUser.id) {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(existingCall.offer));
    processedRemoteOfferSdp = existingCall.offer.sdp;
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    tripCallsDB[code] = {
      ...existingCall,
      calleeId: currentUser.id,
      calleeName: currentUser.fullName,
      answer: { type: answer.type, sdp: answer.sdp },
      status: 'connected',
      updatedAt: Date.now()
    };
    updateVoiceCallUi(`Đang đàm thoại với ${existingCall.callerName}`, true);
  } else {
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    tripCallsDB[code] = {
      callerId: currentUser.id,
      callerName: currentUser.fullName,
      callerRole: currentUser.role,
      offer: { type: offer.type, sdp: offer.sdp },
      answer: null,
      shipperIce: [],
      carrierIce: [],
      status: 'calling',
      updatedAt: Date.now()
    };
    updateVoiceCallUi("Đang đổ chuông gọi qua Internet...", true);
  }
  await saveDatabase();
}

async function syncWebRtcSignaling(code) {
  const callObj = tripCallsDB[code];
  if (!callObj || !currentUser) return;
  if (callObj.status === 'ended' && isVoiceCallActive) {
    hangupInternetVoiceCall(false);
    return;
  }
  if (!isVoiceCallActive && callObj.status === 'calling' && callObj.callerId !== currentUser.id && callObj.offer) {
    updateVoiceCallUi(`${callObj.callerName} đang gọi thoại qua Internet — bấm Gọi thoại để nghe`, true);
    const btnStart = document.getElementById('btnStartVoiceCall');
    if (btnStart) btnStart.classList.remove('hidden');
    return;
  }
  if (!peerConnection || !isVoiceCallActive) return;
  if (callObj.offer && callObj.callerId !== currentUser.id && callObj.offer.sdp !== processedRemoteOfferSdp) {
    processedRemoteOfferSdp = callObj.offer.sdp;
    await peerConnection.setRemoteDescription(new RTCSessionDescription(callObj.offer));
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    tripCallsDB[code] = {
      ...callObj,
      calleeId: currentUser.id,
      answer: { type: answer.type, sdp: answer.sdp },
      status: 'connected',
      updatedAt: Date.now()
    };
    await saveDatabase();
  }
  if (callObj.answer && callObj.callerId === currentUser.id && callObj.answer.sdp !== processedRemoteAnswerSdp && peerConnection.signalingState !== 'stable') {
    processedRemoteAnswerSdp = callObj.answer.sdp;
    await peerConnection.setRemoteDescription(new RTCSessionDescription(callObj.answer));
    updateVoiceCallUi("Đang đàm thoại qua Internet", true);
  }
  const remoteIceList = currentUser.role === 'carrier' ? (callObj.shipperIce || []) : (callObj.carrierIce || []);
  for (const cand of remoteIceList) {
    const cKey = JSON.stringify(cand);
    if (!addedIceCandidateKeys.has(cKey)) {
      addedIceCandidateKeys.add(cKey);
      try {
        await peerConnection.addIceCandidate(new RTCIceCandidate(cand));
      } catch (_) {}
    }
  }
}

function toggleMuteVoiceCall() {
  if (!localMediaStream) return;
  isCallMuted = !isCallMuted;
  localMediaStream.getAudioTracks().forEach(t => { t.enabled = !isCallMuted; });
  const mIcon = document.getElementById('muteCallIcon');
  const mLbl = document.getElementById('muteCallLabel');
  if (mIcon) mIcon.className = isCallMuted ? "fa-solid fa-microphone-slash text-red-400" : "fa-solid fa-microphone";
  if (mLbl) mLbl.textContent = isCallMuted ? "Bật mic" : "Tắt mic";
}

async function hangupInternetVoiceCall(notifyCloud = true) {
  clearInterval(callTimerInterval);
  callTimerInterval = null;
  if (peerConnection) {
    try { peerConnection.close(); } catch (_) {}
    peerConnection = null;
  }
  if (localMediaStream) {
    localMediaStream.getTracks().forEach(t => t.stop());
    localMediaStream = null;
  }
  const audioEl = document.getElementById('remoteAudioPlayer');
  if (audioEl) audioEl.srcObject = null;
  const code = activeCommsOrderCode;
  isVoiceCallActive = false;
  updateVoiceCallUi("", false);
  if (notifyCloud && code && tripCallsDB[code]) {
    tripCallsDB[code] = { ...tripCallsDB[code], status: 'ended', updatedAt: Date.now() };
    await saveDatabase();
  }
}

// ==========================================
// 1. ĐIỀU HƯỚNG & PHÂN QUYỀN
// ==========================================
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

function populateProvinceSelects() {
  const originSel = document.getElementById('bookOrigin');
  const destSel = document.getElementById('bookDest');
  if (!originSel || !destSel) return;
  const entries = Object.entries(HUBS);
  const optionsHtml = entries.map(([key, hub], idx) =>
    `<option value="${key}">${idx + 1}. ${hub.name}</option>`
  ).join('');
  originSel.innerHTML = optionsHtml;
  destSel.innerHTML = optionsHtml;
  originSel.value = 'danang';
  destSel.value = 'tphcm';
  syncWardSuggestions('origin', 'danang', true);
  syncWardSuggestions('dest', 'tphcm', true);
  updateAddressPreview();
}

function syncWardSuggestions(side, hubKey, fillDefault = false) {
  const hub = HUBS[hubKey] || HUBS.danang;
  const dlId = side === 'origin' ? 'originWardSuggestions' : 'destWardSuggestions';
  const wardInputId = side === 'origin' ? 'bookOriginWard' : 'bookDestWard';
  const dl = document.getElementById(dlId);
  const inp = document.getElementById(wardInputId);
  if (dl) {
    dl.innerHTML = (hub.wards || []).map(w => `<option value="${w}"></option>`).join('');
  }
  if (inp && (fillDefault || !inp.value.trim())) {
    inp.value = (hub.wards && hub.wards[0]) ? hub.wards[0] : '';
  }
}

async function loadOptionalWardsJSON() {
  try {
    const res = await fetch('./wards-34.json', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    let updated = false;
    Object.entries(data || {}).forEach(([key, wards]) => {
      if (HUBS[key] && Array.isArray(wards) && wards.length > 0) {
        HUBS[key].wards = wards;
        updated = true;
      }
    });
    if (updated) {
      const oKey = document.getElementById('bookOrigin')?.value || 'danang';
      const dKey = document.getElementById('bookDest')?.value || 'tphcm';
      syncWardSuggestions('origin', oKey, false);
      syncWardSuggestions('dest', dKey, false);
      updateAddressPreview();
    }
  } catch (_) {}
}

function buildFullAddress(hubKey, ward, street) {
  const hub = HUBS[hubKey] || HUBS.danang;
  const parts = [];
  if (street && street.trim()) parts.push(street.trim());
  if (ward && ward.trim()) parts.push(ward.trim());
  parts.push(hub.name);
  return parts.join(', ');
}

function updateAddressPreview() {
  const oKey = document.getElementById('bookOrigin')?.value || 'danang';
  const dKey = document.getElementById('bookDest')?.value || 'tphcm';
  const oWard = document.getElementById('bookOriginWard')?.value || '';
  const oStreet = document.getElementById('bookOriginStreet')?.value || '';
  const dWard = document.getElementById('bookDestWard')?.value || '';
  const dStreet = document.getElementById('bookDestStreet')?.value || '';
  const oPrev = document.getElementById('originFullAddressPreview');
  const dPrev = document.getElementById('destFullAddressPreview');
  if (oPrev) oPrev.textContent = "Địa chỉ lấy: " + buildFullAddress(oKey, oWard, oStreet);
  if (dPrev) dPrev.textContent = "Địa chỉ giao: " + buildFullAddress(dKey, dWard, dStreet);
}

function onProvinceChange(side) {
  const hubKey = side === 'origin'
    ? (document.getElementById('bookOrigin')?.value || 'danang')
    : (document.getElementById('bookDest')?.value || 'tphcm');
  syncWardSuggestions(side, hubKey, true);
  updateAddressPreview();
  recalculateBookingQuote();
}

function calcDistanceKm(originKey, destKey) {
  if (originKey === destKey) return 25;
  const a = (HUBS[originKey] || HUBS.danang).coords;
  const b = (HUBS[destKey] || HUBS.tphcm).coords;
  const R = 6371, dLat = (b[0] - a[0]) * Math.PI / 180, dLon = (b[1] - a[1]) * Math.PI / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return Math.max(30, Math.round(2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s)) * 1.25));
}

function calcTierPrice(tier, km, weight) {
  const validWeight = clampCargoWeight(weight, 3);
  return Math.round((tier.baseFee + (km * tier.ratePerKm) + (validWeight * 60000)) / 50000) * 50000;
}

async function fetchRoadRoute(waypoints) {
  if (!Array.isArray(waypoints) || waypoints.length < 2) return null;
  const key = waypoints.map(pt => `${pt[0].toFixed(4)},${pt[1].toFixed(4)}`).join(';');
  if (routeGeometryCache.has(key)) return routeGeometryCache.get(key);
  const coordStr = waypoints.map(pt => `${pt[1]},${pt[0]}`).join(';');
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) return null;
    const latLngs = route.geometry.coordinates.map(c => [c[1], c[0]]);
    const info = {
      latLngs,
      distanceKm: Math.max(1, Math.round(route.distance / 1000)),
      durationHours: Math.max(0.5, +(route.duration / 3600).toFixed(1))
    };
    routeGeometryCache.set(key, info);
    return info;
  } catch (_) {
    return null;
  }
}

function renderNavigation() {
  const role = getEffectiveRole();
  const menus = ROLE_MENUS[role];
  const banner = document.getElementById('topRoleBanner');
  document.getElementById('topBannerText').textContent = "TruckM4te · 34 Tỉnh/TP · Tối đa 3,5 tấn";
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
    <button onclick="switchTab('${m.id}')" class="flex items-center gap-2 p-3 rounded-xl text-left ${m.id === activeTabName ? 'bg-emerald-50 text-emerald-700' : 'hover:bg-slate-50'}">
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
      <button onclick="switchTab('${m.id}')" class="flex flex-col items-center justify-center py-1.5 rounded-xl ${m.id === activeTabName ? 'text-emerald-700 bg-emerald-50/80' : ''}">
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
    tip = `<b>AI Copilot gợi ý:</b> Hàng tươi sống nên chọn hạng <b>TruckM4te Đông Lạnh (-18°C)</b> cho hành trình ${km} km (tối đa 3,5 tấn).`;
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
  updateAddressPreview();
  const weightInput = document.getElementById('bookWeight');
  const rawVal = parseFloat(weightInput?.value);
  let weight = clampCargoWeight(rawVal, 3);
  if (!Number.isNaN(rawVal) && rawVal > MAX_CARGO_WEIGHT && weightInput) {
    weightInput.value = MAX_CARGO_WEIGHT;
    alert("Giới hạn tải trọng tối đa của TruckM4te là 3,5 tấn. Hệ thống đã tự điều chỉnh về 3,5 tấn.");
  }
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

async function renderBookingPreviewMap(originKey, destKey) {
  const mapEl = document.getElementById('bookingPreviewMap');
  if (!mapEl || typeof L === 'undefined') return;
  if (bookingMapInstance) { bookingMapInstance.remove(); bookingMapInstance = null; }
  const o = HUBS[originKey] || HUBS.danang;
  const d = HUBS[destKey] || HUBS.tphcm;
  const oFull = buildFullAddress(originKey, document.getElementById('bookOriginWard')?.value, document.getElementById('bookOriginStreet')?.value);
  const dFull = buildFullAddress(destKey, document.getElementById('bookDestWard')?.value, document.getElementById('bookDestStreet')?.value);
  const badgeEl = document.getElementById('bookingRouteMetaBadge');
  bookingMapInstance = L.map('bookingPreviewMap').setView(o.coords, 7);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(bookingMapInstance);
  L.circleMarker(o.coords, { radius: 8, fillColor: "#059669", color: "#fff", weight: 2, fillOpacity: 1 }).addTo(bookingMapInstance).bindPopup(`<b>Lấy hàng:</b> ${oFull}`);
  L.circleMarker(d.coords, { radius: 8, fillColor: "#ef4444", color: "#fff", weight: 2, fillOpacity: 1 }).addTo(bookingMapInstance).bindPopup(`<b>Giao hàng:</b> ${dFull}`);
  const road = await fetchRoadRoute([o.coords, d.coords]);
  if (!bookingMapInstance) return;
  const lineCoords = road ? road.latLngs : [o.coords, d.coords];
  L.polyline(lineCoords, { color: '#059669', weight: 4.5, opacity: 0.9 }).addTo(bookingMapInstance);
  if (badgeEl) {
    badgeEl.textContent = road
      ? `Tuyến đường bộ thực tế · ~${road.distanceKm} km (~${road.durationHours}h)`
      : `Lộ trình ${o.short} ➔ ${d.short}`;
  }
  if (originKey !== destKey) bookingMapInstance.fitBounds(L.latLngBounds(lineCoords), { padding: [30, 30] });
}

async function bookTruckNow() {
  if (!currentUser || currentUser.role !== 'shipper') return alert("Vui lòng đăng nhập tài khoản Chủ hàng để đặt xe!");
  const originKey = document.getElementById('bookOrigin').value;
  const destKey = document.getElementById('bookDest').value;
  if (originKey === destKey) return alert("Tỉnh/Thành phố lấy hàng và giao hàng không được trùng nhau!");
  const originWard = document.getElementById('bookOriginWard')?.value.trim() || "";
  const originStreet = document.getElementById('bookOriginStreet')?.value.trim() || "";
  const destWard = document.getElementById('bookDestWard')?.value.trim() || "";
  const destStreet = document.getElementById('bookDestStreet')?.value.trim() || "";
  const pickupAddress = buildFullAddress(originKey, originWard, originStreet);
  const deliveryAddress = buildFullAddress(destKey, destWard, destStreet);
  const rawWeight = parseFloat(document.getElementById('bookWeight').value);
  if (!Number.isNaN(rawWeight) && rawWeight > MAX_CARGO_WEIGHT) {
    return alert("Khối lượng hàng vượt quá giới hạn tối đa 3,5 tấn của hệ thống!");
  }
  const weight = clampCargoWeight(rawWeight, 3);
  document.getElementById('bookWeight').value = weight;
  const cargo = document.getElementById('bookCargo').value.trim() || "Hàng bách hóa";
  const km = calcDistanceKm(originKey, destKey);
  const tier = pricingConfig.tiers.find(t => t.id === selectedTierId) || pricingConfig.tiers[0];
  const price = calcTierPrice(tier, km, weight);
  const newCode = "TM-" + Math.floor(100 + Math.random() * 899);
  const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  bookingsDB.unshift(normalizeBookingRecord({
    code: newCode, shipperId: currentUser.id, shipper: currentUser.fullName,
    carrierId: null, carrier: "Đang chờ Nhà xe nhận chuyến...", plate: "Chưa ghép",
    originKey, destKey,
    originWard, originStreet, destWard, destStreet,
    pickupAddress, deliveryAddress,
    route: `${HUBS[originKey].short} ➔ ${HUBS[destKey].short}`,
    distanceKm: km, tierName: tier.name, cargo: `${weight} Tấn ${cargo}`,
    rawPrice: price, co2Saved: Math.round(km * 0.37), status: "pending", progress: 10,
    province: pickupAddress, location: "Đã phát đơn thật tới các Nhà xe đang Online",
    eta: "Đang chờ Nhà xe xác nhận", escrowStatus: "Chờ khớp tài xế",
    coords: { origin: HUBS[originKey].coords, current: HUBS[originKey].coords, dest: HUBS[destKey].coords },
    steps: [
      { time: nowStr, title: `Chủ hàng đặt xe giá cố định (${price.toLocaleString('vi-VN')}đ)`, desc: `Lấy: ${pickupAddress} · Giao: ${deliveryAddress}.`, done: true, current: true },
      { time: "Chờ", title: "Nhà xe nhận chuyến & Bốc hàng", desc: "Đơn đang hiển thị trên màn hình Nhà xe.", done: false },
      { time: "Chờ", title: `Giao hàng tại ${deliveryAddress} & e-POD`, desc: "Hoàn tất và tất toán Escrow.", done: false }
    ]
  }));
  selectedTrackingId = newCode;
  await saveDatabase();
  alert(`✅ Đặt xe thành công! Mã đơn: #${newCode}\nTải trọng: ${weight} tấn (tối đa 3,5 tấn)\nLấy: ${pickupAddress}\nGiao: ${deliveryAddress}`);
  switchTab('tracking');
}

// ==========================================
// 3. NHẬN CHUYẾN THẬT & CÀI ĐẶT TUYẾN CHIỀU VỀ (NHÀ XE)
// ==========================================
async function toggleDriverOnline(forcedState = null) {
  driverIsOnline = forcedState !== null ? Boolean(forcedState) : !driverIsOnline;
  if (currentUser && currentUser.role === 'carrier') {
    const u = usersDB.find(x => x.id === currentUser.id);
    if (u) {
      u.isOnline = driverIsOnline;
      currentUser.isOnline = driverIsOnline;
      localStorage.setItem('tm4_session_v3', JSON.stringify(currentUser));
      await saveDatabase();
    }
  }
  const dot = document.getElementById('driverOnlineDot');
  const lbl = document.getElementById('driverStatusLabel');
  const btn = document.getElementById('btnToggleOnline');
  if (dot) dot.className = driverIsOnline ? "w-3 h-3 rounded-full bg-emerald-400 animate-pulse" : "w-3 h-3 rounded-full bg-slate-500";
  if (lbl) lbl.textContent = driverIsOnline ? "Đang bật nhận chuyến (Online)" : "Đang tắt nhận chuyến (Offline)";
  if (btn) {
    btn.className = driverIsOnline ? "w-full md:w-auto px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs transition shrink-0" : "w-full md:w-auto px-5 py-3 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-200 font-extrabold text-xs transition shrink-0";
    btn.innerHTML = `<i class="fa-solid fa-power-off mr-1"></i> ${driverIsOnline ? 'Đang Online (Bấm để tắt)' : 'Đang Offline (Bấm để bật)'}`;
  }
  if (activeTabName === 'driver') renderDriverView();
  updateAiNotificationBadge();
}

async function updateCarrierReturnRoute() {
  if (!currentUser || currentUser.role !== 'carrier') return;
  const o = document.getElementById('driverRouteOrigin')?.value || 'danang';
  const d = document.getElementById('driverRouteDest')?.value || 'tphcm';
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
  const dHub = currentUser.destHub || 'tphcm';
  document.getElementById('driverVehicleInfo').innerHTML = `
    ${currentUser.fullName} · ${currentUser.extraInfo || 'Xe tải chiều về (≤ 3,5 tấn)'}
    <div class="mt-2.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 text-xs">
      <span class="text-slate-400 text-[11px]">Tuyến chiều về (34 Tỉnh/TP):</span>
      <div class="flex items-center gap-1.5">
        <select id="driverRouteOrigin" class="flex-1 sm:flex-initial bg-slate-800 text-white px-2.5 py-2 rounded-lg border border-slate-700 outline-none text-xs">
          ${Object.keys(HUBS).map(k => `<option value="${k}" ${k === oHub ? 'selected' : ''}>${HUBS[k].name}</option>`).join('')}
        </select>
        <span>➔</span>
        <select id="driverRouteDest" class="flex-1 sm:flex-initial bg-slate-800 text-white px-2.5 py-2 rounded-lg border border-slate-700 outline-none text-xs">
          ${Object.keys(HUBS).map(k => `<option value="${k}" ${k === dHub ? 'selected' : ''}>${HUBS[k].name}</option>`).join('')}
        </select>
      </div>
      <button onclick="updateCarrierReturnRoute()" class="w-full sm:w-auto px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-xs">Lưu tuyến</button>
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
      <div class="bg-emerald-50 border-2 border-emerald-500 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
        <div class="flex flex-wrap justify-between items-center gap-2">
          <span class="text-xs font-extrabold px-2.5 py-1 rounded-full bg-emerald-600 text-white">CHUYẾN ĐANG CHẠY #${activeJob.code}</span>
          <span class="text-sm font-black text-emerald-800">Thực nhận: ${netEarn.toLocaleString('vi-VN')} đ</span>
        </div>
        <div class="text-sm sm:text-base font-black text-slate-900">${activeJob.route} (${activeJob.distanceKm} km) · ${activeJob.cargo}</div>
        <div class="text-xs text-slate-700 space-y-0.5">
          <div>• Lấy tại: <b>${activeJob.pickupAddress || activeJob.route}</b></div>
          <div>• Giao tại: <b>${activeJob.deliveryAddress || activeJob.route}</b></div>
          <div>• Chủ hàng: <b>${activeJob.shipper}</b> · Hạng xe: <b>${activeJob.tierName}</b></div>
        </div>
        <div class="flex flex-wrap gap-2 pt-2">
          <button onclick="driverAdvanceJob('${activeJob.code}', '${nextStatus}')" class="flex-1 min-w-[180px] py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs">${nextBtnText}</button>
          <button onclick="openTripCommsModal('${activeJob.code}', false)" class="px-4 py-3 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold text-xs"><i class="fa-solid fa-comments mr-1"></i> Chat Chủ hàng</button>
          <button onclick="openTripCommsModal('${activeJob.code}', true)" class="px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs"><i class="fa-solid fa-phone-volume mr-1"></i> Gọi thoại</button>
          <button onclick="selectTracking('${activeJob.code}'); switchTab('tracking');" class="px-4 py-3 bg-white border border-slate-300 text-slate-700 rounded-xl font-bold text-xs">Mở bản đồ GPS</button>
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
      <div class="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
        <div>
          <div class="flex justify-between items-center mb-2"><span class="font-mono font-black text-xs text-emerald-700">#${job.code}</span><span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">${job.distanceKm} km</span></div>
          <h4 class="font-black text-slate-900 text-sm">${job.route}</h4>
          <p class="text-[11px] text-slate-600 mt-1"><b>Lấy:</b> ${job.pickupAddress || HUBS[job.originKey]?.name || ''}</p>
          <p class="text-[11px] text-slate-600 mt-0.5"><b>Giao:</b> ${job.deliveryAddress || HUBS[job.destKey]?.name || ''}</p>
          <p class="text-xs text-slate-500 mt-1.5">${job.cargo} · ${job.tierName}</p>
          <p class="text-[11px] text-slate-400 mt-1">Chủ hàng: <b>${job.shipper}</b></p>
          <div class="mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-100 flex justify-between items-center text-xs">
            <span class="text-slate-600">Thực nhận:</span>
            <b class="text-emerald-700 text-sm">${netEarn.toLocaleString('vi-VN')} đ</b>
          </div>
        </div>
        <button onclick="driverAcceptJob('${job.code}')" class="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-extrabold text-xs"><i class="fa-solid fa-check mr-1"></i> Nhận chuyến ngay</button>
      </div>
    `;
  }).join('');
}

async function driverAcceptJob(code, silent = false) {
  await syncFromCloud(false);
  if (!currentUser || currentUser.role !== 'carrier') {
    if (!silent) alert("Vui lòng đăng nhập tài khoản Nhà xe để nhận chuyến!");
    return { ok: false, message: "Bạn cần đăng nhập tài khoản Nhà xe để nhận chuyến." };
  }
  const job = bookingsDB.find(b => b.code.toUpperCase() === String(code).toUpperCase().replace('#', '') && b.status === 'pending');
  if (!job) {
    if (!silent) alert("Đơn này đã được nhà xe khác nhận hoặc không còn tồn tại!");
    return { ok: false, message: `Đơn #${code} đã có nhà xe nhận hoặc không tồn tại.` };
  }
  const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  job.status = 'driver_accepted'; job.carrierId = currentUser.id; job.carrier = currentUser.fullName;
  job.plate = currentUser.extraInfo || "Xe tải chiều về (≤ 3,5 tấn)"; job.progress = 25; job.escrowStatus = "Đang khóa quỹ Escrow";
  job.location = `Nhà xe ${currentUser.fullName} đã nhận chuyến`; job.eta = "Đang đến điểm lấy hàng";
  job.steps[0].current = false;
  job.steps[1] = { time: nowStr, title: `Nhà xe ${currentUser.fullName} đã nhận chuyến`, desc: `Phương tiện: ${job.plate}.`, done: true, current: true };
  await saveDatabase();
  if (activeTabName === 'driver') renderDriverView();
  updateAiNotificationBadge();
  if (!silent) alert(`✅ Bạn đã nhận thành công chuyến #${job.code}! Kênh Chat & Gọi thoại với Chủ hàng đã được mở.`);
  return { ok: true, job };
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
    job.progress = 100; job.coords.current = job.coords.dest; job.province = `Đã giao tại ${job.deliveryAddress || HUBS[job.destKey].name}`;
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
    <div onclick="selectTracking('${order.code}')" class="cursor-pointer p-3.5 sm:p-4 rounded-2xl border transition ${order.code === selectedTrackingId ? 'bg-emerald-50/70 border-emerald-500 shadow-sm' : 'bg-white border-slate-200 hover:border-emerald-300'}">
      <div class="flex justify-between items-center mb-1"><span class="font-mono font-black text-xs text-emerald-800">#${order.code}</span><span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${order.progress === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}">${order.progress === 100 ? 'Hoàn tất' : order.progress + '%'}</span></div>
      <p class="font-extrabold text-sm text-slate-900">${order.route}</p>
      <p class="text-[11px] font-semibold text-emerald-700 mt-1 truncate"><i class="fa-solid fa-location-dot mr-1"></i> ${order.pickupAddress || order.province}</p>
    </div>
  `).join('');
  const order = visible.find(o => o.code === selectedTrackingId) || visible[0];
  const stepsHtml = order.steps.map(st => `
    <div class="relative pl-6 pb-4 border-l-2 ${st.done ? 'border-emerald-500' : 'border-slate-200'} last:pb-0">
      <span class="absolute -left-[9px] top-0.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] ${st.current ? 'bg-emerald-600 text-white ring-4 ring-emerald-100' : (st.done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500')}">${st.done ? '<i class="fa-solid fa-check"></i>' : ''}</span>
      <div class="flex justify-between items-center gap-2"><h5 class="text-xs font-extrabold ${st.done ? 'text-slate-900' : 'text-slate-400'}">${st.title}</h5><span class="text-[11px] font-mono font-bold text-emerald-700 shrink-0">${st.time}</span></div>
      <p class="text-[11px] text-slate-500 mt-0.5">${st.desc}</p>
    </div>
  `).join('');
  const badge = role === 'admin'
    ? `<span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800"><i class="fa-solid fa-vault mr-1"></i>${order.escrowStatus}</span>`
    : `<span class="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">${order.progress === 100 ? 'Đã giao hàng' : (order.status === 'pending' ? 'Đang chờ Nhà xe' : 'Đang vận chuyển')}</span>`;
  detailEl.innerHTML = `
    <div class="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pb-3.5 border-b border-slate-100">
      <div><div class="flex flex-wrap items-center gap-2"><span class="font-mono font-black text-base text-emerald-700">#${order.code}</span>${badge}</div><h3 class="text-base sm:text-lg font-black text-slate-900 mt-1">${order.route} · ${order.cargo}</h3></div>
      <div class="flex flex-col sm:items-end gap-1.5">
        <span class="text-base font-black text-slate-900">${order.rawPrice.toLocaleString('vi-VN')} đ</span>
        ${renderCommsActionButtons(order)}
      </div>
    </div>
    <div class="grid sm:grid-cols-2 gap-2 text-xs">
      <div class="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200">
        <span class="text-[10px] font-extrabold uppercase text-emerald-700 block">Điểm lấy hàng</span>
        <b class="text-slate-900 break-words">${order.pickupAddress || HUBS[order.originKey]?.name || order.province}</b>
      </div>
      <div class="p-3 rounded-2xl bg-red-50/60 border border-red-200">
        <span class="text-[10px] font-extrabold uppercase text-red-600 block">Điểm giao hàng</span>
        <b class="text-slate-900 break-words">${order.deliveryAddress || HUBS[order.destKey]?.name || order.route}</b>
      </div>
    </div>
    <div class="space-y-2 relative z-0">
      <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl text-xs">
        <span class="font-bold text-slate-800"><i class="fa-solid fa-location-crosshairs text-emerald-600 mr-1"></i> ${order.province}</span>
        <span class="text-[11px] text-emerald-700 font-semibold">Nhà xe: <b>${order.carrier}</b></span>
      </div>
      <div id="liveOrderMap" class="map-frame w-full h-56 sm:h-72 rounded-2xl border border-slate-300 overflow-hidden"></div>
    </div>
    <div class="p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
      <div class="flex justify-between text-xs font-bold"><span class="text-emerald-700">${order.location}</span><span>${order.progress}%</span></div>
      <div class="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden"><div class="bg-emerald-600 h-full rounded-full" style="width:${order.progress}%"></div></div>
      <div class="flex justify-between text-[11px] text-slate-500"><span>Chủ hàng: <b>${order.shipper}</b></span><span>${order.eta}</span></div>
    </div>
    <div><h4 class="text-xs font-extrabold uppercase text-slate-500 mb-3">Tiến trình chuyến xe</h4><div class="ml-2">${stepsHtml}</div></div>
  `;
  setTimeout(() => initOrderMap(order), 80);
}

async function initOrderMap(order) {
  const mapEl = document.getElementById('liveOrderMap');
  if (!mapEl || typeof L === 'undefined') return;
  if (trackingMapInstance) { trackingMapInstance.remove(); trackingMapInstance = null; }
  trackingMapInstance = L.map('liveOrderMap').setView(order.coords.current, 8);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(trackingMapInstance);
  L.circleMarker(order.coords.origin, { radius: 7, fillColor: "#0f172a", color: "#fff", weight: 2, fillOpacity: 1 }).addTo(trackingMapInstance).bindPopup(`<b>Lấy hàng:</b> ${order.pickupAddress || 'Điểm lấy hàng'}`);
  L.circleMarker(order.coords.dest, { radius: 7, fillColor: "#dc2626", color: "#fff", weight: 2, fillOpacity: 1 }).addTo(trackingMapInstance).bindPopup(`<b>Giao hàng:</b> ${order.deliveryAddress || 'Điểm giao hàng'}`);
  const road = await fetchRoadRoute([order.coords.origin, order.coords.dest]);
  if (!trackingMapInstance) return;
  const fullPath = road ? road.latLngs : [order.coords.origin, order.coords.current, order.coords.dest];
  L.polyline(fullPath, { color: '#059669', weight: 4.5, opacity: 0.9 }).addTo(trackingMapInstance);
  const ic = L.divIcon({ className: 'truck-gps-marker', html: '<i class="fa-solid fa-truck text-xs"></i>', iconSize: [32, 32], iconAnchor: [16, 16] });
  L.marker(order.coords.current, { icon: ic }).addTo(trackingMapInstance).bindPopup(`<b>#${order.code}</b><br/>${order.province}`).openPopup();
  trackingMapInstance.fitBounds(L.latLngBounds(fullPath), { padding: [28, 28] });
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
    ? `<div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Chuyến đã nhận</span><div class="text-xl sm:text-2xl font-black text-slate-800 mt-1">${list.length} chuyến</div></div>
       <div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Thu nhập thực nhận</span><div class="text-xl sm:text-2xl font-black text-emerald-700 mt-1">${Math.round(totalValue * (1 - pricingConfig.platformFeePercent / 100)).toLocaleString('vi-VN')} đ</div></div>
       <div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">CO₂ đã cắt giảm</span><div class="text-xl sm:text-2xl font-black text-emerald-600 mt-1">${list.reduce((a, b) => a + (b.co2Saved || 0), 0)} kg</div></div>`
    : `<div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Tổng đơn đã đặt</span><div class="text-xl sm:text-2xl font-black text-slate-800 mt-1">${list.length} đơn</div></div>
       <div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Tổng cước phí</span><div class="text-xl sm:text-2xl font-black text-emerald-700 mt-1">${totalValue.toLocaleString('vi-VN')} đ</div></div>
       <div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Ước tính tiết kiệm</span><div class="text-xl sm:text-2xl font-black text-emerald-600 mt-1">${Math.round(totalValue * 0.3).toLocaleString('vi-VN')} đ</div></div>`;
  const tbody = document.getElementById('historyTableBody');
  tbody.innerHTML = list.length === 0 ? `<tr><td colspan="6" class="p-8 text-center text-slate-400">Chưa có chuyến hàng nào.</td></tr>` : list.map(b => `
    <tr>
      <td class="p-3 font-mono font-bold">#${b.code}</td>
      <td class="p-3">
        <div class="font-bold text-slate-900">${b.route} (${b.distanceKm} km)</div>
        <div class="text-[11px] text-slate-500">Lấy: ${b.pickupAddress || HUBS[b.originKey]?.name || ''}</div>
        <div class="text-[11px] text-slate-500">Giao: ${b.deliveryAddress || HUBS[b.destKey]?.name || ''}</div>
      </td>
      <td class="p-3"><div>${b.tierName}</div><div class="text-slate-400">${b.cargo}</div></td>
      <td class="p-3 font-bold text-emerald-700">${b.rawPrice.toLocaleString('vi-VN')} đ</td>
      <td class="p-3"><span class="px-2 py-0.5 rounded font-bold ${b.progress === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}">${b.progress === 100 ? 'Hoàn tất' : b.progress + '%'}</span></td>
      <td class="p-3 space-y-1.5">
        ${renderCommsActionButtons(b)}
        <div><button onclick="selectTracking('${b.code}'); switchTab('tracking');" class="text-emerald-700 font-bold underline">Xem GPS</button></div>
      </td>
    </tr>
  `).join('');
}

function renderFleetView() {
  const list = getVisibleBookingsForCurrentUser();
  const totalCo2 = list.reduce((a, b) => a + (b.co2Saved || 0), 0);
  const totalKm = list.reduce((a, b) => a + (b.distanceKm || 0), 0);
  document.getElementById('fleetEsgCards').innerHTML = `
    <div class="bg-gradient-to-br from-emerald-800 to-teal-900 text-white p-5 sm:p-6 rounded-3xl shadow-md"><span class="text-xs font-bold uppercase text-emerald-200">Lượng CO₂ cắt giảm</span><div class="text-2xl sm:text-3xl font-black mt-2">${totalCo2} <span class="text-base font-normal">kg CO₂</span></div><p class="text-xs text-emerald-100 mt-2">Tính trên ${list.length} chuyến ghép (≤ 3,5 tấn).</p></div>
    <div class="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm"><span class="text-xs font-bold uppercase text-slate-400">Km chạy rỗng lấp đầy</span><div class="text-2xl sm:text-3xl font-black text-slate-800 mt-2">${totalKm.toLocaleString('vi-VN')} km</div></div>
    <div class="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between"><div><span class="text-xs font-bold uppercase text-slate-400">Chứng nhận xanh GRI 305</span><p class="text-xs text-slate-600 mt-1">Xuất báo cáo ESG cho đối tác B2B.</p></div><button onclick="alert('Đang xuất báo cáo ESG (${totalCo2} kg CO2)...')" class="w-full bg-emerald-600 text-white py-3 rounded-xl text-xs font-bold hover:bg-emerald-700 mt-4"><i class="fa-solid fa-file-arrow-down mr-1"></i> Tải báo cáo ESG</button></div>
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
    <div class="bg-white p-4 sm:p-5 rounded-2xl border border-amber-200"><span class="text-xs text-slate-400 font-bold uppercase">Tiền đang giữ (Escrow)</span><div class="text-xl sm:text-2xl font-black text-amber-700 mt-1">${lockedSum.toLocaleString('vi-VN')} đ</div></div>
    <div class="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-200"><span class="text-xs text-slate-400 font-bold uppercase">Đã giải ngân e-POD</span><div class="text-xl sm:text-2xl font-black text-emerald-700 mt-1">${doneSum.toLocaleString('vi-VN')} đ</div></div>
    <div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200"><span class="text-xs text-slate-400 font-bold uppercase">Phí sàn (${pricingConfig.platformFeePercent}%)</span><div class="text-xl sm:text-2xl font-black text-slate-900 mt-1">+${feeTotal.toLocaleString('vi-VN')} đ</div></div>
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

async function adminSettleEscrow(code) {
  const b = bookingsDB.find(x => x.code.toUpperCase() === String(code).toUpperCase().replace('#', ''));
  if (!b) return false;
  b.progress = 100; b.status = 'completed'; b.coords.current = b.coords.dest; b.escrowStatus = "Đã giải ngân e-POD";
  await saveDatabase();
  if (activeTabName === 'escrow') renderAdminEscrowView();
  return true;
}

async function adminRefundEscrow(code) {
  if (!confirm(`Hoàn tiền ký quỹ #${code}?`)) return;
  const b = bookingsDB.find(x => x.code === code);
  if (!b) return;
  b.progress = 100; b.status = 'cancelled'; b.escrowStatus = "Đã hoàn tiền (Admin)";
  await saveDatabase();
  renderAdminEscrowView();
}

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
    <div onclick="switchTab('escrow')" class="cursor-pointer bg-amber-50 p-4 rounded-2xl border border-amber-200 hover:border-amber-400"><span class="text-[11px] text-amber-800 font-bold uppercase">Ví Escrow (Độc quyền)</span><div class="text-lg sm:text-xl font-black text-amber-900 mt-1">${totalEscrow.toLocaleString('vi-VN')} đ</div></div>
    <div class="bg-white p-4 rounded-2xl border border-slate-200"><span class="text-[11px] text-slate-400 font-bold uppercase">Phí sàn</span><div class="text-2xl font-black text-slate-900 mt-1">${pricingConfig.platformFeePercent}%</div></div>
  `;
  document.getElementById('adminBookingsBody').innerHTML = bookingsDB.length === 0 ? `<tr><td colspan="7" class="p-8 text-center text-slate-400">Chưa có chuyến đặt xe nào.</td></tr>` : bookingsDB.map(b => `
    <tr>
      <td class="p-3 font-mono font-bold">#${b.code}</td><td class="p-3 font-bold">${b.shipper}</td><td class="p-3">${b.carrier}</td>
      <td class="p-3">
        <div class="font-bold">${b.route} · ${b.cargo}</div>
        <div class="text-[11px] text-slate-500">Lấy: ${b.pickupAddress || ''}</div>
        <div class="text-[11px] text-slate-500">Giao: ${b.deliveryAddress || ''}</div>
      </td>
      <td class="p-3 font-bold text-emerald-700">${b.rawPrice.toLocaleString('vi-VN')} đ</td>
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
  if (!confirm("Đưa dữ liệu trên Cloud và máy về bộ data mẫu chuẩn (34 Tỉnh/TP · ≤ 3,5 tấn)?")) return;
  usersDB = JSON.parse(JSON.stringify(defaultUsersDB));
  bookingsDB = JSON.parse(JSON.stringify(defaultBookingsDB));
  tripChatsDB = {};
  tripCallsDB = {};
  await saveDatabase();
  localStorage.clear();
  location.reload();
}

function exportDatabaseJSON() {
  const a = document.createElement('a');
  a.href = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ usersDB, bookingsDB, pricingConfig, chatsDB: tripChatsDB, callsDB: tripCallsDB }, null, 2));
  a.download = "truckm4te_database.json";
  a.click();
}

// ==========================================
// 6. ĐĂNG NHẬP & ĐĂNG KÝ THẬT (HỖ TRỢ CAN THIỆP TỪ AI AGENT)
// ==========================================
function openAuthModal(mode, prefill = {}) {
  closeMobileMenu();
  document.getElementById('modalAuth').classList.remove('hidden');
  const isLogin = mode === 'login';
  document.getElementById('formLogin').classList.toggle('hidden', !isLogin);
  document.getElementById('formRegister').classList.toggle('hidden', isLogin);
  document.getElementById('tabBtnLogin').className = isLogin ? "py-2 rounded-lg bg-white text-emerald-700 shadow-sm" : "py-2 rounded-lg text-slate-500";
  document.getElementById('tabBtnRegister').className = !isLogin ? "py-2 rounded-lg bg-white text-emerald-700 shadow-sm" : "py-2 rounded-lg text-slate-500";
  document.getElementById('authModalTitle').textContent = isLogin ? "Đăng nhập TruckM4te" : "Đăng ký tài khoản mới";
  if (isLogin) {
    if (prefill.identifier) document.getElementById('loginIdentifier').value = prefill.identifier;
    if (prefill.password) document.getElementById('loginPassword').value = prefill.password;
  } else {
    if (prefill.role) document.getElementById('regRole').value = prefill.role;
    toggleRegisterFields();
    if (prefill.fullName) document.getElementById('regFullName').value = prefill.fullName;
    if (prefill.email) document.getElementById('regEmail').value = prefill.email;
    if (prefill.phone) document.getElementById('regPhone').value = prefill.phone;
    if (prefill.extraInfo) document.getElementById('regExtraInfo').value = prefill.extraInfo;
    if (prefill.password) document.getElementById('regPassword').value = prefill.password;
  }
}

function closeAuthModal() { document.getElementById('modalAuth').classList.add('hidden'); }

function toggleRegisterFields() {
  const isShipper = document.getElementById('regRole').value === 'shipper';
  document.getElementById('regNameLabel').textContent = isShipper ? "Tên Doanh nghiệp / Chủ hàng" : "Tên Nhà xe / Chủ phương tiện";
  document.getElementById('regExtraLabel').textContent = isShipper ? "Mã số thuế / Địa chỉ kho" : "Biển số xe & Tải trọng (≤ 3,5 tấn)";
}

async function executeDirectLogin(identifier, password) {
  await syncFromCloud(false);
  const id = String(identifier || '').trim().toLowerCase();
  const pw = String(password || '');
  const u = usersDB.find(x => (x.email.toLowerCase() === id || x.phone === id) && x.password === pw);
  if (!u) return { ok: false, reason: "Sai Email/SĐT hoặc Mật khẩu! Nếu chưa có tài khoản, bạn có thể nhờ mình đăng ký mới ngay." };
  if (u.status !== "Hoạt động") return { ok: false, reason: "Tài khoản đang bị khóa bởi Quản trị viên!" };
  loginSuccess(u);
  return { ok: true, user: u };
}

async function executeDirectRegister({ role = 'shipper', fullName, email, phone, extraInfo, password }) {
  await syncFromCloud(false);
  const cleanEmail = String(email || '').trim();
  if (!cleanEmail || !cleanEmail.includes('@')) return { ok: false, reason: "Email chưa hợp lệ." };
  if (usersDB.some(x => x.email.toLowerCase() === cleanEmail.toLowerCase())) {
    return { ok: false, reason: `Email ${cleanEmail} đã tồn tại trên hệ thống! Bạn có thể đăng nhập bằng email này.` };
  }
  const cleanPhone = String(phone || '').trim() || "0905000000";
  const cleanPass = String(password || '').trim();
  if (cleanPass.length < 6) return { ok: false, reason: "Mật khẩu cần tối thiểu 6 ký tự." };
  const validRole = role === 'carrier' ? 'carrier' : 'shipper';
  const u = {
    id: Date.now(),
    role: validRole,
    fullName: String(fullName || '').trim() || (validRole === 'shipper' ? "Chủ hàng mới" : "Nhà xe mới"),
    email: cleanEmail,
    phone: cleanPhone,
    extraInfo: String(extraInfo || '').trim() || (validRole === 'shipper' ? "Kho hàng đối tác" : "Xe tải chiều về ≤ 3,5 tấn"),
    password: cleanPass,
    status: "Hoạt động",
    isOnline: validRole === 'carrier',
    originHub: 'danang',
    destHub: 'tphcm'
  };
  usersDB.push(u);
  await saveDatabase();
  loginSuccess(u);
  return { ok: true, user: u };
}

async function submitLogin(e) {
  e.preventDefault();
  const res = await executeDirectLogin(
    document.getElementById('loginIdentifier').value,
    document.getElementById('loginPassword').value
  );
  if (!res.ok) return alert(res.reason);
  document.getElementById('formLogin').reset();
}

async function submitRegister(e) {
  e.preventDefault();
  const res = await executeDirectRegister({
    role: document.getElementById('regRole').value,
    fullName: document.getElementById('regFullName').value,
    email: document.getElementById('regEmail').value,
    phone: document.getElementById('regPhone').value,
    extraInfo: document.getElementById('regExtraInfo').value,
    password: document.getElementById('regPassword').value
  });
  if (!res.ok) return alert(res.reason);
  document.getElementById('formRegister').reset();
  alert(`Đăng ký thành công tài khoản ${res.user.role === 'shipper' ? 'Chủ hàng' : 'Nhà xe'}: ${res.user.fullName}!`);
}

function loginSuccess(user) {
  currentUser = user;
  localStorage.setItem('tm4_session_v3', JSON.stringify(user));
  closeAuthModal();
  updateAuthHeaderUI();
  goHomeByRole();
  refreshAiChatContext();
}

function logoutAccount() {
  currentUser = null;
  localStorage.removeItem('tm4_session_v3');
  closeTripCommsModal();
  updateAuthHeaderUI();
  switchTab('home');
  refreshAiChatContext();
}

function updateAuthHeaderUI() {
  const area = document.getElementById('authHeaderArea');
  if (currentUser) {
    const badge = currentUser.role === 'admin' ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-extrabold text-[10px]">ADMIN</span>` : (currentUser.role === 'shipper' ? `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[10px] hidden sm:inline">CHỦ HÀNG</span>` : `<span class="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-extrabold text-[10px] hidden sm:inline">NHÀ XE</span>`);
    area.innerHTML = `<div class="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200 text-xs">${badge}<span class="font-bold text-slate-800 max-w-[85px] sm:max-w-[140px] truncate">${currentUser.fullName}</span><button onclick="logoutAccount()" title="Đăng xuất" class="text-red-500 hover:text-red-700 p-1"><i class="fa-solid fa-right-from-bracket"></i></button></div>`;
  } else {
    area.innerHTML = `<button onclick="openAuthModal('login')" class="border border-emerald-300 text-emerald-700 hover:bg-emerald-50 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition">Đăng nhập</button><button onclick="openAuthModal('register')" class="bg-emerald-600 text-white hover:bg-emerald-700 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold transition">Đăng ký</button>`;
  }
}

// ==========================================
// 7. TRUCKM4TE AI COPILOT AGENT (ĐA LƯỢT · THỰC THI TÁC VỤ · GỢI Ý THÔNG MINH)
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
    const d = c.destHub || 'tphcm';
    return (o === originKey && d === destKey) || (o === destKey && d === originKey);
  });
}

function resetAiAgentTask() {
  aiAgentState.activeTask = null;
  aiAgentState.step = null;
  aiAgentState.draft = {};
  updateAiAgentStatusBar("Sẵn sàng nhận nhiệm vụ: đặt/gợi ý đơn, đăng nhập/đăng ký, điều phối");
}

function updateAiAgentStatusBar(text) {
  const el = document.getElementById('aiAgentStatusText');
  if (el) el.innerHTML = `<i class="fa-solid fa-sparkles text-emerald-600 mr-1"></i> ${text}`;
}

function openAiTaskMenu() {
  const role = getEffectiveRole();
  resetAiAgentTask();
  if (role === 'guest') {
    appendAiMessage('bot',
      `<b>Danh sách nhiệm vụ AI có thể thực hiện ngay cho bạn:</b><br/>
      1️⃣ <b>Hỗ trợ Đăng nhập / Đăng ký tự động:</b> Tạo tài khoản Chủ hàng hoặc Nhà xe ngay trong khung chat.<br/>
      2️⃣ <b>Tư vấn & Báo giá cước 34 Tỉnh/TP:</b> Tính cước tối ưu (≤ 3,5 tấn) & kiểm tra nhà xe Online.<br/>
      3️⃣ <b>Chuẩn bị sẵn đơn hàng:</b> Lên cấu hình chuyến xe để mở khóa đặt ngay sau khi đăng nhập.`,
      () => startInteractiveRegisterTask(),
      "Bắt đầu Đăng ký cùng AI"
    );
  } else if (role === 'shipper') {
    appendAiMessage('bot',
      `<b>Nhiệm vụ điều phối dành cho Chủ hàng (${currentUser.fullName}):</b><br/>
      • <b>Tạo & Phát đơn tự động:</b> VD <i>"Đặt 2.5 tấn hải sản từ Đà Nẵng đi Hà Nội"</i>.<br/>
      • <b>Gợi ý hạng xe & Nhà xe khớp tuyến:</b> Tìm nhà xe chiều về đang Online.<br/>
      • <b>Giám sát & Mở chat với tài xế:</b> Tra cứu tiến độ GPS hoặc kết nối nhà xe.`,
      () => startInteractiveBookingTask(),
      "Tạo đơn từng bước với AI"
    );
  } else if (role === 'carrier') {
    appendAiMessage('bot',
      `<b>Nhiệm vụ điều phối dành cho Nhà xe (${currentUser.fullName}):</b><br/>
      • <b>Gợi ý đơn lời nhất & khớp tuyến chiều về:</b> Lọc đơn thật, tính thu nhập sau phí sàn.<br/>
      • <b>Nhận chuyến trực tiếp bằng lệnh:</b> VD <i>"Nhận đơn #TM-801"</i>.<br/>
      • <b>Cập nhật tuyến chiều về & Bật/tắt Online:</b> VD <i>"Đổi tuyến chiều về Đà Nẵng đi Hà Nội"</i>.`,
      () => {
        const reply = buildSmartOrderSuggestionsForCarrier();
        appendAiMessage('bot', reply.html, reply.fn, reply.label);
      },
      "Gợi ý đơn tốt nhất ngay"
    );
  } else {
    appendAiMessage('bot',
      `<b>Nhiệm vụ Quản trị viên (${currentUser.fullName}):</b><br/>
      • <b>Kiểm toán & Giải ngân Ví Escrow:</b> VD <i>"Giải ngân đơn #TM-803"</i>.<br/>
      • <b>Thống kê toàn sàn & CO₂ ESG:</b> Báo cáo user, đơn hàng, dòng tiền.<br/>
      • <b>Giám sát GPS toàn hệ thống.</b>`,
      () => { toggleAiChat(); switchTab('escrow'); },
      "Mở sổ cái Ví Escrow"
    );
  }
}

function parseLogisticsText(rawText) {
  const val = rawText.toLowerCase();
  let weightNum = 3;
  let hasExplicitWeight = false;
  let weightCapped = false;
  const mTon = val.match(/(\d+(?:[.,]\d+)?)\s*(tấn|tan|t\b)/i);
  const mKg = val.match(/(\d+(?:[.,]\d+)?)\s*(kg|ký)/i);
  if (mTon) {
    hasExplicitWeight = true;
    const parsed = parseFloat(mTon[1].replace(',', '.'));
    if (parsed > MAX_CARGO_WEIGHT) weightCapped = true;
    weightNum = clampCargoWeight(parsed, 3);
  } else if (mKg) {
    hasExplicitWeight = true;
    const parsedTons = parseFloat(mKg[1].replace(',', '.')) / 1000;
    if (parsedTons > MAX_CARGO_WEIGHT) weightCapped = true;
    weightNum = clampCargoWeight(parsedTons, 1);
  }

  let tierId = 'bat';
  let hasExplicitTier = false;
  if (val.includes("kín") || val.includes("chống nước")) { tierId = 'kin'; hasExplicitTier = true; }
  else if (val.includes("lạnh") || val.includes("bảo ôn") || val.includes("hải sản") || val.includes("tươi") || val.includes("thịt") || val.includes("trái cây")) { tierId = 'lanh'; hasExplicitTier = true; }
  else if (val.includes("bạt") || val.includes("tiết kiệm")) { tierId = 'bat'; hasExplicitTier = true; }

  const hubMap = [
    { key: 'hanoi', keys: ['hà nội', 'ha noi', 'hn'] },
    { key: 'hue', keys: ['huế', 'hue'] },
    { key: 'quangninh', keys: ['quảng ninh', 'quang ninh', 'hạ long', 'móng cái'] },
    { key: 'caobang', keys: ['cao bằng', 'cao bang'] },
    { key: 'langson', keys: ['lạng sơn', 'lang son'] },
    { key: 'laichau', keys: ['lai châu', 'lai chau'] },
    { key: 'dienbien', keys: ['điện biên', 'dien bien'] },
    { key: 'sonla', keys: ['sơn la', 'son la', 'mộc châu'] },
    { key: 'thanhhoa', keys: ['thanh hóa', 'thanh hoa', 'sầm sơn'] },
    { key: 'nghean', keys: ['nghệ an', 'nghe an', 'vinh'] },
    { key: 'hatinh', keys: ['hà tĩnh', 'ha tinh'] },
    { key: 'tuyenquang', keys: ['tuyên quang', 'tuyen quang', 'hà giang', 'ha giang'] },
    { key: 'laocai', keys: ['lào cai', 'lao cai', 'yên bái', 'yen bai', 'sa pa'] },
    { key: 'thainguyen', keys: ['thái nguyên', 'thai nguyen', 'bắc kạn', 'bac kan'] },
    { key: 'phutho', keys: ['phú thọ', 'phu tho', 'vĩnh phúc', 'vinh phuc', 'hòa bình', 'hoa binh'] },
    { key: 'bacninh', keys: ['bắc ninh', 'bac ninh', 'bắc giang', 'bac giang'] },
    { key: 'hungyen', keys: ['hưng yên', 'hung yen', 'thái bình', 'thai binh'] },
    { key: 'haiphong', keys: ['hải phòng', 'hai phong', 'hải dương', 'hai duong'] },
    { key: 'ninhbinh', keys: ['ninh bình', 'ninh binh', 'nam định', 'nam dinh', 'hà nam', 'ha nam'] },
    { key: 'quangtri', keys: ['quảng trị', 'quang tri', 'quảng bình', 'quang binh', 'đồng hới'] },
    { key: 'danang', keys: ['đà nẵng', 'da nang', 'quảng nam', 'quang nam', 'hội an', 'tam kỳ', 'đn'] },
    { key: 'quangngai', keys: ['quảng ngãi', 'quang ngai', 'kon tum'] },
    { key: 'gialai', keys: ['gia lai', 'quy nhơn', 'quy nhon', 'bình định', 'binh dinh', 'pleiku', 'qn'] },
    { key: 'khanhhoa', keys: ['khánh hòa', 'khanh hoa', 'nha trang', 'ninh thuận', 'ninh thuan'] },
    { key: 'lamdong', keys: ['lâm đồng', 'lam dong', 'đà lạt', 'da lat', 'đắk nông', 'dak nong', 'bình thuận', 'binh thuan', 'phan thiết'] },
    { key: 'daklak', keys: ['đắk lắk', 'dak lak', 'buôn ma thuột', 'phú yên', 'phu yen', 'tuy hòa'] },
    { key: 'tphcm', keys: ['tp.hcm', 'tp hcm', 'hồ chí minh', 'ho chi minh', 'sài gòn', 'saigon', 'bình dương', 'binh duong', 'vũng tàu', 'vung tau', 'bà rịa'] },
    { key: 'dongnai', keys: ['đồng nai', 'dong nai', 'biên hòa', 'bình phước', 'binh phuoc'] },
    { key: 'tayninh', keys: ['tây ninh', 'tay ninh', 'long an'] },
    { key: 'dongthap', keys: ['đồng tháp', 'dong thap', 'tiền giang', 'tien giang', 'mỹ tho'] },
    { key: 'angiang', keys: ['an giang', 'kiên giang', 'kien giang', 'phú quốc', 'phu quoc', 'long xuyên'] },
    { key: 'vinhlong', keys: ['vĩnh long', 'vinh long', 'bến tre', 'ben tre', 'trà vinh', 'tra vinh'] },
    { key: 'cantho', keys: ['cần thơ', 'can tho', 'sóc trăng', 'soc trang', 'hậu giang', 'hau giang'] },
    { key: 'camau', keys: ['cà mau', 'ca mau', 'bạc liêu', 'bac lieu'] }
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
  const destKey = foundHubs[1]?.key || (originKey === 'tphcm' ? 'danang' : 'tphcm');

  let cargo = "Nông sản đóng bao";
  let hasExplicitCargo = false;
  const cargoMap = [
    { k: ["nông sản", "gạo", "lúa", "cà phê", "tiêu", "sắn", "ngô"], l: "Nông sản" },
    { k: ["trái cây", "sầu riêng", "hoa quả", "dưa hấu", "xoài"], l: "Trái cây tươi" },
    { k: ["hải sản", "thủy sản", "cá", "tôm", "mực", "thịt"], l: "Thủy hải sản" },
    { k: ["bao bì", "carton", "giấy", "nhựa", "pallet"], l: "Bao bì Carton" },
    { k: ["xi măng", "sắt", "thép", "gạch", "vlxd", "cát"], l: "Vật liệu xây dựng" },
    { k: ["gỗ", "nội thất", "ván ép"], l: "Gỗ & Nội thất" },
    { k: ["tiêu dùng", "nước ngọt", "bia", "sữa", "bánh kẹo", "tạp hóa"], l: "Hàng tiêu dùng" },
    { k: ["điện tử", "máy móc", "linh kiện", "thiết bị"], l: "Máy móc & Thiết bị" }
  ];
  for (const c of cargoMap) {
    if (c.k.some(w => val.includes(w))) {
      cargo = c.l;
      hasExplicitCargo = true;
      break;
    }
  }

  const km = calcDistanceKm(originKey, destKey);
  const tier = pricingConfig.tiers.find(t => t.id === tierId) || pricingConfig.tiers[0];
  const price = calcTierPrice(tier, km, weightNum);
  const marketPrice = Math.round((price / (1 - tier.discountPct / 100)) / 50000) * 50000;
  return {
    originKey, destKey, cargo, weightNum, weightCapped, tierId,
    tierName: tier.name, discountPct: tier.discountPct,
    km, price, marketPrice, co2Saved: Math.round(km * 0.37),
    foundHubCount: foundHubs.length,
    hasExplicitRoute: foundHubs.length >= 2,
    hasExplicitWeight,
    hasExplicitCargo,
    hasExplicitTier
  };
}

function applyBookingAI() {
  const txt = document.getElementById('bookingAiInput').value.trim();
  if (!txt) return;
  const p = parseLogisticsText(txt);
  document.getElementById('bookOrigin').value = p.originKey;
  document.getElementById('bookDest').value = p.destKey;
  syncWardSuggestions('origin', p.originKey, true);
  syncWardSuggestions('dest', p.destKey, true);
  document.getElementById('bookCargo').value = p.cargo;
  document.getElementById('bookWeight').value = p.weightNum;
  selectedTierId = p.tierId;
  recalculateBookingQuote();
}

function fillBookingFormFromCopilot(parsed) {
  if (!currentUser || currentUser.role !== 'shipper') {
    openAuthModal('login');
    return;
  }
  switchTab('booking');
  document.getElementById('bookOrigin').value = parsed.originKey;
  document.getElementById('bookDest').value = parsed.destKey;
  syncWardSuggestions('origin', parsed.originKey, true);
  syncWardSuggestions('dest', parsed.destKey, true);
  document.getElementById('bookCargo').value = parsed.cargo;
  document.getElementById('bookWeight').value = parsed.weightNum;
  selectedTierId = parsed.tierId;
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
  resetAiAgentTask();
  updateAiNotificationBadge();

  if (role === 'guest') {
    sub.textContent = "Agent AI · Hỗ trợ Đăng ký, Đăng nhập & Tư vấn";
    chips.innerHTML = `
      <button onclick="sendQuickChat('Đăng ký tài khoản mới')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">🔑 Đăng ký ngay</button>
      <button onclick="sendQuickChat('Đăng nhập tài khoản')" class="shrink-0 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-bold">🚪 Đăng nhập</button>
      <button onclick="sendQuickChat('Gợi ý báo giá từ Đà Nẵng đi TP.HCM 3 tấn')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">💵 Báo giá thử</button>
      <button onclick="sendQuickChat('Hiện có bao nhiêu nhà xe đang hoạt động?')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">🚛 Nhà xe Online</button>
    `;
    box.innerHTML = `<div class="p-3 rounded-2xl bg-white border border-slate-200 leading-relaxed">
      Xin chào! Tôi là <b>TruckM4te AI Copilot</b> — trợ lý thông minh có thể nhận nhiệm vụ trực tiếp:<br/>
      • <b>Hỗ trợ Đăng ký / Đăng nhập</b> ngay tại đây.<br/>
      • <b>Tư vấn & Báo giá</b> xe tải chiều về 34 Tỉnh/TP (tối đa <b>3,5 tấn</b>).<br/>
      Bạn muốn bắt đầu với việc gì?
    </div>`;
  } else if (role === 'admin') {
    sub.textContent = "AI Kiểm toán & Điều hành Toàn sàn";
    chips.innerHTML = `
      <button onclick="sendQuickChat('Báo cáo tổng quan Ví Escrow')" class="shrink-0 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-bold">💰 Quỹ Escrow</button>
      <button onclick="sendQuickChat('Gợi ý đơn cần xử lý trên sàn')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">⚡ Đơn cần duyệt</button>
      <button onclick="sendQuickChat('Thống kê toàn hệ thống')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">📈 Tổng quan</button>
    `;
    box.innerHTML = `<div class="p-3 rounded-2xl bg-white border border-amber-200 leading-relaxed">
      Xin chào Quản trị viên <b>${currentUser.fullName}</b>! Tôi đang kết nối trực tiếp <b>${usersDB.length} tài khoản</b>, <b>${bookingsDB.length} chuyến xe</b> và <b>Ví Escrow</b>. Bạn có thể yêu cầu thống kê hoặc ra lệnh giải ngân mã đơn bất kỳ.
    </div>`;
  } else if (role === 'carrier') {
    const onlineCount = getOnlineCarriers().length;
    const pendingCount = bookingsDB.filter(b => b.status === 'pending').length;
    sub.textContent = `AI Điều phối · ${onlineCount} nhà xe Online · ${pendingCount} đơn chờ`;
    chips.innerHTML = `
      <button onclick="sendQuickChat('Gợi ý đơn hàng phù hợp và thu nhập cao nhất')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">🎯 Gợi ý đơn ngon</button>
      <button onclick="sendQuickChat('Đặt tuyến chiều về của tôi từ Đà Nẵng đi TP.HCM')" class="shrink-0 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-bold">🧭 Đổi tuyến về</button>
      <button onclick="sendQuickChat('Tắt nhận chuyến tạm thời')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">🔌 Bật/Tắt Online</button>
    `;
    box.innerHTML = `<div class="p-3 rounded-2xl bg-white border border-slate-200 leading-relaxed">
      Chào Nhà xe <b>${currentUser.fullName}</b>! Tôi có thể <b>gợi ý đơn hàng phù hợp nhất</b> theo tuyến chiều về của bạn, <b>nhận chuyến trực tiếp bằng lệnh</b>, hoặc cập nhật trạng thái Online/Offline.
    </div>`;
  } else {
    const activeCarriersCount = getActiveCarriers().length;
    sub.textContent = `AI Đặt xe & Điều phối · ${activeCarriersCount} nhà xe trên sàn`;
    chips.innerHTML = `
      <button onclick="sendQuickChat('Tạo đơn đặt xe từng bước giúp tôi')" class="shrink-0 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">🤖 Đặt xe cùng AI</button>
      <button onclick="sendQuickChat('Gợi ý gói xe tốt nhất từ Đà Nẵng đi TP.HCM 3 tấn nông sản')" class="shrink-0 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 font-bold">💡 Gợi ý gói cước</button>
      <button onclick="sendQuickChat('Kiểm tra trạng thái các đơn hàng của tôi')" class="shrink-0 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-bold">📍 Đơn của tôi</button>
    `;
    box.innerHTML = `<div class="p-3 rounded-2xl bg-white border border-slate-200 leading-relaxed">
      Chào <b>${currentUser.fullName}</b>! Bạn có thể giao nhiệm vụ trực tiếp cho tôi như: <i>"Đặt 2 tấn trái cây từ Đà Nẵng đi Hà Nội"</i>, <i>"Gợi ý nhà xe đang Online"</i> hoặc <i>"Kiểm tra đơn của tôi"</i>.
    </div>`;
  }
}

function sendQuickChat(t) {
  document.getElementById('aiChatInput').value = t;
  handleAiChatSubmit(new Event('submit'));
}

function appendAiMessage(sender, html, actionFn = null, actionLabel = "Thực hiện ngay", secondaryFn = null, secondaryLabel = "") {
  const box = document.getElementById('aiChatMessages');
  const isUser = sender === 'user';
  const div = document.createElement('div');
  div.className = `flex flex-col ${isUser ? 'items-end' : 'items-start'}`;
  const bubble = document.createElement('div');
  bubble.className = `px-3.5 py-2.5 rounded-2xl max-w-[92%] leading-relaxed shadow-sm ${isUser ? 'bg-emerald-600 text-white rounded-br-sm' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'}`;
  bubble.innerHTML = html;
  div.appendChild(bubble);

  if (!isUser && (typeof actionFn === 'function' || typeof secondaryFn === 'function')) {
    const row = document.createElement('div');
    row.className = "mt-1.5 flex flex-wrap gap-1.5";
    if (typeof actionFn === 'function') {
      const btn = document.createElement('button');
      btn.className = "px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold shadow-sm transition flex items-center gap-1";
      btn.innerHTML = `<i class="fa-solid fa-bolt"></i> ${actionLabel}`;
      btn.onclick = actionFn;
      row.appendChild(btn);
    }
    if (typeof secondaryFn === 'function') {
      const btn2 = document.createElement('button');
      btn2.className = "px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-[11px] font-bold shadow-sm transition flex items-center gap-1";
      btn2.innerHTML = secondaryLabel;
      btn2.onclick = secondaryFn;
      row.appendChild(btn2);
    }
    div.appendChild(row);
  }
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function appendAiTypingIndicator() {
  const box = document.getElementById('aiChatMessages');
  const id = "ai-typing-" + Date.now();
  const div = document.createElement('div');
  div.id = id;
  div.className = "flex items-start";
  div.innerHTML = `<div class="px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-emerald-600 typing-dot"></span><span class="w-1.5 h-1.5 rounded-full bg-emerald-600 typing-dot"></span><span class="w-1.5 h-1.5 rounded-full bg-emerald-600 typing-dot"></span></div>`;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  return id;
}

function buildCarrierRosterSummary() {
  const allCarriers = usersDB.filter(u => u.role === 'carrier');
  const activeCarriers = getActiveCarriers();
  const onlineCarriers = getOnlineCarriers();
  const offlineCarriers = activeCarriers.filter(u => u.isOnline === false);
  const lockedCarriers = allCarriers.filter(u => u.status !== 'Hoạt động');
  const namesList = activeCarriers.length > 0
    ? activeCarriers.map(c => `• <b>${c.fullName}</b> (${c.extraInfo || 'Xe tải ≤ 3,5 tấn'}) — ${c.isOnline !== false ? '<span class="text-emerald-700 font-bold">Online</span>' : '<span class="text-slate-500">Offline</span>'} · Tuyến: <b>${(HUBS[c.originHub] || HUBS.danang).short} ➔ ${(HUBS[c.destHub] || HUBS.tphcm).short}</b>`).join('<br/>')
    : '• Hiện chưa có tài khoản Nhà xe nào đăng ký trên hệ thống.';
  return `Dữ liệu trực tiếp trên <b>TruckM4te</b>:<br/>• Tổng nhà xe đã đăng ký: <b>${allCarriers.length}</b><br/>• Đang hoạt động: <b>${activeCarriers.length}</b> (<b>${onlineCarriers.length} Online</b> · <b>${offlineCarriers.length} Offline</b>${lockedCarriers.length > 0 ? ` · ${lockedCarriers.length} đã khóa` : ''})<br/>${namesList}`;
}

async function createBookingFromCopilot(parsed) {
  if (!currentUser) {
    aiAgentState.draft.pendingBooking = parsed;
    appendAiMessage('bot',
      `Tôi đã lưu cấu hình chuyến <b>${parsed.weightNum} tấn ${parsed.cargo}</b> (${HUBS[parsed.originKey].short} ➔ ${HUBS[parsed.destKey].short}). Hãy <b>Đăng nhập</b> hoặc <b>Đăng ký</b> tài khoản Chủ hàng để tôi tự động phát đơn này ngay!`,
      () => startInteractiveLoginTask(),
      "Đăng nhập ngay",
      () => startInteractiveRegisterTask('shipper'),
      "Đăng ký Chủ hàng"
    );
    return;
  }
  if (currentUser.role !== 'shipper') {
    alert("Chỉ tài khoản Chủ hàng mới có thể tạo đơn đặt xe. Bạn có thể chuyển sang tab Nhận chuyến để nhận đơn!");
    return;
  }
  const oHub = HUBS[parsed.originKey] || HUBS.danang;
  const dHub = HUBS[parsed.destKey] || HUBS.tphcm;
  const oWard = parsed.originWard || oHub.wards[0] || "";
  const dWard = parsed.destWard || dHub.wards[0] || "";
  const pickupAddress = buildFullAddress(parsed.originKey, oWard, parsed.originStreet || "");
  const deliveryAddress = buildFullAddress(parsed.destKey, dWard, parsed.destStreet || "");
  const newCode = "TM-" + Math.floor(100 + Math.random() * 899);
  const nowStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  bookingsDB.unshift(normalizeBookingRecord({
    code: newCode, shipperId: currentUser.id, shipper: currentUser.fullName,
    carrierId: null, carrier: "Đang chờ Nhà xe nhận chuyến...", plate: "Chưa ghép",
    originKey: parsed.originKey, destKey: parsed.destKey,
    originWard: oWard, originStreet: parsed.originStreet || "", destWard: dWard, destStreet: parsed.destStreet || "",
    pickupAddress, deliveryAddress,
    route: `${oHub.short} ➔ ${dHub.short}`,
    distanceKm: parsed.km, tierName: parsed.tierName,
    cargo: `${parsed.weightNum} Tấn ${parsed.cargo}`,
    rawPrice: parsed.price, co2Saved: parsed.co2Saved, status: "pending", progress: 10,
    province: pickupAddress, location: "Đã phát đơn thật tới các Nhà xe đang Online",
    eta: "Đang chờ Nhà xe xác nhận", escrowStatus: "Chờ khớp tài xế",
    coords: { origin: oHub.coords, current: oHub.coords, dest: dHub.coords },
    steps: [
      { time: nowStr, title: `Chủ hàng đặt xe qua AI Copilot (${parsed.price.toLocaleString('vi-VN')}đ)`, desc: `Lấy: ${pickupAddress} · Giao: ${deliveryAddress}.`, done: true, current: true },
      { time: "Chờ", title: "Nhà xe nhận chuyến & Bốc hàng", desc: "Đơn đang hiển thị trên màn hình Nhà xe.", done: false },
      { time: "Chờ", title: `Giao hàng tại ${deliveryAddress} & e-POD`, desc: "Hoàn tất và tất toán Escrow.", done: false }
    ]
  }));
  selectedTrackingId = newCode;
  resetAiAgentTask();
  await saveDatabase();
  appendAiMessage('bot', `✅ Đã tạo đơn hàng thật <b>#${newCode}</b> (${parsed.weightNum} tấn ${parsed.cargo}, tuyến <b>${oHub.short} ➔ ${dHub.short}</b>, giá <b>${parsed.price.toLocaleString('vi-VN')} đ</b>) và phát tới các Nhà xe đang Online!`, () => {
    toggleAiChat();
    switchTab('tracking');
  }, "Xem bản đồ GPS đơn #" + newCode);
}

async function setCarrierRouteFromText(rawText) {
  if (!currentUser || currentUser.role !== 'carrier') return false;
  const p = parseLogisticsText(rawText);
  if (!p.hasExplicitRoute || p.originKey === p.destKey) return false;
  const u = usersDB.find(x => x.id === currentUser.id);
  if (u) {
    u.originHub = p.originKey;
    u.destHub = p.destKey;
    currentUser.originHub = p.originKey;
    currentUser.destHub = p.destKey;
    localStorage.setItem('tm4_session_v3', JSON.stringify(currentUser));
    await saveDatabase();
    if (activeTabName === 'driver') renderDriverView();
    return true;
  }
  return false;
}

// --- LUỒNG NHIỆM VỤ TƯƠNG TÁC TỪNG BƯỚC (ĐĂNG KÝ / ĐĂNG NHẬP / ĐẶT ĐƠN) ---
function startInteractiveRegisterTask(defaultRole = null) {
  aiAgentState.activeTask = 'register';
  aiAgentState.draft = {};
  if (defaultRole) {
    aiAgentState.draft.role = defaultRole;
    aiAgentState.step = 'fullName';
    updateAiAgentStatusBar("Nhiệm vụ: Đăng ký tài khoản (Bước 2/5)");
    appendAiMessage('bot',
      `Tuyệt vời! Bạn đang đăng ký vai trò <b>${defaultRole === 'carrier' ? 'Nhà xe (Carrier)' : 'Chủ hàng (Shipper)'}</b>.<br/>Hãy nhập <b>Tên doanh nghiệp / Tên Nhà xe</b> của bạn (hoặc gõ <i>"hủy"</i> để thoát):`,
      () => { toggleAiChat(); openAuthModal('register', { role: defaultRole }); },
      "Mở form truyền thống"
    );
  } else {
    aiAgentState.step = 'role';
    updateAiAgentStatusBar("Nhiệm vụ: Đăng ký tài khoản (Bước 1/5)");
    appendAiMessage('bot',
      `Tôi sẽ hỗ trợ bạn tạo tài khoản ngay tại đây! Bạn muốn đăng ký làm <b>Chủ hàng (gửi hàng)</b> hay <b>Nhà xe (nhận chuyến)</b>?`,
      () => sendQuickChat('Tôi là Chủ hàng'),
      "📦 Chủ hàng",
      () => sendQuickChat('Tôi là Nhà xe'),
      "🚛 Nhà xe"
    );
  }
}

function startInteractiveLoginTask() {
  aiAgentState.activeTask = 'login';
  aiAgentState.step = 'identifier';
  aiAgentState.draft = {};
  updateAiAgentStatusBar("Nhiệm vụ: Đăng nhập hệ thống (Bước 1/2)");
  appendAiMessage('bot',
    `Tôi sẽ giúp bạn đăng nhập nhanh! Vui lòng nhập <b>Email hoặc Số điện thoại</b> tài khoản của bạn (gõ <i>"hủy"</i> nếu muốn dừng):`,
    () => { toggleAiChat(); openAuthModal('login'); },
    "Mở cửa sổ Đăng nhập"
  );
}

function startInteractiveBookingTask() {
  aiAgentState.activeTask = 'booking';
  aiAgentState.step = 'route';
  aiAgentState.draft = {};
  updateAiAgentStatusBar("Nhiệm vụ: Tạo đơn đặt xe (Bước 1/3)");
  appendAiMessage('bot',
    `Bắt đầu nhiệm vụ tạo đơn đặt xe! Bạn muốn gửi hàng <b>từ Tỉnh/TP nào đến Tỉnh/TP nào</b>? (VD: <i>"Từ Đà Nẵng đi Hà Nội"</i>)`,
    () => { toggleAiChat(); switchTab('booking'); },
    "Mở trang Đặt xe"
  );
}

function buildSmartOrderSuggestionsForCarrier() {
  const pending = bookingsDB.filter(b => b.status === 'pending');
  if (pending.length === 0) {
    return {
      html: `Hiện trên sàn chưa có đơn mới đang chờ nhận. Bạn nên giữ trạng thái <b>Online</b> và cài đặt đúng <b>tuyến chiều về</b> để nhận thông báo ngay khi Chủ hàng phát đơn.`,
      fn: () => { toggleAiChat(); switchTab('driver'); },
      label: "Mở Trung tâm Nhận chuyến"
    };
  }
  const myOrigin = currentUser?.originHub || 'danang';
  const myDest = currentUser?.destHub || 'tphcm';
  const scored = pending.map(job => {
    const netEarn = Math.round(job.rawPrice * (1 - pricingConfig.platformFeePercent / 100));
    const exactMatch = (job.originKey === myOrigin && job.destKey === myDest) || (job.originKey === myDest && job.destKey === myOrigin);
    const partialMatch = job.originKey === myOrigin || job.destKey === myDest;
    const score = (exactMatch ? 10000000 : (partialMatch ? 3000000 : 0)) + netEarn;
    return { job, netEarn, exactMatch, partialMatch, score };
  }).sort((a, b) => b.score - a.score);

  const top = scored[0];
  aiAgentState.lastSuggestedOrderCode = top.job.code;
  const rowsHtml = scored.slice(0, 3).map((item, idx) => {
    const tag = item.exactMatch
      ? `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">Khớp 100% tuyến về</span>`
      : (item.partialMatch ? `<span class="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-bold text-[10px]">Cùng cung đường</span>` : '');
    return `${idx + 1}. <b>#${item.job.code}</b> (${item.job.route}, ${item.job.distanceKm} km) ${tag}<br/>   • Hàng: ${item.job.cargo} · Thực nhận: <b class="text-emerald-700">${item.netEarn.toLocaleString('vi-VN')} đ</b>`;
  }).join('<br/>');

  return {
    html: `<b>Gợi ý đơn tối ưu nhất cho ${currentUser?.fullName || 'bạn'}</b> (Tuyến cài đặt: <b>${HUBS[myOrigin].short} ➔ ${HUBS[myDest].short}</b>):<br/>${rowsHtml}<br/><span class="text-[11px] text-slate-500">Bạn có thể bấm nút bên dưới hoặc nhắn <i>"Nhận đơn #${top.job.code}"</i> để chốt chuyến ngay!</span>`,
    fn: async () => {
      const res = await driverAcceptJob(top.job.code, true);
      if (res.ok) {
        appendAiMessage('bot', `✅ Đã nhận thành công chuyến <b>#${top.job.code}</b> (${top.job.route})! Kênh Chat & Gọi thoại với Chủ hàng <b>${top.job.shipper}</b> đã sẵn sàng.`, () => {
          toggleAiChat();
          switchTab('driver');
        }, "Quản lý chuyến đang chạy");
      } else {
        appendAiMessage('bot', `⚠️ ${res.message}`);
      }
    },
    label: `Nhận ngay đơn #${top.job.code} (${top.netEarn.toLocaleString('vi-VN')}đ)`,
    secondaryFn: () => { toggleAiChat(); switchTab('driver'); },
    secondaryLabel: "Xem tất cả đơn"
  };
}

async function handleStatefulAgentTask(rawText) {
  const q = rawText.toLowerCase().trim();
  if (q === 'hủy' || q === 'huy' || q === 'dừng' || q === 'thoát' || q === 'cancel') {
    resetAiAgentTask();
    return { html: `Đã hủy tác vụ hiện tại. Tôi luôn sẵn sàng khi bạn cần đặt đơn, gợi ý tuyến hoặc hỗ trợ tài khoản!` };
  }

  // --- TASK 1: ĐĂNG KÝ TỪNG BƯỚC ---
  if (aiAgentState.activeTask === 'register') {
    const d = aiAgentState.draft;
    if (aiAgentState.step === 'role') {
      if (q.includes('nhà xe') || q.includes('tài xế') || q.includes('carrier') || q.includes('xe')) d.role = 'carrier';
      else if (q.includes('chủ hàng') || q.includes('shipper') || q.includes('gửi')) d.role = 'shipper';
      else return { html: `Bạn vui lòng chọn rõ vai trò: <b>Chủ hàng</b> hay <b>Nhà xe</b>?` };
      aiAgentState.step = 'fullName';
      updateAiAgentStatusBar("Đăng ký tài khoản (Bước 2/5: Tên)");
      return { html: `Đã chọn vai trò <b>${d.role === 'carrier' ? 'Nhà xe' : 'Chủ hàng'}</b>.<br/>Bước 2/5: Nhập <b>Tên Doanh nghiệp / Tên Nhà xe</b> của bạn:` };
    }
    if (aiAgentState.step === 'fullName') {
      d.fullName = rawText.trim();
      aiAgentState.step = 'email';
      updateAiAgentStatusBar("Đăng ký tài khoản (Bước 3/5: Email)");
      return { html: `Chào <b>${d.fullName}</b>! Bước 3/5: Nhập <b>Email</b> dùng để đăng nhập:` };
    }
    if (aiAgentState.step === 'email') {
      const email = rawText.trim();
      if (!email.includes('@')) return { html: `Email chưa đúng định dạng (VD: <i>ten@congty.vn</i>). Vui lòng nhập lại:` };
      if (usersDB.some(x => x.email.toLowerCase() === email.toLowerCase())) {
        resetAiAgentTask();
        return {
          html: `Email <b>${email}</b> đã được đăng ký trước đó! Bạn có muốn chuyển sang <b>Đăng nhập</b> bằng email này không?`,
          fn: () => {
            aiAgentState.activeTask = 'login';
            aiAgentState.step = 'password';
            aiAgentState.draft = { identifier: email };
            appendAiMessage('bot', `Hãy nhập <b>Mật khẩu</b> cho tài khoản <b>${email}</b>:`);
          },
          label: "Nhập mật khẩu đăng nhập"
        };
      }
      d.email = email;
      aiAgentState.step = 'phone';
      updateAiAgentStatusBar("Đăng ký tài khoản (Bước 4/5: SĐT & Thông tin)");
      return {
        html: `Bước 4/5: Nhập <b>Số điện thoại</b> của bạn (có thể kèm ${d.role === 'carrier' ? 'biển số xe' : 'địa chỉ kho'}, VD: <i>0905123456 - 43C-123.45</i>):`
      };
    }
    if (aiAgentState.step === 'phone') {
      const phoneMatch = rawText.match(/(0\d{8,10})/);
      d.phone = phoneMatch ? phoneMatch[1] : rawText.trim();
      const rest = rawText.replace(d.phone, '').replace(/^[\s\-–,]+/, '').trim();
      d.extraInfo = rest || (d.role === 'carrier' ? 'Xe tải chiều về ≤ 3,5 tấn' : 'Kho hàng đối tác');
      aiAgentState.step = 'password';
      updateAiAgentStatusBar("Đăng ký tài khoản (Bước 5/5: Mật khẩu)");
      return { html: `Bước cuối (5/5): Nhập <b>Mật khẩu</b> cho tài khoản (tối thiểu 6 ký tự):` };
    }
    if (aiAgentState.step === 'password') {
      const pw = rawText.trim();
      if (pw.length < 6) return { html: `Mật khẩu cần tối thiểu <b>6 ký tự</b>. Vui lòng nhập lại:` };
      d.password = pw;
      const pendingOrder = aiAgentState.draft.pendingBooking;
      const res = await executeDirectRegister(d);
      resetAiAgentTask();
      if (!res.ok) return { html: `⚠️ Không thể đăng ký: ${res.reason}` };
      if (pendingOrder && res.user.role === 'shipper') {
        return {
          html: `🎉 Chúc mừng <b>${res.user.fullName}</b> đã đăng ký & đăng nhập thành công! Bạn có muốn tôi tạo luôn đơn <b>${pendingOrder.weightNum} tấn ${pendingOrder.cargo}</b> (${HUBS[pendingOrder.originKey].short} ➔ ${HUBS[pendingOrder.destKey].short}) đã hỏi trước đó không?`,
          fn: async () => { await createBookingFromCopilot(pendingOrder); },
          label: "Phát đơn ngay bây giờ"
        };
      }
      return {
        html: `🎉 Đăng ký & Đăng nhập tự động thành công! Chào mừng <b>${res.user.fullName}</b> (${res.user.role === 'carrier' ? 'Nhà xe' : 'Chủ hàng'}) gia nhập <b>TruckM4te</b>.`,
        fn: () => { toggleAiChat(); goHomeByRole(); },
        label: "Bắt đầu sử dụng ngay"
      };
    }
  }

  // --- TASK 2: ĐĂNG NHẬP TỪNG BƯỚC ---
  if (aiAgentState.activeTask === 'login') {
    const d = aiAgentState.draft;
    if (aiAgentState.step === 'identifier') {
      d.identifier = rawText.trim();
      aiAgentState.step = 'password';
      updateAiAgentStatusBar("Đăng nhập hệ thống (Bước 2/2: Mật khẩu)");
      return { html: `Đã nhận tài khoản <b>${d.identifier}</b>. Vui lòng nhập <b>Mật khẩu</b>:` };
    }
    if (aiAgentState.step === 'password') {
      const res = await executeDirectLogin(d.identifier, rawText.trim());
      resetAiAgentTask();
      if (!res.ok) {
        return {
          html: `⚠️ ${res.reason}`,
          fn: () => startInteractiveLoginTask(),
          label: "Thử đăng nhập lại",
          secondaryFn: () => startInteractiveRegisterTask(),
          secondaryLabel: "Đăng ký tài khoản mới"
        };
      }
      return {
        html: `✅ Đăng nhập thành công! Xin chào <b>${res.user.fullName}</b>. Tôi đã mở sẵn không gian làm việc phù hợp với vai trò của bạn.`
      };
    }
  }

  // --- TASK 3: ĐẶT ĐƠN TỪNG BƯỚC ---
  if (aiAgentState.activeTask === 'booking') {
    const d = aiAgentState.draft;
    if (aiAgentState.step === 'route') {
      const p = parseLogisticsText(rawText);
      if (!p.hasExplicitRoute || p.originKey === p.destKey) {
        return { html: `Bạn hãy nêu rõ <b>2 Tỉnh/TP khác nhau</b> (VD: <i>"Từ Đà Nẵng đi TP.HCM"</i> hoặc <i>"Hà Nội vào Cần Thơ"</i>):` };
      }
      d.originKey = p.originKey;
      d.destKey = p.destKey;
      if (p.hasExplicitCargo) d.cargo = p.cargo;
      if (p.hasExplicitWeight) d.weightNum = p.weightNum;
      if (p.hasExplicitTier) d.tierId = p.tierId;

      if (d.cargo && d.weightNum) {
        const finalParsed = parseLogisticsText(`${d.weightNum} tấn ${d.cargo} từ ${HUBS[d.originKey].name} đi ${HUBS[d.destKey].name} ${d.tierId === 'lanh' ? 'đông lạnh' : (d.tierId === 'kin' ? 'thùng kín' : '')}`);
        resetAiAgentTask();
        return buildQuoteAndActionResponse(finalParsed);
      }
      aiAgentState.step = 'cargo_weight';
      updateAiAgentStatusBar("Tạo đơn đặt xe (Bước 2/2: Hàng & Tải trọng)");
      return {
        html: `Đã chốt tuyến <b>${HUBS[d.originKey].short} ➔ ${HUBS[d.destKey].short}</b> (~${p.km} km).<br/>Bạn gửi <b>loại hàng gì và bao nhiêu tấn</b>? (Tối đa <b>3,5 tấn</b>, VD: <i>"2.5 tấn hải sản"</i> hoặc <i>"3 tấn nông sản"</i>)`
      };
    }
    if (aiAgentState.step === 'cargo_weight') {
      const p = parseLogisticsText(rawText);
      const comboText = `${p.weightNum} tấn ${p.hasExplicitCargo ? p.cargo : rawText.trim()} từ ${HUBS[d.originKey].name} đi ${HUBS[d.destKey].name}`;
      const finalParsed = parseLogisticsText(comboText);
      if (!p.hasExplicitCargo) finalParsed.cargo = rawText.replace(/(\d+(?:[.,]\d+)?)\s*(tấn|tan|kg|ký)/gi, '').trim() || "Hàng hóa tổng hợp";
      resetAiAgentTask();
      return buildQuoteAndActionResponse(finalParsed);
    }
  }

  return null;
}

function buildQuoteAndActionResponse(p) {
  const role = getEffectiveRole();
  lastCopilotParsed = p;
  const oName = HUBS[p.originKey].short;
  const dName = HUBS[p.destKey].short;
  const matchedCarriers = getMatchingOnlineCarriers(p.originKey, p.destKey);
  const capNote = p.weightCapped ? `<br/><span class="text-amber-700 font-semibold">⚠️ Giới hạn tải trọng tối đa là 3,5 tấn — đã tự động quy về 3,5 tấn.</span>` : '';
  const carrierNote = matchedCarriers.length > 0
    ? `<br/>• Nhà xe Online khớp tuyến: <b>${matchedCarriers.map(c => c.fullName).join(', ')}</b>`
    : `<br/>• Trạng thái sàn: <b>${getOnlineCarriers().length} nhà xe Online</b> sẵn sàng tiếp nhận đơn.`;

  const html = `<b>Phương án tối ưu cho ${p.weightNum} tấn ${p.cargo}</b> · <b>${oName} ➔ ${dName}</b> (~${p.km} km):<br/>
    • Hạng xe đề xuất: <b>${p.tierName}</b> (-${p.discountPct}%)<br/>
    • Giá niêm yết: <b class="text-emerald-700">${p.price.toLocaleString('vi-VN')} đ</b> <span class="line-through text-slate-400">${p.marketPrice.toLocaleString('vi-VN')} đ</span><br/>
    • Giảm phát thải: <b>${p.co2Saved} kg CO₂</b>${carrierNote}${capNote}`;

  if (role === 'shipper') {
    return {
      html,
      fn: async () => { await createBookingFromCopilot(p); },
      label: "Phát đơn ngay tới Nhà xe",
      secondaryFn: () => { toggleAiChat(); fillBookingFormFromCopilot(p); },
      secondaryLabel: "Điền vào form Đặt xe"
    };
  }
  if (role === 'guest') {
    aiAgentState.draft.pendingBooking = p;
    return {
      html,
      fn: () => startInteractiveRegisterTask('shipper'),
      label: "Đăng ký Chủ hàng để đặt",
      secondaryFn: () => startInteractiveLoginTask(),
      secondaryLabel: "Đăng nhập ngay"
    };
  }
  return {
    html,
    fn: () => { toggleAiChat(); switchTab('driver'); },
    label: "Mở bảng Nhận chuyến"
  };
}

async function generateAiCopilotReply(rawText) {
  const q = rawText.toLowerCase().trim();
  const role = getEffectiveRole();

  // 1. Nếu đang trong một nhiệm vụ nhiều bước (đăng ký / đăng nhập / đặt đơn)
  if (aiAgentState.activeTask) {
    const taskRes = await handleStatefulAgentTask(rawText);
    if (taskRes) return taskRes;
  }

  // 2. Xử lý chào hỏi & giao tiếp tự nhiên (khắc phục hoàn toàn lỗi gõ "hi" ra báo giá!)
  const cleanGreeting = q.replace(/[!.,?~]+/g, '').trim();
  const greetingWords = ['hi', 'hello', 'hey', 'alo', 'xin chào', 'chào', 'chào bạn', 'chào ai', 'chào bot', 'good morning', 'good afternoon', 'good evening', 'có ai không', 'giúp tôi', 'help'];
  if (greetingWords.includes(cleanGreeting) || /^(xin\s+)?chào(\s+bạn|\s+ad|\s+copilot|\s+ai)?$/i.test(cleanGreeting)) {
    const nameStr = currentUser ? ` <b>${currentUser.fullName}</b>` : '';
    if (role === 'guest') {
      return {
        html: `Chào${nameStr}! Tôi là <b>TruckM4te AI Copilot</b> — trợ lý điều phối vận tải chiều về (34 Tỉnh/TP, tải trọng tối đa <b>3,5 tấn</b>).<br/>Tôi có thể giúp bạn <b>đăng ký tài khoản</b>, <b>đăng nhập nhanh</b>, hoặc <b>tư vấn giá cước & gợi ý xe</b> ngay bây giờ!`,
        fn: () => startInteractiveRegisterTask(),
        label: "Đăng ký tài khoản mới",
        secondaryFn: () => startInteractiveLoginTask(),
        secondaryLabel: "Đăng nhập"
      };
    }
    if (role === 'shipper') {
      return {
        html: `Chào${nameStr}! Hôm nay bạn cần gửi hàng đi tuyến nào? Tôi có thể <b>tạo đơn từng bước</b>, <b>gợi ý gói xe tiết kiệm 20–30%</b>, hoặc <b>kiểm tra đơn đang chạy</b> cho bạn.`,
        fn: () => startInteractiveBookingTask(),
        label: "Tạo đơn cùng AI",
        secondaryFn: () => sendQuickChat('Kiểm tra trạng thái các đơn hàng của tôi'),
        secondaryLabel: "Xem đơn của tôi"
      };
    }
    if (role === 'carrier') {
      return {
        html: `Chào Nhà xe${nameStr}! Hiện trên sàn có <b>${bookingsDB.filter(b => b.status === 'pending').length} đơn hàng thật</b> đang chờ nhận. Bạn muốn tôi <b>gợi ý đơn khớp tuyến chiều về & thu nhập cao nhất</b> không?`,
        fn: () => {
          const sug = buildSmartOrderSuggestionsForCarrier();
          appendAiMessage('bot', sug.html, sug.fn, sug.label, sug.secondaryFn, sug.secondaryLabel);
        },
        label: "Gợi ý đơn tốt nhất"
      };
    }
    return {
      html: `Chào Quản trị viên${nameStr}! Hệ thống đang có <b>${usersDB.length} tài khoản</b> và <b>${bookingsDB.length} chuyến xe</b>. Bạn cần tôi kiểm toán <b>Ví Escrow</b> hay thống kê toàn sàn?`,
      fn: () => { toggleAiChat(); switchTab('escrow'); },
      label: "Mở Ví Escrow"
    };
  }

  // 3. Cảm ơn / Tạm biệt
  if (/^(cảm ơn|cam on|thanks|thank you|ok|oke|tuyệt|giỏi quá)/i.test(cleanGreeting)) {
    return {
      html: `Rất vui được hỗ trợ bạn! Nếu cần đặt chuyến mới, gợi ý đơn hay điều phối tài khoản, cứ nhắn cho tôi bất cứ lúc nào nhé.`
    };
  }

  // 4. Hỏi năng lực / AI làm được gì
  if (q.includes('làm được gì') || q.includes('chức năng') || q.includes('hỗ trợ gì') || q.includes('tính năng')) {
    return {
      html: `<b>Tôi là Agent AI tích hợp sâu vào TruckM4te, có thể trực tiếp thực hiện:</b><br/>
      • <b>Quản lý tài khoản:</b> Đăng ký Chủ hàng/Nhà xe, đăng nhập, đăng xuất.<br/>
      • <b>Chủ hàng:</b> Gợi ý hạng xe, tìm nhà xe Online, tự điền form hoặc phát đơn thật lên sàn.<br/>
      • <b>Nhà xe:</b> Gợi ý đơn khớp tuyến chiều về, tính thu nhập ròng, chốt nhận đơn <code>#TM-xxx</code>, đổi tuyến & bật/tắt Online.<br/>
      • <b>Admin:</b> Kiểm toán & giải ngân Ví Escrow trực tiếp bằng lệnh.`,
      fn: () => openAiTaskMenu(),
      label: "Mở menu nhiệm vụ"
    };
  }

  // 5. Can thiệp Đăng xuất
  if (q.includes('đăng xuất') || q.includes('thoát tài khoản') || q.includes('logout')) {
    if (!currentUser) return { html: `Bạn hiện chưa đăng nhập tài khoản nào.` };
    const oldName = currentUser.fullName;
    logoutAccount();
    return {
      html: `Đã đăng xuất khỏi tài khoản <b>${oldName}</b>. Bạn có thể đăng nhập tài khoản khác hoặc đăng ký mới bất cứ lúc nào.`,
      fn: () => startInteractiveLoginTask(),
      label: "Đăng nhập tài khoản khác"
    };
  }

  // 6. Can thiệp Đăng nhập (hỗ trợ cả lệnh 1 dòng lẫn dẫn dắt từng bước)
  if (q.includes('đăng nhập') || q.includes('login')) {
    if (currentUser) {
      return {
        html: `Bạn đang đăng nhập với tên <b>${currentUser.fullName}</b> (${currentUser.role.toUpperCase()}). Nếu muốn đổi tài khoản, hãy bấm nút bên dưới.`,
        fn: () => { logoutAccount(); startInteractiveLoginTask(); },
        label: "Đăng xuất & Đổi tài khoản"
      };
    }
    const emailMatch = rawText.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    const phoneMatch = rawText.match(/(0\d{8,10})/);
    const passMatch = rawText.match(/(?:mật khẩu|mat khau|pass|mk)\s*[:=]?\s*(\S+)/i);
    const identifier = emailMatch ? emailMatch[1] : (phoneMatch ? phoneMatch[1] : null);
    if (identifier && passMatch) {
      const res = await executeDirectLogin(identifier, passMatch[1]);
      if (res.ok) return { html: `✅ Đã đăng nhập tự động thành công vào tài khoản <b>${res.user.fullName}</b>!` };
      return { html: `⚠️ ${res.reason}`, fn: () => startInteractiveLoginTask(), label: "Thử lại" };
    }
    if (identifier) {
      aiAgentState.activeTask = 'login';
      aiAgentState.step = 'password';
      aiAgentState.draft = { identifier };
      return { html: `Đã nhận tài khoản <b>${identifier}</b>. Vui lòng nhập <b>Mật khẩu</b> để đăng nhập:` };
    }
    startInteractiveLoginTask();
    return { html: null }; // Đã gửi message trong startInteractiveLoginTask
  }

  // 7. Can thiệp Đăng ký (hỗ trợ cả lệnh 1 dòng lẫn dẫn dắt từng bước)
  if (q.includes('đăng ký') || q.includes('tạo tài khoản') || q.includes('register')) {
    const emailMatch = rawText.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    const phoneMatch = rawText.match(/(0\d{8,10})/);
    const passMatch = rawText.match(/(?:mật khẩu|mat khau|pass|mk)\s*[:=]?\s*(\S+)/i);
    const detectedRole = (q.includes('nhà xe') || q.includes('tài xế') || q.includes('carrier')) ? 'carrier' : ((q.includes('chủ hàng') || q.includes('shipper')) ? 'shipper' : null);
    if (emailMatch && passMatch) {
      const res = await executeDirectRegister({
        role: detectedRole || 'shipper',
        fullName: emailMatch[1].split('@')[0],
        email: emailMatch[1],
        phone: phoneMatch ? phoneMatch[1] : '0905000000',
        password: passMatch[1]
      });
      if (res.ok) return { html: `🎉 Đã đăng ký & đăng nhập thành công tài khoản <b>${res.user.fullName}</b> (${res.user.email})!` };
      return { html: `⚠️ ${res.reason}` };
    }
    startInteractiveRegisterTask(detectedRole);
    return { html: null };
  }

  // 8. Kiểm tra số lượng & danh sách nhà xe trên sàn
  if (q.includes("nhà xe") || q.includes("tài xế") || (q.includes("online") && !q.includes("tắt") && !q.includes("bật")) || q.includes("hoạt động")) {
    return {
      html: buildCarrierRosterSummary(),
      fn: role === 'carrier' ? () => { toggleAiChat(); switchTab('driver'); } : (role === 'shipper' ? () => startInteractiveBookingTask() : null),
      label: role === 'carrier' ? "Mở Trung tâm Nhà xe" : "Đặt xe ngay"
    };
  }

  // 9. Phân hệ Admin
  if (role === 'admin') {
    const codeMatch = rawText.match(/#?(TM-\d+)/i);
    if ((q.includes("giải ngân") || q.includes("duyệt")) && codeMatch) {
      const code = codeMatch[1].toUpperCase();
      const ok = await adminSettleEscrow(code);
      return ok
        ? { html: `✅ Đã giải ngân e-POD thành công cho đơn <b>#${code}</b> và cập nhật sổ cái Escrow!`, fn: () => { toggleAiChat(); switchTab('escrow'); }, label: "Xem sổ cái Escrow" }
        : { html: `⚠️ Không tìm thấy đơn <b>#${code}</b> trên hệ thống.` };
    }
    if (q.includes("escrow") || q.includes("ký quỹ") || q.includes("giải ngân") || q.includes("phí sàn")) {
      const lockedSum = bookingsDB.filter(x => x.escrowStatus.includes('khóa') || x.escrowStatus.includes('Chờ Admin')).reduce((a, b) => a + b.rawPrice, 0);
      const doneSum = bookingsDB.filter(x => x.escrowStatus === 'Đã giải ngân e-POD').reduce((a, b) => a + b.rawPrice, 0);
      const feeEst = Math.round((lockedSum + doneSum) * (pricingConfig.platformFeePercent / 100));
      return {
        html: `Báo cáo <b>Ví Ký quỹ Escrow</b>:<br/>• Đang giữ / Chờ duyệt e-POD: <b>${lockedSum.toLocaleString('vi-VN')} đ</b><br/>• Đã giải ngân e-POD: <b>${doneSum.toLocaleString('vi-VN')} đ</b><br/>• Phí sàn ước tính (${pricingConfig.platformFeePercent}%): <b>+${feeEst.toLocaleString('vi-VN')} đ</b>`,
        fn: () => { toggleAiChat(); switchTab('escrow'); },
        label: "Mở sổ cái Ví Escrow"
      };
    }
    if (q.includes("chủ hàng") || q.includes("user") || q.includes("tài khoản") || q.includes("thống kê") || q.includes("tổng quan")) {
      const shippers = usersDB.filter(u => u.role === 'shipper').length;
      const carriers = getActiveCarriers().length;
      const totalCo2 = bookingsDB.reduce((a, b) => a + (b.co2Saved || 0), 0);
      return {
        html: `Tổng quan hệ thống <b>TruckM4te</b>:<br/>• Tài khoản: <b>${usersDB.length}</b> (${shippers} Chủ hàng · ${carriers} Nhà xe hoạt động · 1 Admin)<br/>• Tổng chuyến xe: <b>${bookingsDB.length}</b><br/>• Tổng CO₂ cắt giảm: <b>${totalCo2} kg CO₂</b>`,
        fn: () => { toggleAiChat(); switchTab('admin'); },
        label: "Mở Bảng điều khiển Admin"
      };
    }
  }

  // 10. Phân hệ Nhà xe (Carrier): Gợi ý đơn, nhận đơn bằng lệnh, bật/tắt Online, đổi tuyến
  if (role === 'carrier') {
    if (q.includes('tắt nhận') || q.includes('offline') || q.includes('nghỉ chạy')) {
      await toggleDriverOnline(false);
      return { html: `🔌 Đã chuyển trạng thái của bạn sang <b>Offline (Tạm dừng nhận chuyến)</b>. Khi nào sẵn sàng chạy lại, hãy nhắn <i>"Bật Online"</i> nhé!` };
    }
    if (q.includes('bật nhận') || q.includes('bật online') || q.includes('sẵn sàng chạy')) {
      await toggleDriverOnline(true);
      return { html: `🟢 Đã bật trạng thái <b>Online (Sẵn sàng nhận chuyến)</b>!`, fn: () => { toggleAiChat(); switchTab('driver'); }, label: "Xem đơn đang chờ" };
    }
    const acceptCodeMatch = rawText.match(/(?:nhận|chốt)\s*(?:đơn|chuyến)?\s*#?(TM-\d+)/i);
    if (acceptCodeMatch) {
      const targetCode = acceptCodeMatch[1].toUpperCase();
      const res = await driverAcceptJob(targetCode, true);
      if (res.ok) {
        return {
          html: `✅ Đã nhận thành công đơn <b>#${res.job.code}</b> (${res.job.route}, ${res.job.cargo})! Kênh Chat & Gọi thoại với Chủ hàng <b>${res.job.shipper}</b> đã mở.`,
          fn: () => { toggleAiChat(); switchTab('driver'); },
          label: "Mở Trung tâm Điều hành"
        };
      }
      return { html: `⚠️ ${res.message}` };
    }
    if ((q.includes("tuyến") || q.includes("chiều về")) && (q.includes("đặt") || q.includes("cập nhật") || q.includes("đổi") || q.includes("từ "))) {
      const p = parseLogisticsText(rawText);
      if (p.hasExplicitRoute && p.originKey !== p.destKey) {
        return {
          html: `Xác nhận cập nhật tuyến chiều về của bạn thành <b>${HUBS[p.originKey].short} ➔ ${HUBS[p.destKey].short}</b> (${p.km} km)?`,
          fn: async () => {
            const ok = await setCarrierRouteFromText(rawText);
            if (ok) appendAiMessage('bot', `✅ Đã lưu tuyến chiều về <b>${HUBS[p.originKey].short} ➔ ${HUBS[p.destKey].short}</b> cho tài khoản <b>${currentUser.fullName}</b>!`);
          },
          label: "Cập nhật tuyến ngay"
        };
      }
    }
    if (q.includes("gợi ý") || q.includes("đơn") || q.includes("chuyến") || q.includes("thu nhập") || q.includes("nhận")) {
      return buildSmartOrderSuggestionsForCarrier();
    }
  }

  // 11. Tra cứu đơn của tôi (Shipper / Carrier / Admin)
  const myOrders = role === 'shipper'
    ? bookingsDB.filter(b => b.shipperId === currentUser.id)
    : (role === 'carrier' ? bookingsDB.filter(b => b.carrierId === currentUser.id) : bookingsDB);
  if ((q.includes("đơn của tôi") || q.includes("trạng thái") || q.includes("kiểm tra đơn") || q.includes("gps") || q.includes("lịch sử")) && role !== 'guest') {
    if (myOrders.length === 0) {
      return {
        html: `Bạn chưa có chuyến hàng nào trên hệ thống. Bạn có muốn tôi hỗ trợ tạo đơn mới không?`,
        fn: role === 'shipper' ? () => startInteractiveBookingTask() : null,
        label: "Tạo đơn ngay"
      };
    }
    const summary = myOrders.slice(0, 4).map(o =>
      `• <b>#${o.code}</b> (${o.route}): <b>${o.progress === 100 ? 'Hoàn tất' : (o.status === 'pending' ? 'Đang chờ Nhà xe' : `Đang chạy ${o.progress}%`)}</b> · ${o.rawPrice.toLocaleString('vi-VN')} đ`
    ).join('<br/>');
    return {
      html: `Các chuyến hàng của bạn (${myOrders.length} đơn):<br/>${summary}`,
      fn: () => { toggleAiChat(); switchTab('tracking'); },
      label: "Mở Theo dõi GPS"
    };
  }

  // 12. Kích hoạt nhiệm vụ đặt xe từng bước nếu user chỉ nói chung chung "muốn đặt xe / gửi hàng" mà chưa nêu tuyến
  const p = parseLogisticsText(rawText);
  const wantsBookingFlow = q.includes('từng bước') || q.includes('đặt xe cùng ai') || ((q.includes('đặt xe') || q.includes('gửi hàng') || q.includes('tạo đơn')) && p.foundHubCount === 0);
  if (wantsBookingFlow) {
    startInteractiveBookingTask();
    return { html: null };
  }

  // 13. Phân tích báo giá & gợi ý gói xe thông minh khi có thông tin tuyến/hàng/khối lượng
  if (p.foundHubCount > 0 || p.hasExplicitWeight || p.hasExplicitCargo || p.hasExplicitTier || q.includes('giá') || q.includes('cước') || q.includes('gợi ý') || q.includes('đặt') || q.includes('gửi')) {
    return buildQuoteAndActionResponse(p);
  }

  // 14. Fallback thông minh: Không bao giờ trả lời máy móc, luôn dẫn dắt đúng ngữ cảnh
  return {
    html: `Tôi đã ghi nhận yêu cầu <i>"${escapeHtmlText(rawText)}"</i>. Để tôi hỗ trợ chính xác nhất, bạn có thể chọn nhanh một nhiệm vụ bên dưới hoặc nhập tuyến đường (VD: <i>"Gửi 2.5 tấn nông sản từ Đà Nẵng đi Hà Nội"</i>):`,
    fn: () => openAiTaskMenu(),
    label: "Xem các nhiệm vụ AI"
  };
}

function handleAiChatSubmit(e) {
  e.preventDefault();
  const inp = document.getElementById('aiChatInput');
  const text = inp.value.trim();
  if (!text) return;
  inp.value = '';
  aiAgentState.history.push({ role: 'user', text, time: Date.now() });
  appendAiMessage('user', escapeHtmlText(text));
  const typingId = appendAiTypingIndicator();
  setTimeout(async () => {
    document.getElementById(typingId)?.remove();
    const reply = await generateAiCopilotReply(text);
    if (reply && reply.html) {
      aiAgentState.history.push({ role: 'bot', text: reply.html, time: Date.now() });
      appendAiMessage('bot', reply.html, reply.fn, reply.label || "Thực hiện ngay", reply.secondaryFn, reply.secondaryLabel || "");
    }
  }, 240);
}

let aiChatRecActive = false;
function toggleAiChatVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert("Trình duyệt không hỗ trợ nhận diện giọng nói.");
  const rec = new SR(); rec.lang = 'vi-VN';
  const btn = document.getElementById('aiChatMicBtn');
  if (!aiChatRecActive) {
    rec.start(); btn.classList.add('mic-active'); aiChatRecActive = true;
    rec.onresult = (e) => { document.getElementById('aiChatInput').value = e.results[0][0].transcript; handleAiChatSubmit(new Event('submit')); };
    rec.onend = () => { btn.classList.remove('mic-active'); aiChatRecActive = false; };
  }
}

// ==========================================
// 8. KHỞI TẠO ỨNG DỤNG
// ==========================================
window.addEventListener('DOMContentLoaded', async () => {
  populateProvinceSelects();
  loadOptionalWardsJSON();
  const savedSession = localStorage.getItem('tm4_session_v3');
  if (savedSession) {
    try {
      const parsed = JSON.parse(savedSession);
      if (parsed && parsed.id) currentUser = parsed;
    } catch (_) {}
  }
  updateAuthHeaderUI();
  refreshAiChatContext();
  if (currentUser) {
    if (currentUser.role === 'admin') { activeTabName = 'admin'; switchTab('admin'); }
    else if (currentUser.role === 'carrier') { activeTabName = 'driver'; switchTab('driver'); }
    else { activeTabName = 'booking'; switchTab('booking'); }
  } else {
    activeTabName = 'home';
    switchTab('home');
  }
  await syncFromCloud(true);
  setInterval(() => syncFromCloud(false), 3000);
});