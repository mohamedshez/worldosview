import type { Metadata } from 'next';
import Link from 'next/link';
import { DocumentPage, DocumentSection } from '@/components/DocumentPage';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'What the WorldOSView mobile app and website send, to whom, and what stays on your device.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <DocumentPage
      title="Privacy policy"
      intro={<p>Last updated 25 December 2026. This covers the WorldOSView app for iPhone, iPad and Android, and the website at osint.shez.app.</p>}
    >
      <DocumentSection title="In short">
        <ul>
          <li>There are no accounts, no adverts and no tracking across other apps or websites.</li>
          <li>The mobile app has no analytics or crash-reporting service in it.</li>
          <li>We do not sell personal data.</li>
        </ul>
      </DocumentSection>

      <DocumentSection title="The mobile app: what stays on your device">
        <p>Your saved items, map layer choices, recent searches and copies of recent public data are kept in the app&apos;s own storage. You can clear recent searches in Settings and remove saved items in Saved. Deleting the app deletes all of it.</p>
      </DocumentSection>

      <DocumentSection title="The mobile app: your location">
        <p>Location is optional. The app asks only when you tap the location control or turn on the My location layer, and uses it only while the app is open, to centre the map and show your position.</p>
        <p>Your position is not sent to our server. The map does load the area you are looking at from the map provider, so after centring on you, that provider receives a request for the wider area around you.</p>
      </DocumentSection>

      <DocumentSection title="The mobile app: what is sent">
        <ul>
          <li><strong>Place searches.</strong> The text you type goes to our server, which passes it to Photon, a place search service, to find matches.</li>
          <li><strong>Region dossiers.</strong> When you open a place, its coordinates, rounded to about one kilometre, go to our server, which asks Nominatim (OpenStreetMap), Wikipedia and Wikidata about that place.</li>
          <li><strong>Events.</strong> Earthquake and fire data is requested from our server without any information about you.</li>
          <li><strong>Map tiles.</strong> The map loads directly from OpenFreeMap. With the flood zones layer on, flood tiles load from the Copernicus Emergency Management Service.</li>
        </ul>
        <p>Our server asks Photon, Nominatim, Wikipedia and Wikidata itself, so they do not receive your IP address.</p>
      </DocumentSection>

      <DocumentSection title="Our server">
        <p>The service is hosted by Vercel. As with any website, a request carries your IP address, device or browser type and the address requested, which can include a search text or coordinates. The host may keep these for a limited time in technical logs, for security and to fix faults. Answers may also be kept for a short time so that repeated requests are fast. We do not link any of this to a name or a profile.</p>
      </DocumentSection>

      <DocumentSection title="The website">
        <ul>
          <li>It uses Vercel Web Analytics to count visits.</li>
          <li>It loads fonts from Google, and map tiles and imagery from OpenFreeMap, Esri and, with the flood zones layer on, the Copernicus Emergency Management Service. Embedded videos come from YouTube once shown. These services receive your IP address.</li>
          <li>Anything you enter in a lookup tool, such as a domain, IP address or username, is sent through our server to the public sources that answer that lookup.</li>
          <li>When you ask for your approximate position by IP address, our server sends your IP address to an IP location service.</li>
          <li>Your display settings are kept in your browser.</li>
        </ul>
      </DocumentSection>

      <DocumentSection title="Children">
        <p>WorldOSView is not directed at children, and we do not knowingly collect personal data from them.</p>
      </DocumentSection>

      <DocumentSection title="Your choices and questions">
        <p>You can refuse or withdraw location access in your device settings; everything else keeps working. Depending on where you live, you may have the right to see, correct or delete personal data held about you, and to complain to your data protection authority. Because there are no accounts, we usually cannot tell which technical records are yours.</p>
        <p>To ask a question or make a request, see the <Link href="/support">support page</Link>. If this policy changes, the new version appears here with a new date.</p>
      </DocumentSection>
    </DocumentPage>
  );
}
