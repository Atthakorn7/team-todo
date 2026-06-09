# 🎯 Team Todo — ระบบจัดการงานของทีม

<div align="center">

![Team Todu](https://img.shields.io/badge/Team-Todu-6C5CE7?style=for-the-badge&logo=todoist&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare-Pages-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)
![D1](https://img.shields.io/badge/Database-D1-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)
![Hono](https://img.shields.io/badge/API-Hono-E36002?style=for-the-badge&logo=hono&logoColor=white)

**ระบบ Todo List สำหรับทีม พร้อม Kanban Board และ Dashboard สำหรับหัวหน้างาน**

[🌐 Live Demo](https://team-todu.pages.dev) · [📖 คู่มือการใช้งาน](#-การใช้งาน) · [🚀 วิธี Deploy](#-การ-deploy)

</div>

---

## ✨ ฟีเจอร์หลัก

### 👔 หน้าหัวหน้างาน (Manager Dashboard)
- 📊 **ภาพรวมงานทั้งหมด** — เห็นสถิติงานของทุกคนในทีม แบ่งตามสถานะ
- 👥 **จัดการทีมงาน** — เพิ่มสมาชิกใหม่เข้าทีมได้ทันที
- ✏️ **มอบหมายงาน** — สร้างและมอบหมายงานให้ทีมงานแต่ละคน
- 📋 **ประวัติกิจกรรม** — ดู Timeline การเปลี่ยนแปลงทั้งหมด

### 📋 หน้าทีมงาน (Kanban Board)
- 🗂️ **Kanban Board** — จัดการงานด้วย 4 คอลัมน์: `Todo` → `In Progress` → `Review` → `Done`
- 🖱️ **Drag & Drop** — ลากย้ายงานเปลี่ยนสถานะได้อย่างสะดวก
- ⏰ **Visual Deadlines** — แสดงสีเตือนเมื่องานใกล้ถึงหรือเลย deadline
- 💬 **บันทึกกิจกรรม** — ทุกการเปลี่ยนแปลงถูกบันทึกอัตโนมัติ

### 🎨 ดีไซน์
- 🌙 **Premium UI** — ธีมสีเข้ม สไตล์ Glassmorphism
- 📱 **Responsive** — ใช้ได้ทั้งบน Desktop และ Mobile
- ✨ **Micro-animations** — การเคลื่อนไหวที่ลื่นไหลและสวยงาม

---

## 🏗️ สถาปัตยกรรม (Architecture)

```
┌─────────────────────────────────────────────────┐
│                 Cloudflare Edge                  │
│                                                  │
│   ┌──────────────┐    ┌──────────────────────┐  │
│   │  Pages       │    │  Pages Functions     │  │
│   │  (Static)    │───▶│  (Hono API)          │  │
│   │              │    │                      │  │
│   │  index.html  │    │  /api/users          │  │
│   │  style.css   │    │  /api/tasks          │  │
│   │  app.js      │    │  /api/comments       │  │
│   └──────────────┘    └──────────┬───────────┘  │
│                                  │               │
│                        ┌─────────▼──────────┐   │
│                        │   D1 Database      │   │
│                        │   (SQLite)         │   │
│                        │                    │   │
│                        │   users            │   │
│                        │   tasks            │   │
│                        │   comments         │   │
│                        └────────────────────┘   │
└─────────────────────────────────────────────────┘
```

---

## 🛠️ เทคโนโลยีที่ใช้

| Layer | เทคโนโลยี | รายละเอียด |
|-------|-----------|-----------|
| **Frontend** | HTML + CSS + Vanilla JS | ไม่พึ่ง Framework ใดๆ |
| **Backend API** | [Hono](https://hono.dev/) | Web framework น้ำหนักเบาสำหรับ Edge |
| **Database** | [Cloudflare D1](https://developers.cloudflare.com/d1/) | SQLite ที่ Edge |
| **Hosting** | [Cloudflare Pages](https://pages.cloudflare.com/) | Edge hosting ฟรี |
| **Local Dev** | Express + SQLite3 | สำหรับพัฒนาในเครื่อง |

---

## 📁 โครงสร้างโปรเจกต์

```
todu/
├── index.html              # หน้าเว็บหลัก
├── style.css               # สไตล์ทั้งหมด (Premium dark theme)
├── app.js                  # Logic ฝั่ง Frontend
├── functions/
│   └── api/
│       └── [[route]].js    # API endpoints (Hono + D1)
├── schema.sql              # โครงสร้างฐานข้อมูล D1
├── wrangler.toml           # การตั้งค่า Cloudflare
├── server.js               # Express server (Local dev)
├── database.js             # SQLite connection (Local dev)
├── package.json            # Dependencies
└── README.md               # ไฟล์นี้
```

---

## 🚀 เริ่มต้นใช้งาน (Quick Start)

### ข้อกำหนดเบื้องต้น
- [Node.js](https://nodejs.org/) v18+
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/) (สำหรับ deploy)

### พัฒนาในเครื่อง (Local Development)

```bash
# 1. Clone โปรเจกต์
git clone https://github.com/Atthakorn7/team-todo.git
cd team-todo

# 2. ติดตั้ง dependencies
npm install

# 3. รันด้วย Wrangler (แนะนำ — ใช้ D1 local)
npx wrangler pages dev . --port=3000

# หรือรันด้วย Express (ใช้ SQLite ไฟล์)
node server.js
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:3000` 🎉

---

## ☁️ การ Deploy

### 1. ล็อกอิน Cloudflare

```bash
npx wrangler login
```

### 2. สร้าง D1 Database

```bash
npx wrangler d1 create team-todu-db
```

> คัดลอก `database_id` ที่ได้มาใส่ใน `wrangler.toml`

### 3. สร้างตารางบน Production

```bash
npx wrangler d1 execute team-todu-db --remote --file=schema.sql
```

### 4. สร้าง Pages Project & Deploy

```bash
npx wrangler pages project create team-todu --production-branch=main
npx wrangler pages deploy . --project-name=team-todu
```

เว็บจะพร้อมใช้งานที่ `https://team-todu.pages.dev` 🚀

---

## 📊 Database Schema

### ตาราง `users`
| คอลัมน์ | ชนิดข้อมูล | คำอธิบาย |
|---------|-----------|---------|
| id | INTEGER (PK) | รหัสผู้ใช้ |
| name | TEXT | ชื่อผู้ใช้ |
| role | TEXT | บทบาท (`manager` / `member`) |
| avatar | TEXT | สี Avatar |
| created_at | DATETIME | วันที่สร้าง |

### ตาราง `tasks`
| คอลัมน์ | ชนิดข้อมูล | คำอธิบาย |
|---------|-----------|---------|
| id | INTEGER (PK) | รหัสงาน |
| title | TEXT | ชื่องาน |
| description | TEXT | รายละเอียดงาน |
| status | TEXT | สถานะ (`todo` / `in-progress` / `review` / `done`) |
| priority | TEXT | ความสำคัญ (`low` / `medium` / `high` / `critical`) |
| assigned_to | INTEGER (FK) | ผู้รับผิดชอบ |
| created_by | INTEGER (FK) | ผู้สร้างงาน |
| due_date | TEXT | วัน Deadline |
| created_at | DATETIME | วันที่สร้าง |
| updated_at | DATETIME | วันที่อัปเดตล่าสุด |

### ตาราง `comments`
| คอลัมน์ | ชนิดข้อมูล | คำอธิบาย |
|---------|-----------|---------|
| id | INTEGER (PK) | รหัส comment |
| task_id | INTEGER (FK) | งานที่เกี่ยวข้อง |
| user_id | INTEGER (FK) | ผู้เขียน |
| content | TEXT | เนื้อหา |
| type | TEXT | ประเภท (`comment` / `status_change` / `update`) |
| created_at | DATETIME | วันที่สร้าง |

---

## 🔌 API Endpoints

| Method | Endpoint | คำอธิบาย |
|--------|----------|---------|
| `GET` | `/api/users` | ดึงรายชื่อผู้ใช้ทั้งหมด |
| `POST` | `/api/users` | เพิ่มผู้ใช้ใหม่ |
| `GET` | `/api/tasks` | ดึงงานทั้งหมด (filter ตาม `assigned_to`, `status`) |
| `POST` | `/api/tasks` | สร้างงานใหม่ |
| `PUT` | `/api/tasks/:id` | แก้ไขงาน |
| `DELETE` | `/api/tasks/:id` | ลบงาน |
| `GET` | `/api/tasks/:id/comments` | ดึง comments ของงาน |
| `POST` | `/api/tasks/:id/comments` | เพิ่ม comment |
| `GET` | `/api/stats` | ดึงสถิติภาพรวม |

---

## 📸 การใช้งาน

### สลับบทบาท
คลิกที่แถบด้านบนเพื่อสลับระหว่าง **หัวหน้างาน** กับ **สมาชิกทีม** แต่ละคน

### สร้างงานใหม่
1. เลือกบทบาท **หัวหน้างาน**
2. กดปุ่ม **"+ เพิ่มงานใหม่"**
3. กรอกชื่องาน, รายละเอียด, เลือกผู้รับผิดชอบ, ตั้ง deadline

### จัดการสถานะงาน
- **ลาก (Drag)** การ์ดงานไปยังคอลัมน์ที่ต้องการ
- หรือกดปุ่ม **เปลี่ยนสถานะ** บนการ์ดงาน

---

## 📄 License

MIT License — ใช้งานได้อิสระ ดัดแปลงได้ตามต้องการ
