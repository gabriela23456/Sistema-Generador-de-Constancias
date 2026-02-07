import { Injectable } from '@angular/core'; // Importa el decorador Injectable para hacer que este servicio sea inyectable
import { environment } from '../../../environments/environment';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { map, catchError } from 'rxjs/operators';
import { Observable, of } from 'rxjs';

export interface Notification {
  id_correspondencia_usuario: number;
  ct_usuario_id: number;
  nombre_usuario: string;
  curp: string;
  nombre_completo: string;
  fecha_correspondencia: string;
  fecha_relativa: string;
  folio_correspondencia: string;
  resumen_correspondencia: string;
}

interface NotificacionesResponse {
  success: boolean;
  notificacion: Notification[];
}

@Injectable({
    providedIn: 'root', // Hace que el servicio esté disponible a nivel de toda la aplicación
})
export class NotificacionesService {
  private apiUrlPromette = environment.apiUrlPromette;
  constructor(private http: HttpClient) {}

  consultarCorrespondenciaNotificaciones(id_usuario: number): Observable<Notification[]> {
    return this.http.post<NotificacionesResponse>(
      `${this.apiUrlPromette}/correspondencia/notificaciones`,
      {id_usuario}
    )
    .pipe(
      map(r => r?.notificacion ?? []),
      catchError(() => of([]))
    );
  }

}
