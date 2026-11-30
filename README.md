# Collaborative Trip Map & Debt Simplifier

Built for **MCA261IA — Full Stack Application Development (Lab SEE)** using the **MERN Stack + Socket.io + Leaflet**.

## Key Features
- **Interactive Route Map (`react-leaflet`)**: Click anywhere on the map to pin stops, view color-coded Day routes & Haversine distances, inspect the **Geographic Stay Hub (Centroid)**, and fall back gracefully to an offline grid mode if map tiles are unavailable.
- **Nearest-Neighbor Route Optimization**: Reorder stops per day using Haversine shortest-hop optimization and broadcast live savings across collaborators.
- **MongoDB `2dsphere` Geospatial Search**: Interactive `5–150 km` radius slider powering live `$nearSphere` queries around any stop or central hub.
- **Real-Time Multi-Tab Sync (`Socket.io`)**: Share a 6-character invite code (`COORG6`), see live online presence pills, receive live activity toast notifications, and ping map locations across tabs.
- **Minimum Cash Flow Debt Simplifier**: Stores amounts in integer paise (zero rounding drift), compares raw pairwise IOUs vs. optimal simplified transfers, renders an interactive SVG settlement network, and supports **WhatsApp summary copy** + **UPI QR settle-up**.
- **MongoDB Aggregation Analytics**: Compares planned itinerary estimates vs. actual expenses, category breakdowns, and Paid-vs-Share member charts with Recharts.

## Quick Start

```bash
# 1. Start local MongoDB (Docker)
npm run db:up

# 2. Install dependencies (if not already installed)
npm run install:all

# 3. Seed demo users + "Coorg & Bylakuppe Weekend Road Trip" (Code: COORG6)
npm run seed

# 4. Start Express API (:5000) + Vite React UI (:5173)
npm run dev
```

Open **`http://localhost:5173`** in two browser tabs!  
Sessions are stored per tab in `sessionStorage`, so you can sign into **Tab 1 as Rahul** and **Tab 2 as Ananya** (`demo1234` or 1-click demo buttons) inside the same browser window to test live sync.

## Automated Tests

```bash
npm test
npm run build
```
