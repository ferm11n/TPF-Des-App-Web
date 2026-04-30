import { DestroyRef, inject, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

/**
 * Mantiene un signal sincronizado con un query param de la URL.
 *
 * - Lee el valor inicial del param.
 * - Cuando el signal cambia, actualiza la URL (replaceUrl, sin pushear historial).
 * - Cuando el param cambia (navegación), actualiza el signal.
 *
 * @param signal — el signal a sincronizar
 * @param paramName — nombre del query param
 * @param defaultValue — valor para "ausente" (cuando coincide, no se persiste en URL)
 */
export function syncSignalWithQueryParam<T extends string>(
  signal: WritableSignal<T>,
  paramName: string,
  defaultValue: T,
): void {
  const route = inject(ActivatedRoute);
  const router = inject(Router);
  const destroyRef = inject(DestroyRef);

  // Inicializar desde URL
  const initial = route.snapshot.queryParamMap.get(paramName);
  if (initial !== null) {
    signal.set(initial as T);
  }

  // URL → signal (navegación atrás/adelante)
  route.queryParamMap.pipe(takeUntilDestroyed(destroyRef)).subscribe((map) => {
    const value = (map.get(paramName) ?? defaultValue) as T;
    if (value !== signal()) {
      signal.set(value);
    }
  });

  // signal → URL: usamos un MutationObserver-like via effect en el caller.
  // Para mantener el helper simple, exponemos un método dedicado:
}

/**
 * Helper para escribir desde el signal a la URL. Llamar manualmente cada vez
 * que el setter del signal cambia (típicamente en getters/setters proxy).
 */
export function writeQueryParam(
  router: Router,
  route: ActivatedRoute,
  params: Record<string, string | null>,
): void {
  const merged: Record<string, string | null> = {};
  for (const [k, v] of Object.entries(params)) {
    merged[k] = v && v.length > 0 ? v : null;
  }
  router.navigate([], {
    relativeTo: route,
    queryParams: merged,
    queryParamsHandling: 'merge',
    replaceUrl: true,
  });
}
