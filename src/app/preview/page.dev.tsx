'use client';
import dynamic from 'next/dynamic';
import { notFound } from 'next/navigation';

const PreviewHarness = dynamic(
  () => import('../../../tests/harness').then(module => module.PreviewHarness),
  { ssr: false, loading: () => null },
);

export default function PreviewPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <PreviewHarness />;
}
