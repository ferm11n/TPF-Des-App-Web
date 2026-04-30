import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { writeQueryParam } from './url-state';

describe('writeQueryParam', () => {
  let router: jest.Mocked<Router>;
  let route: ActivatedRoute;

  beforeEach(() => {
    router = { navigate: jest.fn() } as any;
    route = {} as ActivatedRoute;
  });

  it('escribe el valor en la URL', () => {
    writeQueryParam(router, route, { q: 'acme' });
    expect(router.navigate).toHaveBeenCalledWith([], {
      relativeTo: route,
      queryParams: { q: 'acme' },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });

  it('mapea string vacío a null para que se quite el param', () => {
    writeQueryParam(router, route, { q: '' });
    expect(router.navigate).toHaveBeenCalledWith(
      [],
      expect.objectContaining({
        queryParams: { q: null },
      }),
    );
  });

  it('preserva valores múltiples', () => {
    writeQueryParam(router, route, { q: 'x', status: 'active' });
    const call = router.navigate.mock.calls[0]![1] as any;
    expect(call.queryParams).toEqual({ q: 'x', status: 'active' });
  });
});
