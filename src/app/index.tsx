import { Redirect } from 'expo-router';
import { useAppStore } from '@/store/app-store';

// El layout raíz ya esperó a restaurar la sesión: en una emergencia se entra directo, sin animación.
export default function Index() {
  const userId = useAppStore((s) => s.userId);
  return <Redirect href={userId ? '/(tabs)/inicio' : '/welcome'} />;
}
