import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException, NotFoundAppException } from '../../common/exceptions/app.exception';

const MAX_HOPS = 3;
const TIMEOUT_MS = 6000;

// The only addresses this server ever opens. The link comes from a person, so
// anything wider would let them make the server call hosts of their choice.
const isShortLink = ({ protocol, hostname, port, pathname }: URL) =>
  protocol === 'https:' &&
  !port &&
  (hostname === 'maps.app.goo.gl' || (hostname === 'goo.gl' && pathname.startsWith('/maps/')));

/** Google Maps shares short links. The place is only in the long link they lead to. */
@Injectable()
export class MapsLinkService {
  /** Reads where the short link leads, without opening that page. */
  async expand(link: string): Promise<{ url: string }> {
    let url = this.parse(link);
    if (!isShortLink(url)) throw this.unreadable();
    for (let hop = 0; hop < MAX_HOPS && isShortLink(url); hop++) {
      const next = await this.redirectOf(url);
      if (!next) throw this.unreadable();
      url = this.parse(next, url);
    }
    return { url: url.toString() };
  }

  private parse(link: string, base?: URL): URL {
    try {
      return new URL(link, base);
    } catch {
      throw this.unreadable();
    }
  }

  private async redirectOf(url: URL): Promise<string | null> {
    try {
      const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) });
      await response.body?.cancel();
      return response.headers.get('location');
    } catch {
      throw new AppException(
        'MAP_LINK_UNREACHABLE',
        'Google Maps did not answer. Try again, or paste the numbers of the place.',
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  private unreadable() {
    return new NotFoundAppException(
      'MAP_LINK_UNREADABLE',
      'This link has no place in it. In Google Maps, press and hold on the place and copy the numbers.',
    );
  }
}
