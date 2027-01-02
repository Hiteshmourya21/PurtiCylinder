import { MapsLinkService } from './maps-link.service';

const redirectTo = (location: string | null) =>
  ({ headers: new Headers(location ? { location } : {}), body: null }) as unknown as Response;

describe('MapsLinkService', () => {
  const service = new MapsLinkService();
  let fetchMock: jest.SpyInstance;
  beforeEach(() => (fetchMock = jest.spyOn(global, 'fetch')));
  afterEach(() => fetchMock.mockRestore());

  it('returns where a short link leads, and does not open that page', async () => {
    fetchMock.mockResolvedValueOnce(redirectTo('https://www.google.com/maps?q=28.61,77.2'));
    await expect(service.expand('https://maps.app.goo.gl/abc')).resolves.toEqual({
      url: 'https://www.google.com/maps?q=28.61,77.2',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns the long link of a named place, which has no numbers', async () => {
    const url =
      'https://www.google.com/maps/place/Some+School/data=!4m2!3m1!1s0x3962fd86259a2961:0xee1a!18m1!1e1';
    fetchMock.mockResolvedValueOnce(redirectTo(url));
    await expect(service.expand('https://maps.app.goo.gl/abc')).resolves.toEqual({ url });
  });

  it.each([
    'http://maps.app.goo.gl/abc',
    'https://maps.app.goo.gl:8080/abc',
    'https://maps.app.goo.gl.evil.test/abc',
    'https://user@evil.test/maps.app.goo.gl',
    'https://goo.gl/other',
    'http://169.254.169.254/latest/meta-data',
    'http://localhost:5000/api',
    'not a link',
  ])('never calls %s', async (link) => {
    await expect(service.expand(link)).rejects.toMatchObject({ response: { code: 'MAP_LINK_UNREADABLE' } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not follow a short link to any other host', async () => {
    fetchMock.mockResolvedValueOnce(redirectTo('http://169.254.169.254/'));
    await service.expand('https://maps.app.goo.gl/abc');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('says so when Google does not answer or the link is dead', async () => {
    fetchMock.mockRejectedValueOnce(new Error('timeout'));
    await expect(service.expand('https://maps.app.goo.gl/abc')).rejects.toMatchObject({
      response: { code: 'MAP_LINK_UNREACHABLE' },
    });
    fetchMock.mockResolvedValueOnce(redirectTo(null));
    await expect(service.expand('https://maps.app.goo.gl/abc')).rejects.toMatchObject({
      response: { code: 'MAP_LINK_UNREADABLE' },
    });
  });
});
