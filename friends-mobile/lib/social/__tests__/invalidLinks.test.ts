import { parseSocialLinksJson, serializeSocialLinks, type SocialLink } from '../socialLinks';

const good: SocialLink = { platform: 'instagram', handle: '@agata' };
const roundTrip = (...links: unknown[]) => parseSocialLinksJson(serializeSocialLinks(links as SocialLink[]));

describe('one bad link never hides the others', () => {
  it('drops only the broken url and keeps the handle', () => {
    expect(roundTrip(good, { platform: 'facebook', handle: '@a', url: 'facebook.com/a' })).toEqual([
      good,
      { platform: 'facebook', handle: '@a' },
    ]);
  });
  it('keeps an unknown platform as "other", with its name', () => {
    expect(roundTrip(good, { platform: 'whatsapp', handle: '@a' })).toEqual([
      good,
      { platform: 'other', handle: '@a', label: 'whatsapp' },
    ]);
  });
  it('never keeps a url that is not http(s)', () => {
    expect(roundTrip({ ...good, url: 'javascript:alert(1)' })).toEqual([good]);
  });
  it('survives garbage in the stored list', () => {
    expect(parseSocialLinksJson(JSON.stringify([null, 5, { platform: 'instagram' }, good]))).toEqual([good]);
  });
});
