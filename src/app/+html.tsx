import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { ARRIVE, WORKER } from '@/lib/inline';

const HIDE = `html{background:#D3DEE7}html.is-in{background:#1B2A5E}html.is-in .lp{visibility:hidden}`;

/** The page every screen of the website sits in. It only runs on the server. */
export default function Root({ children }: PropsWithChildren) {
  const { headNodes, bodyNodes, htmlAttributes, bodyAttributes } = useServerDocumentContext();
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <meta name="theme-color" content="#D3DEE7" />
        <meta name="apple-mobile-web-app-title" content="Papyr" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="apple-touch-icon" href="/icon-180.png" />
        <style dangerouslySetInnerHTML={{ __html: HIDE }} />
        <script dangerouslySetInnerHTML={{ __html: ARRIVE }} />
        {process.env.NODE_ENV === 'production' && <script dangerouslySetInnerHTML={{ __html: WORKER }} />}
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
