import { redirect } from 'next/navigation';
import { session } from '../lib/api';

export default async function Home() {
  const current = await session();
  redirect(current ? '/dashboard' : '/login');
}
