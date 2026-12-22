import { Linking, ToastAndroid } from 'react-native';
import { WEB_BASE_URL } from '../config/appConfig';

const hostOf = (url: string) =>
  /^https?:\/\/(?:www\.)?([^/?#]+)/i.exec(url)?.[1].toLowerCase();

const ownHosts = new Set([hostOf(WEB_BASE_URL)]);

/** Call with the address the first page ended on: the site may have moved to a new domain. */
export function trustHost(url: string) {
  const host = hostOf(url);
  if (host) ownHosts.add(host);
}

export const isOwnPage = (url: string) =>
  url.startsWith('about:') || ownHosts.has(hostOf(url));

// Never handed to another app: they run code or read files of this one.
const UNSAFE = /^(?:javascript|data|blob|file|content):/i;

// Linking opens plain links only. An intent: link holds one, plus a web page to
// use when the app isn't installed.
export function linksInIntent(url: string): string[] {
  const [target, details = ''] = url
    .replace(/^intent:(?:\/\/)?/i, '')
    .split('#Intent;');
  const read = (key: string) =>
    details
      .split(';')
      .find(part => part.startsWith(`${key}=`))
      ?.slice(key.length + 1);
  const scheme = read('scheme');
  const fallback = read('S.browser_fallback_url');
  return [
    scheme && `${scheme}://${target}`,
    fallback && decodeURIComponent(fallback),
  ].filter(link => !!link) as string[];
}

/** Opens a link in the app that handles it: phone, UPI, WhatsApp, maps or browser. */
export async function openExternal(url: string): Promise<void> {
  const links = /^intent:/i.test(url) ? linksInIntent(url) : [url];
  for (const link of links) {
    if (UNSAFE.test(link)) continue;
    try {
      // Not canOpenURL first: since Android 11 it says no to apps that are there.
      await Linking.openURL(link);
      return;
    } catch {
      // No app for this one: try the next.
    }
  }
  ToastAndroid.show(
    'No app found to open this. / इसे खोलने वाला ऐप नहीं मिला।',
    ToastAndroid.LONG,
  );
}
