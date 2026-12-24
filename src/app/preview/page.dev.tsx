'use client';
import dynamic from 'next/dynamic';

const PreviewHarness = dynamic(
  () => import('../../../tests/harness').then(module => module.PreviewHarness),
  { ssr: false, loading: () => null },
);

export default function PreviewPage() {
  return <PreviewHarness />;
}
