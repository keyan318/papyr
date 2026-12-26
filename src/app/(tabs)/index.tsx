import { Redirect, router } from 'expo-router';
import type { GenerateMetadataFunction } from 'expo-router/server';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { BookCover } from '@/components/library/book-cover';
import { Dashboard } from '@/components/library/dashboard';
import { GuideRow } from '@/components/library/guide-row';
import { Ledge } from '@/components/library/ledge';
import { MarcusWelcome } from '@/components/library/marcus-welcome';
import { ownBooks, OwnRow } from '@/components/library/own-row';
import { ReadPdf } from '@/components/library/read-pdf';
import { PlaceRow } from '@/components/library/place-card';
import { Body, Button, Subhead } from '@/components/library/ui';
import { fonts, ink, muted, paper } from '@/lib/colors';
import { GUIDES } from '@/lib/guided';
import { TEMPLATES } from '@/lib/templates';
import { isBlank, pageCount, type Book } from '@/lib/model';
import { suggestGuides } from '@/lib/onboarding';
import { AskToSave } from '@/components/library/save-online';
import { useBooks, useBooksLoaded, useFirstVisit, useReader } from '@/lib/store';
import { useWide } from '@/lib/wide';

/** What the website's front page says about itself. */
export const generateMetadata: GenerateMetadataFunction = async () => {
  const title = 'Papyr: a journal that opens like a real book';
  const description = 'Make journals with real covers, write in them alone or together, and share the ones you choose, with a song if you like. Free on iPhone, Android and your computer.';
  return { title, description, openGraph: { title, description, siteName: 'Papyr' } };
};

const RECENT = 7;
const ACROSS = 3;

const openBook = (b: Book) => router.push({ pathname: '/book/[id]', params: { id: b.id } });
const organize = (b: Book) => router.push({ pathname: '/organize/[id]', params: { id: b.id } });
const day = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** The books you made most recently, faced out on display ledges like a library's new arrivals. */
export default function HomeScreen() {
  const books = useBooks();
  const loaded = useBooksLoaded();
  const first = useFirstVisit();
  const reader = useReader();
  const { answers } = reader;
  const { width } = useWindowDimensions();
  const { wide } = useWide();

  if (first) return <Redirect href="/welcome" />;

  // What they told Marcus decides which journals stand first.
  const suited = answers?.mind ? suggestGuides(answers, GUIDES.length) : GUIDES;
  if (wide) return loaded ? <Dashboard books={books} reader={reader} guides={suited} /> : null;
  const recent = [...books].sort((a, b) => b.createdAt - a.createdAt).slice(0, RECENT);
  const [newest, ...others] = recent;
  const rows = Array.from({ length: Math.ceil(others.length / ACROSS) }, (_, i) => others.slice(i * ACROSS, (i + 1) * ACROSS));
  const room = Math.min(width, 640) - 40;
  const small = (room - 22 * (ACROSS - 1)) / ACROSS;
  const own = ownBooks(books);
  const lastPage = newest?.pages.findLast((p) => !isBlank(p));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: 4, paddingBottom: 48 }}>
      {loaded && <MarcusWelcome books={books} reader={reader} />}
      <AskToSave style={styles.ask} />

      {loaded && !newest && (
        <>
          <View style={[styles.display, styles.first]}>
            <View style={styles.ghost} />
            <View style={styles.beside}>
              <Subhead>Your library is empty</Subhead>
              <Body>Choose a cover, give it a name, and it will stand here.</Body>
              <View style={styles.action}>
                <Button label="Make a journal" onPress={() => router.push('/new')} />
              </View>
            </View>
          </View>
          <Ledge />
        </>
      )}

      {newest && (
        <>
          <View style={[styles.display, styles.first]}>
            <Pressable onPress={() => openBook(newest)} onLongPress={() => organize(newest)} accessibilityRole="button" accessibilityLabel={`Open ${newest.title}`} accessibilityHint="Hold to move or delete">
              <BookCover book={newest} width={Math.min(room * 0.46, 190)} />
            </Pressable>
            <View style={styles.beside}>
              <Subhead>Your newest journal</Subhead>
              <Body>
                {pageCount(newest)}
                {lastPage?.title ? `. You last wrote “${lastPage.title}”.` : '.'}
              </Body>
              <View style={styles.action}>
                <Button label={lastPage ? 'Keep writing' : 'Start writing'} onPress={() => openBook(newest)} />
              </View>
            </View>
          </View>
          <Ledge />
        </>
      )}

      {rows.length > 0 && (
        <View style={styles.head}>
          <Subhead>Recent journals</Subhead>
        </View>
      )}
      {rows.map((row) => (
        <View key={row[0].id}>
          <View style={[styles.display, styles.row]}>
            {row.map((b) => (
              <Pressable key={b.id} onPress={() => openBook(b)} onLongPress={() => organize(b)} accessibilityRole="button" accessibilityLabel={`Open ${b.title}`} accessibilityHint="Hold to move or delete">
                <Text style={styles.date}>{day(b.createdAt)}</Text>
                <BookCover book={b} width={small} />
              </Pressable>
            ))}
          </View>
          <Ledge />
        </View>
      ))}
      {books.length > RECENT && (
        <View style={styles.all}>
          <Button kind="quiet" label={`See all ${books.length} journals`} onPress={() => router.navigate('/shelf')} />
        </View>
      )}

      {own.length > 0 && (
        <>
          <View style={[styles.head, styles.guided]}>
            <Subhead>My journals</Subhead>
            <Body>The ones you made yourself.</Body>
          </View>
          <OwnRow books={own} width={small} />
        </>
      )}

      <View style={[styles.head, styles.guided]}>
        <Subhead>Journal templates</Subhead>
        <Body>Set up for the gym, running, code and more. Each new page is ready to fill in.</Body>
      </View>
      <GuideRow guides={TEMPLATES} />

      <View style={[styles.head, styles.guided]}>
        <Subhead>Guided journals</Subhead>
        <Body>Journals with the questions already printed. You bring the answers and the photos.</Body>
      </View>
      <GuideRow guides={suited} />
      <View style={styles.all}>
        <Button kind="quiet" label="Browse by subject" onPress={() => router.push('/guided')} />
      </View>

      <View style={[styles.head, styles.guided]}>
        <Subhead>Places to write</Subhead>
        <Body>Take a journal somewhere, and write it there.</Body>
      </View>
      <PlaceRow />

      <View style={[styles.head, styles.guided]}>
        <ReadPdf reading={reader.reading} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  ask: { marginHorizontal: 20, marginBottom: 20 },
  screen: { flex: 1, backgroundColor: paper },
  head: { paddingHorizontal: 20 },
  guided: { paddingTop: 24, gap: 4 },
  display: { paddingHorizontal: 20, flexDirection: 'row', width: '100%', maxWidth: 640, alignSelf: 'center' },
  first: { paddingTop: 20, gap: 22, alignItems: 'flex-end' },
  row: { paddingTop: 12, gap: 22 },
  beside: { flex: 1, paddingBottom: 20, gap: 6 },
  action: { alignItems: 'flex-start', marginTop: 8 },
  ghost: { width: 140, height: 203, borderWidth: 2, borderBottomWidth: 0, borderStyle: 'dashed', borderColor: ink, opacity: 0.35, borderTopRightRadius: 5, borderTopLeftRadius: 3 },
  date: { fontFamily: fonts.sans, fontSize: 13, color: muted, marginBottom: 5 },
  all: { alignItems: 'center' },
});
