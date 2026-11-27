-- =====================================================================
-- CƠ SỞ DỮ LIỆU TRUCKM4TE V2 (MÔ HÌNH ĐẶT XE GIÁ NIÊM YẾT NHƯ GRAB / XANH SM)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS TruckM4teV2DB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE TruckM4teV2DB;

-- 1. BẢNG NGƯỜI DÙNG & PHÂN QUYỀN (Users)
CREATE TABLE Users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name NVARCHAR(150) NOT NULL,
    email VARCHAR(120) UNIQUE NOT NULL,
    phone VARCHAR(20) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('shipper', 'carrier', 'admin')),
    extra_info NVARCHAR(255), -- MST (Chủ hàng) hoặc Biển số xe (Nhà xe)
    rating_avg DECIMAL(2,1) DEFAULT 5.0,
    status NVARCHAR(30) DEFAULT N'Hoạt động',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. BẢNG HẠNG XE & BẢNG GIÁ CỐ ĐỊNH THEO KM (VehicleTiers - Admin cấu hình)
CREATE TABLE VehicleTiers (
    tier_id VARCHAR(20) PRIMARY KEY, -- 'bat', 'kin', 'lanh'
    tier_name NVARCHAR(100) NOT NULL,
    description NVARCHAR(200),
    base_fee DECIMAL(12,0) NOT NULL,         -- Phí mở cửa cơ sở (VNĐ)
    rate_per_km DECIMAL(10,0) NOT NULL,      -- Đơn giá cố định mỗi km (VNĐ/km)
    weight_surcharge_per_ton DECIMAL(10,0) DEFAULT 60000,
    return_trip_discount_pct INT DEFAULT 30, -- % Tiết kiệm so với nguyên chuyến
    platform_fee_pct DECIMAL(4,2) DEFAULT 4.00
);

-- 3. BẢNG TRẠNG THÁI ONLINE & LỘ TRÌNH CHIỀU VỀ CỦA TÀI XẾ (DriverAvailability)
CREATE TABLE DriverAvailability (
    driver_id INT PRIMARY KEY,
    license_plate VARCHAR(30) NOT NULL,
    tier_id VARCHAR(20) NOT NULL,
    max_weight_tons DECIMAL(5,2) NOT NULL,
    is_online BIT DEFAULT 1,
    current_lat DECIMAL(10,6),
    current_lng DECIMAL(10,6),
    return_origin_hub NVARCHAR(120),
    return_dest_hub NVARCHAR(120),
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (driver_id) REFERENCES Users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (tier_id) REFERENCES VehicleTiers(tier_id)
);

-- 4. BẢNG ĐƠN ĐẶT XE GIÁ NIÊM YẾT (Bookings - Thay thế hoàn toàn Bidding)
CREATE TABLE Bookings (
    booking_code VARCHAR(20) PRIMARY KEY, -- VD: TM-801
    shipper_id INT NOT NULL,
    driver_id INT NULL,                   -- NULL khi đang trạng thái 'pending' (tìm tài xế)
    tier_id VARCHAR(20) NOT NULL,
    pickup_address NVARCHAR(200) NOT NULL,
    dropoff_address NVARCHAR(200) NOT NULL,
    cargo_description NVARCHAR(150) NOT NULL,
    weight_tons DECIMAL(6,2) NOT NULL,
    distance_km INT NOT NULL,
    fixed_price DECIMAL(15,0) NOT NULL,   -- Giá trọn gói hệ thống tự tính
    driver_net_income DECIMAL(15,0) NOT NULL,
    booking_status VARCHAR(30) DEFAULT 'pending' CHECK (
        booking_status IN ('pending', 'driver_accepted', 'picked_up', 'in_transit', 'completed', 'cancelled')
    ),
    co2_saved_kg DECIMAL(8,2) DEFAULT 0.00,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (shipper_id) REFERENCES Users(user_id),
    FOREIGN KEY (driver_id) REFERENCES Users(user_id),
    FOREIGN KEY (tier_id) REFERENCES VehicleTiers(tier_id)
);

-- 5. BẢNG SỔ CÁI VÍ KÝ QUỸ ESCROW (EscrowLedger - ĐỘC QUYỀN ADMIN)
CREATE TABLE EscrowLedger (
    escrow_id INT AUTO_INCREMENT PRIMARY KEY,
    booking_code VARCHAR(20) UNIQUE NOT NULL,
    locked_amount DECIMAL(15,0) NOT NULL,
    platform_fee_amount DECIMAL(15,0) NOT NULL,
    escrow_status NVARCHAR(60) DEFAULT N'Đang khóa quỹ Escrow',
    handled_by_admin_id INT NULL,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_code) REFERENCES Bookings(booking_code) ON DELETE CASCADE,
    FOREIGN KEY (handled_by_admin_id) REFERENCES Users(user_id)
);

-- 6. BẢNG LỊCH SỬ TỌA ĐỘ GPS HÀNH TRÌNH (BookingTrackingLogs)
CREATE TABLE BookingTrackingLogs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    booking_code VARCHAR(20) NOT NULL,
    current_province NVARCHAR(150),
    latitude DECIMAL(10,6) NOT NULL,
    longitude DECIMAL(10,6) NOT NULL,
    progress_pct INT DEFAULT 0,
    recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_code) REFERENCES Bookings(booking_code) ON DELETE CASCADE
);

-- =====================================================================
-- DỮ LIỆU MẪU KHỞI TẠO (SEED DATA)
-- =====================================================================
INSERT INTO Users (full_name, email, phone, password_hash, role, extra_info) VALUES
(N'Quản Trị Viên (Admin)', 'admin@truckm4te.vn', '0905000111', 'admin123', 'admin', N'Toàn quyền hệ thống'),
(N'Công ty Nông sản Hòa Vang', 'hoavang@shipper.vn', '0905123456', '123456', 'shipper', N'MST: 0401882910 - Đà Nẵng'),
(N'Nhà xe Hùng Phát', 'hungphat@carrier.vn', '0905112334', '123456', 'carrier', N'43C-289.14 · Thùng bạt 8T');

INSERT INTO VehicleTiers (tier_id, tier_name, description, base_fee, rate_per_km, return_trip_discount_pct) VALUES
('bat',  N'TruckM4te Tiết Kiệm',  N'Thùng bạt · Xe chiều về (-30%)', 350000, 9500, 30),
('kin',  N'TruckM4te Tiêu Chuẩn', N'Thùng kín chống nước (-25%)',    420000, 11000, 25),
('lanh', N'TruckM4te Đông Lạnh',  N'Bảo ôn -18°C · Hàng tươi sống',  550000, 13500, 20);

INSERT INTO Bookings (booking_code, shipper_id, driver_id, tier_id, pickup_address, dropoff_address, cargo_description, weight_tons, distance_km, fixed_price, driver_net_income, booking_status, co2_saved_kg) VALUES
('TM-801', 2, 3, 'bat', N'KCN Hòa Khánh, Đà Nẵng', N'Cảng Quy Nhơn, Bình Định', N'Nông sản khô', 6.0, 305, 3350000, 3216000, 'in_transit', 112.85),
('TM-802', 2, NULL, 'kin', N'KCN Tịnh Phong, Quảng Ngãi', N'KCN Hòa Khánh, Đà Nẵng', N'Bao bì Carton', 5.0, 135, 1950000, 1872000, 'pending', 49.95);

INSERT INTO EscrowLedger (booking_code, locked_amount, platform_fee_amount, escrow_status, handled_by_admin_id) VALUES
('TM-801', 3350000, 134000, N'Đang khóa quỹ Escrow', 1),
('TM-802', 1950000, 78000,  N'Chờ khớp tài xế', 1);