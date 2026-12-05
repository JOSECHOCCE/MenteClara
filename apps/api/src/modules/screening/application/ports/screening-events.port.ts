import type { ScreeningSseEvent } from '@campusmente/contracts';

/** Token de inyección hexagonal para publicación/suscripción de eventos SSE de tamizajes. */
export const SCREENING_EVENTS_PORT = Symbol('SCREENING_EVENTS_PORT');

export type ScreeningEventUnsubscribe = () => Promise<void>;

export interface ScreeningEventsPort {
  /** Persiste el estado final en `mc:sse:state:{id}` y publica en `mc:pubsub:screening:{id}`. */
  publishScreeningEvent(screeningId: string, payload: ScreeningSseEvent): Promise<void>;
  /** Consulta el estado cacheado en `mc:sse:state:{id}` para reconexiones inmediatas. */
  getLastScreeningEvent(screeningId: string): Promise<ScreeningSseEvent | null>;
  /** Suscribe un oyente al canal reactivo `mc:pubsub:screening:{id}` y devuelve su cleanup. */
  subscribeScreeningEvents(
    screeningId: string,
    onEvent: (payload: ScreeningSseEvent) => void,
  ): Promise<ScreeningEventUnsubscribe>;
}
