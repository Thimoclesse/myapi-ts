import express, { Request, Response } from 'express';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 8080;
const SERVICE2_URL = process.env.SERVICE2_URL || 'http://myapi-service2:8081';

app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// ── Data ─────────────────────────────────────────────────────────────────────

interface MenuItem {
  id: number;
  name: string;
  category: 'burger' | 'side' | 'drink' | 'dessert';
  price: number;
  emoji: string;
  calories: number;
}

const menu: MenuItem[] = [
  { id: 1,  name: 'Big Mac',             category: 'burger',  price: 5.90, emoji: '🍔', calories: 550 },
  { id: 2,  name: 'McChicken',           category: 'burger',  price: 4.90, emoji: '🍗', calories: 400 },
  { id: 3,  name: 'Double Cheeseburger', category: 'burger',  price: 4.50, emoji: '🍔', calories: 450 },
  { id: 4,  name: 'Filet-O-Fish',        category: 'burger',  price: 5.20, emoji: '🐟', calories: 380 },
  { id: 5,  name: 'French Fries (L)',    category: 'side',    price: 2.90, emoji: '🍟', calories: 490 },
  { id: 6,  name: 'McNuggets x6',        category: 'side',    price: 4.50, emoji: '🍗', calories: 270 },
  { id: 7,  name: 'Coca-Cola (L)',       category: 'drink',   price: 2.50, emoji: '🥤', calories: 200 },
  { id: 8,  name: 'Sprite (L)',          category: 'drink',   price: 2.50, emoji: '🫧', calories: 190 },
  { id: 9,  name: 'McFlurry Oreo',      category: 'dessert', price: 3.20, emoji: '🍦', calories: 340 },
  { id: 10, name: 'Apple Pie',           category: 'dessert', price: 1.80, emoji: '🥧', calories: 250 },
];

// ── Routes ────────────────────────────────────────────────────────────────────

app.get('/api/hello', (req: Request, res: Response) => {
  res.json({ message: 'Je suis super fier de mon TP' });
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

app.get('/api/info', (req: Request, res: Response) => {
  res.json({
    service: 'myapi-ts',
    version: '1.0.0',
    authors: ['Théotime Huybrechts', 'Mathis Lair'],
    uptime_seconds: Math.floor(process.uptime()),
    node_version: process.version,
    environment: process.env.NODE_ENV || 'development',
  });
});

app.get('/api/menu', (req: Request, res: Response) => {
  const { category } = req.query;
  const result = category ? menu.filter((item) => item.category === category) : menu;
  res.json(result);
});

// ── Proxy → Service 2 (orders) ────────────────────────────────────────────────

app.post('/api/order', async (req: Request, res: Response) => {
  try {
    const response = await fetch(`${SERVICE2_URL}/api/order`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body),
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    res.status(503).json({ error: 'Order service unavailable', details: String(err) });
  }
});

app.get('/api/orders', async (req: Request, res: Response) => {
  try {
    const response = await fetch(`${SERVICE2_URL}/api/orders`);
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(503).json({ error: 'Order service unavailable', details: String(err) });
  }
});

app.get('/api/orders/:number', async (req: Request, res: Response) => {
  try {
    const response = await fetch(`${SERVICE2_URL}/api/orders/${req.params.number}`);
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (err) {
    res.status(503).json({ error: 'Order service unavailable', details: String(err) });
  }
});

// ── Start ─────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`Service1 running on port ${PORT}`);
});
