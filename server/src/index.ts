import 'dotenv/config';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT || 8080);
const app = createApp();

app.listen(PORT, () => {
  console.log(`MarketMate AI server listening on http://localhost:${PORT}`);
});
