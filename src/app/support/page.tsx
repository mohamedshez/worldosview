import type { Metadata } from 'next';
import Link from 'next/link';
import { DocumentPage, DocumentSection } from '@/components/DocumentPage';

export const metadata: Metadata = {
  title: 'Support',
  description: 'Get help with the WorldOSView mobile app and website.',
  alternates: { canonical: '/support' },
};

export default function SupportPage() {
  return (
    <DocumentPage title="Support" intro={<p>Help with the WorldOSView app and website.</p>}>
      <DocumentSection title="Contact us">
        <p>Report a problem or ask a question on <a href="https://github.com/mohamedshez/worldosview/issues">our GitHub issues page</a>. Say which device and app version you use; the version is at the bottom of Settings. Issues are public, so leave out personal details.</p>
      </DocumentSection>
      <DocumentSection title="Common questions">
        <ul>
          <li><strong>The map or feed is empty.</strong> Check your connection, and that the layers are turned on in Settings. Public sources are sometimes delayed or unavailable.</li>
          <li><strong>The app says CACHED or OFFLINE.</strong> It is showing the last data it received and updates when the connection returns.</li>
          <li><strong>The location button does nothing useful.</strong> Allow location for WorldOSView in your device settings. The app works without it.</li>
          <li><strong>How do I delete my data?</strong> Clear recent searches in Settings, remove saved items in Saved, or delete the app. See the <Link href="/privacy">privacy policy</Link>.</li>
        </ul>
      </DocumentSection>
      <DocumentSection title="Not for emergencies">
        <p>WorldOSView shows public information that can be late, incomplete or wrong. Follow your local authorities for warnings and safety advice.</p>
      </DocumentSection>
    </DocumentPage>
  );
}
