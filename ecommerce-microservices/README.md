# Pasar Nusa — Microservices (tiap service punya backend & frontend sendiri)

Hasil pemecahan dari monolit `ecommerce-app` menjadi 5 service. **Setiap service di-build menjadi 2 image**: `*-backend` dan `*-frontend`.

```
ecommerce-microservices/
├── gateway/                              → ecommerce-app-gateway           (satu-satunya pintu masuk, port 8080)
│   ├── nginx.conf · proxy_params · 10-resolver.sh · Dockerfile
│   └── shared/ (style.css, common.js)    aset UI bersama (nav, api helper, toast)
├── services/
│   ├── auth-service/
│   │   ├── auth-service-backend/         → ecommerce-app-auth-service-backend      (users, login, JWT)  auth.db
│   │   └── auth-service-frontend/        → ecommerce-app-auth-service-frontend     (halaman masuk/daftar)  di /auth/
│   ├── product-service/
│   │   ├── product-service-backend/      → ecommerce-app-product-service-backend   (produk, stok, upload foto)  product.db
│   │   └── product-service-frontend/     → ecommerce-app-product-service-frontend  (katalog di /, admin di /admin.html)
│   └── order-service/
│       ├── order-service-backend/        → ecommerce-app-order-service-backend     (pesanan)  order.db
│       └── order-service-frontend/       → ecommerce-app-order-service-frontend    (keranjang & pesanan saya) di /orders/
├── k8s/            manifest per service + gateway + ingress
├── infrastucture/  nginx host (tidak berubah)
└── docker-compose.yml
```

## Jalankan
```bash
cp .env.example .env        # isi JWT_SECRET & INTERNAL_TOKEN (openssl rand -hex 32)
docker compose up -d --build
```
Buka http://localhost:8080 · admin: http://localhost:8080/admin.html  
Akun admin awal: `admin@toko.local` / `Admin123!` (segera ganti).

## Routing di gateway
| Path | Ke |
|---|---|
| `/api/auth/*` | auth-service-backend |
| `/api/products*`, `/uploads/*` | product-service-backend |
| `/api/orders*` | order-service-backend |\n| `/api/payments*` | payment-service-backend |\n| `/api/notifications*` | notification-service-backend |
| `/auth/*` | auth-service-frontend |
| `/orders/*` (keranjang, pesanan saya) | order-service-frontend |\n| `/payments/*` | payment-service-frontend |\n| `/notifications/*` | notification-service-frontend |
| `/shared/*` | aset bersama (di gateway) |
| `/` , `/admin.html` | product-service-frontend |
| `/internal/*` | **diblok (404)** — hanya untuk antar-service |

## Bagaimana antar-service berkomunikasi
- **Database per service** (SQLite terpisah). Tidak ada foreign key lintas service: `orders.user_id` dan `order_items.product_id` hanyalah ID; nama & harga disimpan sebagai snapshot di `order_items`.
- **Auth**: hanya auth-service yang menerbitkan JWT. Service lain cukup memverifikasi dengan `JWT_SECRET` yang sama (tidak perlu memanggil auth-service di tiap request).
- **Checkout**: `order-service` → `POST product-service /internal/stock/reserve` (cek stok + kurangi stok + ambil harga terbaru, atomik) → simpan pesanan. Jika simpan pesanan gagal, `order-service` memanggil `/internal/stock/release` untuk mengembalikan stok. Endpoint `/internal/*` dijaga header `X-Internal-Token` dan tidak diteruskan gateway.
- **Antar-frontend**: satu origin lewat gateway, berbagi `localStorage` (`token`, `user`, `cart = {productId: qty}`) dan `shared/common.js`.

## Build image satu per satu
```bash
docker build -t ecommerce-app-order-service-backend  ./services/order-service/order-service-backend
docker build -t ecommerce-app-order-service-frontend ./services/order-service/order-service-frontend
# ...dst. untuk auth, product, dan ./gateway
```
11 image total: `gateway`, lalu `{auth,product,order,payment,notification}-service-{backend,frontend}`.

## Kubernetes
```bash
kubectl apply -f k8s/namespace.yaml
kubectl -n ecommerce create secret generic ecommerce-secret \
  --from-literal=JWT_SECRET="$(openssl rand -hex 32)" --from-literal=INTERNAL_TOKEN="$(openssl rand -hex 32)"
kubectl apply -f k8s/storage.yaml -f k8s/auth-service.yaml -f k8s/product-service.yaml -f k8s/order-service.yaml -f k8s/payment-service.yaml -f k8s/notification-service.yaml -f k8s/gateway.yaml -f k8s/ingress.yaml
```
Placeholder `__DOCKERHUB_USERNAME__` dan `__IMAGE_TAG__` dipertahankan seperti sebelumnya. Folder `/mnt/ecommerce-data/{auth,product,order,payment,notification}` di node harus bisa ditulis uid 1000 (user `node` di container).

## Tanpa Docker (per backend)
```bash
cd services/product-service/product-service-backend && npm install && cp .env.example .env && npm start   # :3001
cd services/order-service/order-service-backend     && npm install && cp .env.example .env && npm start   # :3002
cd services/auth-service/auth-service-backend       && npm install && cp .env.example .env && npm start   # :3000
```
(Gunakan `JWT_SECRET` dan `INTERNAL_TOKEN` yang sama di semuanya.)

## Batasan yang perlu diketahui
- Reserve stok lalu simpan pesanan **bukan transaksi terdistribusi**. Kalau order-service crash tepat di antara dua langkah itu, stok bisa "bocor" (berkurang tanpa pesanan). Untuk produksi sungguhan pakai saga/outbox atau reservasi dengan kedaluwarsa.
- Menghapus produk kini selalu diizinkan (dulu ditolak bila pernah dipesan), karena riwayat pesanan sudah menyimpan snapshot nama & harga.
- Membatalkan pesanan (`cancelled`) belum mengembalikan stok — sama seperti perilaku aplikasi sebelumnya.
- Data lama (`shop.db`) tidak otomatis pindah: `users` → `auth.db`, `products` → `product.db`, `orders` + `order_items` → `order.db`.

## Service tambahan (payment & notification)

- `payment-service` menyediakan `POST /api/payments`, `GET /api/payments`, dan `GET /api/payments/:id`. Metode yang diterima: `bank_transfer`, `e_wallet`, `virtual_account`, dan `cash_on_delivery`.
- **Pembayaran saat ini hanya simulasi**: request valid langsung dicatat dengan status `paid`. Belum ada integrasi payment gateway, verifikasi callback, refund, atau rekonsiliasi. Jangan gunakan untuk transaksi uang sungguhan.
- `notification-service` menyediakan `GET /api/notifications` dan `PATCH /api/notifications/:id/read`. Endpoint internal `POST /internal/notifications` dilindungi `X-Internal-Token` untuk dipanggil service backend lain; endpoint ini tidak diekspos melalui gateway.
- Kedua service memiliki database SQLite sendiri dan PVC sendiri pada Kubernetes. UI tersedia di `/payments/` dan `/notifications/`; pengguna harus memasukkan JWT yang diperoleh dari login.
- Penambahan service ini belum mengubah alur checkout pada `order-service` menjadi pembayaran otomatis. Integrasi event order-created/payment-success dapat ditambahkan berikutnya agar notifikasi dibuat otomatis.
