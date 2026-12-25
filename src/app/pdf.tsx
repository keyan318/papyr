import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import PdfDom from '@/components/book/pdf-dom';
import { FOUND, JournalLoader } from '@/components/library/journal-loader';
import { Body, Button } from '@/components/library/ui';
import { paper } from '@/lib/colors';
import { keepPlace, pdfInHand, pdfTitle, placeIn, putAway } from '@/lib/reading';

/** A PDF, read as a book. It is lent by the device for as long as this screen is open. */
export default function PdfScreen() {
  const insets = useSafeAreaInsets();
  const [pdf] = useState(pdfInHand);
  const [openAt] = useState(() => (pdf && placeIn(pdf)?.page) || 1);
  const [progress, setProgress] = useState(0);
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  useEffect(() => () => void (pdf && putAway(pdf)), [pdf]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {pdf ? (
        <>
          <PdfDom
            title={pdfTitle(pdf.name)}
            size={pdf.size}
            openAt={openAt}
            read={pdf.read}
            turned={async (page, pages) => keepPlace(pdf, page, pages)}
            progress={async (amount) => setProgress((p) => Math.max(p, amount))}
            close={async () => leave()}
            dom={{ style: styles.web, scrollEnabled: false, bounces: false, contentInsetAdjustmentBehavior: 'never' }}
          />
          <JournalLoader label="Opening your PDF" progress={Math.max(FOUND, progress)} />
        </>
      ) : (
        <View style={styles.missing}>
          <Body centered>Papyr doesn’t keep your PDFs, so this one has to be opened again. Your page is remembered.</Body>
          <Button label="Back to your library" onPress={() => router.replace('/')} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  web: { flex: 1, backgroundColor: paper },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, paddingHorizontal: 32 },
});
