import { File, FileMode } from 'expo-file-system';
import { Platform } from 'react-native';

import { toText } from '@/lib/pdf-bytes';

/** A PDF someone is reading. Papyr looks at the parts it needs and never keeps a copy. */
export type OpenPdf = {
  name: string;
  size: number;
  /** Where the original can be found again without asking. Only Android allows this. */
  uri?: string;
  /** Some of its bytes, as text. */
  read: (from: number, to: number) => Promise<string>;
  close: () => void;
};

/** Holds a file open for reading. */
function hold(file: File): OpenPdf {
  const name = file.name;
  const handle = file.open(FileMode.ReadOnly);
  // An iPhone only hands over a temporary copy. Deleting it now, while it's held open, means it's gone
  // for good the moment reading stops, even if Papyr is closed without warning.
  if (Platform.OS === 'ios') file.delete();
  return {
    name,
    size: handle.size ?? 0,
    uri: Platform.OS === 'android' ? file.uri : undefined,
    read: async (from, to) => {
      handle.offset = from;
      // Read in one go, so that two requests can't move each other's place.
      return toText(handle.readBytesSync(to - from));
    },
    close: () => handle.close(),
  };
}

/** Asks for a PDF. Undefined if they changed their mind. */
export async function pickPdf(): Promise<OpenPdf | undefined> {
  const { canceled, result } = await File.pickFileAsync({ mimeTypes: 'application/pdf' });
  return canceled ? undefined : hold(result);
}

/** Opens the same file as last time, if it's still where it was. */
export function reopenPdf(uri?: string): OpenPdf | undefined {
  if (!uri) return undefined;
  try {
    return hold(new File(uri));
  } catch {
    return undefined;
  }
}
