import { Observable } from 'rxjs';
import { ClassDetail, ClassList, Health, SessionList } from './generated';

/** Query parameters as the URL holds them: text values (SPEC.md 5.5). The server and the demo validate them. */
export type ClassListParams = Readonly<Record<string, string>>;

/** Query parameters of the sessions list, as the URL holds them (SPEC.md 5.5). */
export type SessionListParams = Readonly<Record<string, string>>;

/**
 * The only way the app asks for data (F-API-02, D-23). HttpBookingApi talks to Django, DemoBookingApi keeps everything
 * in the browser. The build configuration picks one (api.provider.ts and api.provider.demo.ts). A failed call is an
 * ApiError; a body that fails its validator is E_BAD_RESPONSE.
 */
export abstract class BookingApi {
  abstract listClasses(params?: ClassListParams): Observable<ClassList>;
  abstract getClass(slug: string): Observable<ClassDetail>;
  abstract listSessions(params?: SessionListParams): Observable<SessionList>;
  abstract health(): Observable<Health>;
}
