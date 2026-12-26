# Smart Electricity Power Distribution and Blackout Prevention System

A full-stack **B.Tech Final-Year Capstone Project** demonstrating how **Linear Algebra** (Vectors, Source-to-Area Distribution Matrices, and Constrained Active-Set Linear Equations) solves real-world electricity allocation, shortage mitigation, and blackout prevention across prioritized grid zones.

> **Simulation Notice:** Telemetry readings, load fluctuations, and blackout risk classifications are simulated in software and stored in MongoDB for demonstration and academic evaluation. The platform does not connect to physical SCADA/PMU grid hardware.

---

## 1. Technology Stack

- **Frontend:** React.js (Vite), JavaScript, Tailwind CSS (Dark & Light Themes), Recharts, React Router v6, Lucide React, Axios
- **Backend:** Node.js, Express.js (REST API)
- **Database:** MongoDB & Mongoose ODM
- **Security:** JSON Web Tokens (JWT), bcryptjs password hashing, dotenv configuration

---

## 2. Project Structure

```text
project/
├── backend/
│   ├── config/db.js                  # MongoDB connection setup
│   ├── controllers/                  # HTTP request/response handlers
│   ├── middleware/                   # JWT auth & centralized error handlers
│   ├── models/                       # Mongoose schemas (User, Area, Reading, Allocation, History, Alert)
│   ├── routes/                       # Express REST routes
│   ├── services/
│   │   ├── linearAlgebraEngine.js    # Vectors, Sinkhorn Matrix, Active-Set Linear Solver
│   │   ├── riskEngine.js             # Rule-based Blackout Risk engine
│   │   └── gridService.js            # Dashboard aggregations & Alert synchronization
│   ├── tests/mathEngine.test.js      # Automated unit tests for math & risk engines
│   ├── utils/seedData.js             # Realistic 7-area sample grid & 7-day telemetry seeder
│   ├── .env.example
│   ├── package.json
│   └── server.js
└── frontend/
    ├── src/
    │   ├── components/               # Reusable cards, badges, modals, banners, route guards
    │   ├── context/                  # AuthContext & ThemeContext
    │   ├── layouts/                  # Responsive DashboardLayout
    │   ├── pages/                    # Dashboard, Areas, Monitoring, Distribution, Alerts, Analytics, Auth
    │   ├── services/                 # Axios client & domain API modules
    │   └── utils/                    # Formatters & CSV export helper
    ├── .env.example
    └── package.json
```

---

## 3. Linear Algebra Mathematical Model

Implemented in `backend/services/linearAlgebraEngine.js`:

### A. Vectors ($\mathbb{R}^n$)
For $n$ monitored areas:
- **Demand Vector:** $\mathbf{D} = [d_1, d_2, \dots, d_n]^T$ (MW)
- **Supply Vector:** $\mathbf{S} = [s_1, s_2, \dots, s_n]^T$ (MW)
- **Shortage Vector:** $\mathbf{G} = \mathbf{D} - \mathbf{S}$ (positive entries represent MW deficit; $\max(0, d_i - s_i)$ represents unmet shortage).

### B. Matrices ($\mathbb{R}^{n \times 3}$)
We model power dispatch from 3 generation sources (**Solar & Hydro**, **Thermal Baseload**, **Grid Battery Reserve**) to the $n$ distribution areas via a **Source-to-Area Distribution Matrix** $M \in \mathbb{R}^{n \times 3}$, scaled via Iterative Proportional Fitting (Sinkhorn-Knopp) so that:
- **Row sums** $(M \mathbf{1}_3)_i = x_i^*$ equal the exact MW allocated to Area $i$.
- **Column sums** $(\mathbf{1}_n^T M)_j \le C_j$ respect each power plant's available capacity.

### C. System of Linear Equations ($A\mathbf{x} = \mathbf{b}$)
- **Supply Conservation Equation:** $x_1 + x_2 + \dots + x_n = S_{\text{total}}$
- Because 1 equation in $n$ unknowns is underdetermined ($n-1$ degrees of freedom), we introduce $n-1$ **priority-proportionality closure equations**:
  $$p_1 x_k - p_k x_1 = 0, \quad p_i = w_i \cdot d_i, \quad w_i = 6 - \text{priorityLevel}_i$$
- Solved via **Gaussian Elimination with Partial Pivoting** inside an **Active-Set Demand-Cap Loop**: if any area's unconstrained solution exceeds its demand $d_i$, it is locked at $x_i = d_i$, removed from the active set, and the reduced linear system is re-solved until $0 \le x_i^* \le d_i$ holds for every zone.

---

## 4. Setup & Installation Instructions

### Prerequisites
- Node.js v18+ and npm
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas connection string)

### Step 1: Configure Backend Environment
```bash
cd backend
cp .env.example .env
# Edit backend/.env if using MongoDB Atlas or custom port/JWT_SECRET
npm install
```

### Step 2: Seed Sample Data (Optional — server also auto-seeds if DB is empty)
```bash
cd backend
npm run seed
```
**Default Demo Credentials:**
- **Email:** `admin@smartgrid.io`
- **Password:** `Password@123`

### Step 3: Start Backend Server
```bash
cd backend
npm run dev
# Runs on http://localhost:5000
```

### Step 4: Configure & Start Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
# Runs on http://localhost:5173
```

---

## 5. REST API Reference

| Module | Method & Endpoint | Description |
| :--- | :--- | :--- |
| **Auth** | `POST /api/auth/register` | Register a new admin/operator account |
| | `POST /api/auth/login` | Authenticate user and receive JWT |
| | `GET /api/auth/me` | Fetch authenticated operator profile |
| **Areas** | `GET /api/areas` | List areas (`search`, `riskLevel`, `priority` filters) |
| | `POST /api/areas` | Create new distribution area + evaluate risk |
| | `GET /api/areas/:id` | Get area details, recent readings, and alerts |
| | `PUT /api/areas/:id` | Update area demand/supply/priority & sync alerts |
| | `DELETE /api/areas/:id` | Delete area and associated telemetry |
| **Monitoring** | `GET /api/electricity/readings` | Fetch recent `ElectricityReading` logs |
| | `POST /api/electricity/readings` | Record reading or trigger simulated grid tick |
| | `GET /api/electricity/summary` | Live dashboard KPIs and chart time-series |
| **Distribution** | `POST /api/distribution/calculate` | Run Linear Algebra optimization & save history |
| | `GET /api/distribution/history` | List past optimization runs |
| | `GET /api/distribution/latest` | Fetch most recent optimization snapshot |
| | `POST /api/distribution/reset-demo` | Restore initial 7-zone shortage scenario for demo |
| **Alerts** | `GET /api/alerts` | List notifications (`status`, `severity` filters) |
| | `PUT /api/alerts/:id` | Acknowledge or resolve an alert |
| **Analytics** | `GET /api/analytics/overview` | Aggregated KPIs & risk frequency distribution |
| | `GET /api/analytics/consumption` | Daily, weekly, and area-wise consumption + CSV rows |
| | `GET /api/analytics/distribution` | Historical allocation efficiency & shortage reduction |

---

## 6. Testing Instructions

1. **Math & Risk Engine Automated Unit Tests:**
   ```bash
   cd backend
   npm run test:math
   ```
2. **Frontend Production Build Verification:**
   ```bash
   cd frontend
   npm run build
   ```
3. **End-to-End B.Tech Demonstration Flow:**
   - Sign in on `/login` using the **Fill Demo Admin Credentials** button (`admin@smartgrid.io` / `Password@123`).
   - Observe the initial grid shortage on the **Overview Dashboard** (`450 MW` demand vs `400 MW` supply, `GRID-A01` Hospital in Critical state).
   - Navigate to **Electricity Monitoring** and test a simulated load tick.
   - Open **Linear Algebra Optimizer**, inspect the shortage, and click **Run Optimization**.
   - Review the **Vectors**, **Distribution Matrix**, and **Linear Equations** tabs to walk through the step-by-step math, before/after risk transition, and MongoDB-saved optimization history.
   - Visit **Blackout Risk & Alerts** and **Analytics & Reports** to acknowledge alerts and export CSV reports.
