'use client';
import dynamic from 'next/dynamic';

const AdminPortal = dynamic(() => import('./AdminPortal'), { ssr: false, loading: () => null });

export default function Portal() {
  return <AdminPortal />;
}
