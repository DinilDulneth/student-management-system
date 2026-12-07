import type { ReactNode } from 'react';
import { Protected } from '@/components/Protected';

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Protected roles={['admin']}>{children}</Protected>;
}
