import { app } from './app.js';

const PORT = Number(process.env.PORT) || 5000;

app.listen(PORT, () => {
  console.log(`MediSlot API running locally on http://localhost:${PORT}`);
});
