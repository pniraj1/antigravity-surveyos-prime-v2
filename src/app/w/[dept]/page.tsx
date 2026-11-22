import { notFound } from 'next/navigation';
import { Workspace } from '@/components/non-motor/Workspace';
import { isDepartment } from '@/lib/non-motor/departments';

export const dynamicParams = false;

export function generateStaticParams() {
  return ['engineering', 'fire', 'marine', 'misc'].map((dept) => ({ dept }));
}

export default async function Page({ params }: { params: Promise<{ dept: string }> }) {
  const { dept } = await params;
  if (!isDepartment(dept)) notFound();
  return <Workspace dept={dept} />;
}
