import { environment } from '../../../environments/environment';

/**
 * URL base de la API. Centralizado para que cada feature service la consuma
 * sin volver a importar environment.
 */
export const API_BASE = environment.apiUrl;
