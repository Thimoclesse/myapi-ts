import express, { Request, Response } from 'express';

const app = express();
const PORT = process.env.PORT || 8080;

app.get('/', (req: Request, res: Response) => {
  res.send('Je suis super fier de mon TP');
});

app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

app.get('/looser', (req: Request, res: Response) => {
  res.send('Théotime > Augustin et Romain');
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
