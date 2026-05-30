import { JwtDecoderService } from './jwt-decoder.service';

describe('JwtDecoderService', () => {
  let service: JwtDecoderService;

  beforeEach(() => {
    service = new JwtDecoderService();
  });

  function makeToken(payload: object): string {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = btoa(JSON.stringify(payload));
    return `${header}.${body}.signature`;
  }

  it('decodifica un payload válido', () => {
    const token = makeToken({ sub: 'u1', role: 'admin', exp: 9999999999 });
    expect(service.decode<any>(token)).toEqual({
      sub: 'u1',
      role: 'admin',
      exp: 9999999999,
    });
  });

  it('devuelve null para tokens malformados', () => {
    expect(service.decode('invalid')).toBeNull();
    expect(service.decode('')).toBeNull();
    expect(service.decode('a.b')).toBeNull();
  });

  it('isExpired: true si exp ya pasó', () => {
    const past = Math.floor(Date.now() / 1000) - 100;
    const token = makeToken({ sub: 'u', exp: past });
    expect(service.isExpired(token)).toBe(true);
  });

  it('isExpired: false si exp es futuro', () => {
    const future = Math.floor(Date.now() / 1000) + 3600;
    const token = makeToken({ sub: 'u', exp: future });
    expect(service.isExpired(token)).toBe(false);
  });

  it('isExpired: true si no hay exp', () => {
    const token = makeToken({ sub: 'u' });
    expect(service.isExpired(token)).toBe(true);
  });
});
