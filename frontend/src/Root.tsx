import React from 'react';
import App from './App';
import { PublicDownloadPage } from './components/PublicDownloadPage';

const PUBLIC_LINK_ROUTE = /^\/s\/([a-f0-9-]+)$/i;

/** Pick the public-link page or the signed-in app from the URL. Kept out of
 *  `App` so that component's hooks always run in the same order. */
export function Root(): React.JSX.Element {
  const publicLinkMatch = window.location.pathname.match(PUBLIC_LINK_ROUTE);
  if (publicLinkMatch) {
    return <PublicDownloadPage token={publicLinkMatch[1]} />;
  }
  return <App />;
}
