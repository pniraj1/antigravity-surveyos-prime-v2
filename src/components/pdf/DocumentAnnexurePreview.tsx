'use client';
import { PDFViewer } from '@react-pdf/renderer';
import { DocumentAnnexureDocument } from './DocumentAnnexureDocument';

import type { ClaimData } from '@/types';
import { useProfileStore } from '@/stores/profile-store';
import { buildAnnexureProfile } from '@/lib/photos/document-annexure';

interface Props {
  claim: ClaimData;
}

export function DocumentAnnexurePreview({ claim }: Props) {
  const profile = useProfileStore(s => s.profile);

  const annexureProfile = buildAnnexureProfile(profile);

  return (
    <PDFViewer
      style={{
        // A4-shaped box as tall as the screen, so the viewer's fit-to-width shows one whole page.
        width:        'min(100%, calc((100dvh - 156px) / 1.414 + 32px))',
        height:       'calc(100dvh - 100px)',
        border:       'none',
        borderRadius: '6px',
      }}
      className="block mx-auto"
      showToolbar
    >
      <DocumentAnnexureDocument claim={claim} profile={annexureProfile} />
    </PDFViewer>
  );
}
