import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';

import { BookCover } from '@/components/library/book-cover';
import { GuideRow } from '@/components/library/guide-row';
import { Ledge } from '@/components/library/ledge';
import { MarcusWelcome } from '@/components/library/marcus-welcome';
import { ownBooks, OwnRow } from '@/components/library/own-row';
import { ReadPdf } from '@/components/library/read-pdf';
import { PlaceCard } from '@/components/library/place-card';
import { AskToSave } from '@/components/library/save-online';
import { Streak } from '@/components/library/streak';
import { Body, Button, Subhead } from '@/components/library/ui';
import { fonts, ink, muted, paper, sheet } from '@/lib/colors';
import { creditOf, guideTitle, type Guide } from '@/lib/guided';
import { isBlank, pageCount, type Book, type DocNode, type Reader } from '@/lib/model';
import { PLACES } from '@/lib/places';
import { writtenTimes } from '@/lib/streak';
import { TEMPLATES } from '@/lib/templates';
import { trackerText } from '@/lib/trackers';
import { useWide } from '@/lib/wide';

const GAP = 14;
const PAD = 22;
const DAY = 24 * 60 * 60 * 1000;
const open = (b: Book) => router.push({ pathname: '/book/[id]', params: { id: b.id } });
const organize = (b: Book) => router.push({ pathname: '/organize/[id]', params: { id: b.id } });

const wordsIn = (n: DocNode | null | undefined): string => (n ? `${n.text ?? ''}${trackerText(n)} ${(n.content ?? []).map(wordsIn).join(' ')}` : '');
/** Journals with every word of the search somewhere in their name or their pages. */
function find(books: Book[], search: string) {
  const wanted = search.toLowerCase().split(/\s+/).filter(Boolean);
  return books.filter((b) => {
    const all = [b.title, ...b.pages.map((p) => `${p.title} ${wordsIn(p.doc)}`)].join(' ').toLowerCase();
    return wanted.every((w) => all.includes(w));
  });
}

const Card = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => <View style={[styles.card, style]}>{children}</View>;

function Cover({ book, width }: { book: Book; width: number }) {
  return (
    <Pressable onPress={() => open(book)} onLongPress={() => organize(book)} accessibilityRole="button" accessibilityLabel={`Open ${book.title}`} accessibilityHint="Hold to move or delete">
      <BookCover book={book} width={width} />
    </Pressable>
  );
}

function Count({ n, name }: { n: number; name: string }) {
  return (
    <Card style={styles.count}>
      <Text style={styles.figure}>{n}</Text>
      <Text style={styles.what}>{name}</Text>
    </Card>
  );
}

/** One dot a day, a column to a week, ending with this one. */
function Days({ times, weeks }: { times: number[]; weeks: number }) {
  const [today] = useState(() => new Date());
  const written = new Set(times.map((t) => new Date(t).toDateString()));
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7));
  const dayAt = (week: number, day: number) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - (weeks - 1 - week) * 7 + day);
  const lately = [...written].filter((d) => today.getTime() - new Date(d).getTime() < 30 * DAY).length;
  const total = lately === 1 ? '1 day in the last 30' : `${lately} days in the last 30`;
  return (
    <Card style={styles.grow}>
      <Subhead>Days you wrote</Subhead>
      <Body>{total}</Body>
      <View style={styles.dots} accessible accessibilityLabel={`Days you wrote: ${total}`}>
        {Array.from({ length: weeks }, (_, w) => (
          <View key={w} style={styles.week}>
            {Array.from({ length: 7 }, (_, d) => {
              const date = dayAt(w, d);
              return <View key={d} style={[styles.dot, date > today && styles.ahead, written.has(date.toDateString()) && styles.dotOn, date.toDateString() === today.toDateString() && styles.today]} />;
            })}
          </View>
        ))}
      </View>
    </Card>
  );
}

type Props = { books: Book[]; reader: Reader; guides: Guide[] };

/** Home on a tablet or a computer: everything at a glance, in cards. */
export function Dashboard({ books, reader, guides }: Props) {
  const { room, beside } = useWide();
  const [search, setSearch] = useState('');
  const line = beside ? styles.row : styles.stack;

  const [newest, ...others] = [...books].sort((a, b) => b.createdAt - a.createdAt);
  const pages = books.flatMap((b) => b.pages).filter((p) => !isBlank(p));
  const times = writtenTimes(books, reader);
  const lastPage = newest?.pages.findLast((p) => !isBlank(p));
  const found = search.trim() ? find(books, search) : undefined;

  const halved = beside ? { width: (room - GAP) / 2 } : undefined;
  const half = beside ? (room - GAP) / 2 : room;
  const fits = (space: number, each: number, gap: number) => Math.max(1, Math.floor((space - PAD * 2 + gap) / (each + gap)));
  const recent = others.slice(0, fits(room, 104, 16));
  const own = ownBooks(books);
  const shownGuides = guides.slice(0, fits(room, 128, 20));
  const places = Math.min(PLACES.length, fits(room, 128, 8));

  return (
    <ScrollView style={styles.screen} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { width: room }]}>
      <View style={styles.head}>
        <View style={styles.hello}>
          <MarcusWelcome books={books} reader={reader} large />
        </View>
        {/* Always at the top right: a search with no room beside it goes underneath. */}
        {!beside && <Streak />}
        {books.length > 0 && <TextInput value={search} onChangeText={setSearch} placeholder="Search your journals" placeholderTextColor="#5B6482" accessibilityLabel="Search your journals" inputMode="search" autoCorrect={false} style={[styles.search, !beside && styles.searchLow]} />}
        {beside && <Streak />}
      </View>

      <AskToSave />

      {found ? (
        <Card>
          <Subhead>{found.length === 0 ? 'No journals match' : found.length === 1 ? '1 journal' : `${found.length} journals`}</Subhead>
          {found.length === 0 && <Body>Try another word from a title or a page.</Body>}
          <View style={styles.found}>
            {found.map((b) => (
              <Cover key={b.id} book={b} width={120} />
            ))}
          </View>
        </Card>
      ) : (
        <>
          <View style={line}>
            <Card style={halved}>
              <Subhead>{newest ? 'Your newest journal' : 'Your library is empty'}</Subhead>
              <View style={styles.newest}>
                {newest ? <Cover book={newest} width={half >= 440 ? 176 : 136} /> : <View style={styles.ghost} />}
                <View style={styles.about}>
                  {newest && <Text style={styles.title}>{newest.title}</Text>}
                  <Body>{newest ? `${pageCount(newest)}${lastPage?.title ? `. You last wrote “${lastPage.title}”.` : '.'}` : 'Choose a cover, give it a name, and it will stand here.'}</Body>
                  <View style={styles.action}>{newest ? <Button label={lastPage ? 'Keep writing' : 'Start writing'} onPress={() => open(newest)} /> : <Button label="Make a journal" onPress={() => router.push('/new')} />}</View>
                </View>
              </View>
            </Card>
            <View style={[styles.stack, halved]}>
              <View style={styles.row}>
                <Count n={books.length} name={books.length === 1 ? 'journal' : 'journals'} />
                <Count n={pages.length} name={pages.length === 1 ? 'page written' : 'pages written'} />
              </View>
              <Days times={times} weeks={Math.min(26, fits(half, 13, 7))} />
            </View>
          </View>

          {recent.length > 0 && (
            <Card style={styles.standing}>
              <View style={styles.top}>
                <Subhead>Recent journals</Subhead>
                <Button kind="quiet" label="See all" onPress={() => router.navigate('/shelf')} />
              </View>
              <View style={styles.books}>
                {recent.map((b) => (
                  <Cover key={b.id} book={b} width={104} />
                ))}
              </View>
              <Ledge last />
            </Card>
          )}

          {own.length > 0 && (
            <Card style={styles.standing}>
              <View style={styles.top}>
                <View style={styles.fill}>
                  <Subhead>My journals</Subhead>
                  <Body>The ones you made yourself.</Body>
                </View>
                <Button kind="quiet" label="See all" onPress={() => router.navigate('/shelf')} />
              </View>
              <OwnRow books={own} width={104} pad={PAD} last />
            </Card>
          )}

          <Card style={styles.standing}>
            <View style={styles.templates}>
              <Subhead>Journal templates</Subhead>
              <Body>Set up for the gym, running, code and more. Each new page is ready to fill in.</Body>
            </View>
            <GuideRow guides={TEMPLATES} last />
          </Card>

          <Card style={styles.standing}>
            <View style={styles.top}>
              <View style={styles.fill}>
                <Subhead>Guided journals</Subhead>
                <Body>The questions are already printed. You bring the answers.</Body>
              </View>
              <Button kind="quiet" label="See all" onPress={() => router.push('/guided')} />
            </View>
            <View style={[styles.books, styles.spread]}>
              {shownGuides.map((g) => (
                <Pressable key={g.id} onPress={() => router.push({ pathname: '/guided/[id]', params: { id: g.id } })} accessibilityRole="button" accessibilityLabel={`${guideTitle(g)}. ${creditOf(g)}`} style={({ pressed }) => pressed && styles.pressed}>
                  <BookCover book={{ title: guideTitle(g), cloth: '', ink: '', guideId: g.id }} width={128} />
                </Pressable>
              ))}
            </View>
            <Ledge last />
          </Card>

          <Card>
            <Subhead>Places to write</Subhead>
            <Body>Take a journal somewhere, and write it there.</Body>
            <View style={styles.places}>
              {PLACES.map((p) => (
                <PlaceCard key={p.id} place={p} width={(room - PAD * 2 + 10 - 8 * (places - 1)) / places - 0.5} onPress={() => router.push({ pathname: '/places/[id]', params: { id: p.id } })} />
              ))}
            </View>
          </Card>

          <Card style={styles.slim}>
            <ReadPdf reading={reader.reading} />
          </Card>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  content: { paddingTop: 26, paddingBottom: 36, gap: GAP, alignSelf: 'center' },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16, marginBottom: 10 },
  hello: { flexGrow: 1, flexShrink: 1, flexBasis: 360 },
  search: { width: 280, minHeight: 50, borderRadius: 25, paddingHorizontal: 22, backgroundColor: sheet, color: ink, fontFamily: fonts.sans, fontSize: 16 },
  searchLow: { width: '100%' },
  row: { flexDirection: 'row', gap: GAP },
  stack: { gap: GAP },
  fill: { flex: 1, minWidth: 0 },
  grow: { flexGrow: 1 },
  card: { borderRadius: 24, padding: PAD, backgroundColor: sheet },
  newest: { flexDirection: 'row', alignItems: 'flex-end', gap: 26, marginTop: 18, flexGrow: 1 },
  about: { flex: 1, minWidth: 0, gap: 6 },
  title: { fontFamily: fonts.serifDisplay, fontSize: 28, lineHeight: 34, color: ink },
  action: { alignItems: 'flex-start', marginTop: 10 },
  ghost: { width: 150, height: 217, borderWidth: 2, borderStyle: 'dashed', borderColor: ink, opacity: 0.35, borderRadius: 5 },
  count: { flex: 1, paddingVertical: 16 },
  slim: { paddingVertical: 14 },
  figure: { fontFamily: fonts.serifDisplay, fontSize: 38, lineHeight: 46, color: ink },
  what: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: muted },
  dots: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  week: { gap: 7 },
  dot: { width: 13, height: 13, borderRadius: 7, backgroundColor: '#D6DFEA' },
  dotOn: { backgroundColor: '#2F49A6' },
  ahead: { opacity: 0 },
  today: { borderWidth: 2, borderColor: '#EDB02E' },
  pressed: { opacity: 0.85 },
  // The ledge runs from one side of the card to the other.
  standing: { paddingHorizontal: 0, paddingBottom: 0, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: PAD, paddingRight: 6 },
  books: { flexGrow: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 16, paddingHorizontal: PAD, paddingTop: 14 },
  templates: { paddingHorizontal: PAD },
  spread: { justifyContent: 'space-between' },
  found: { flexDirection: 'row', flexWrap: 'wrap', gap: 20, marginTop: 16 },
  places: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, rowGap: 14, marginTop: 14, marginHorizontal: -5 },
});
