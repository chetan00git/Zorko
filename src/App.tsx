import { PwaStatusManager } from '@/components/pwa/PwaStatusManager';
import { CartProvider } from '@/features/cart';
import { AppRouter } from '@/router';

export function App() {
  return (
    <CartProvider>
      <AppRouter />
      <PwaStatusManager />
    </CartProvider>
  );
}

export default App;
