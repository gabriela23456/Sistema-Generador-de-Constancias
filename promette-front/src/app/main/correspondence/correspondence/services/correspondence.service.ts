// En promette-front/src/app/main/correspondence/correspondence/services/correspondence.service.ts

import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../../../../environments/environment';
import { map, switchMap } from 'rxjs/operators';
import { PersonalDataService } from './personal-data.service';
import { of } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class CorrespondenceService {
  private apiUrl = `${environment.apiUrlPromette}`;

  constructor(
    private http: HttpClient,
    private personalDataService: PersonalDataService
  ) {}

  // Método especial para guardar correspondencia usando la ruta real del backend
  createCorrespondence(formData: FormData) {
    return this.http.post(
      `${this.apiUrl}/correspondencia/registroCorrespondencia`,
      formData
    );
  }

  getClasificacionPrioridad() {
    return this.http.get(
      `${this.apiUrl}/correspondencia/clasificacionPrioridad`
    );
  }

  getFormaEntrega() {
    return this.http.get(`${this.apiUrl}/correspondencia/formaEntrega`);
  }

  /**
   * Actualiza una correspondencia existente (edición)
   * PUT /correspondencia/correspondencia/editar-observaciones
   * @param formData FormData con los campos y archivo PDF (opcional)
   */
  updateCorrespondence(formData: FormData) {
    return this.http.put(
      `${this.apiUrl}/correspondencia/correspondencia/editar-observaciones`,
      formData
    );
  }

  deleteCorrespondence(id: number) {
    return this.http.delete(`${this.apiUrl}/eliminarCorrespondencia/${id}`);
  }

  // Nuevo método para filtrar correspondencias por ID
  filterCorrespondences(filtros: any) {
    return this.http.post(
      `${this.apiUrl}/correspondencia/correspondencia`,
      filtros
    );
  }

  getObservacionesById(id_correspondencia_usuario: number) {
    return this.http.get(
      `${this.apiUrl}/correspondencia/observaciones/${id_correspondencia_usuario}`
    );
  }

  editarObservaciones(payload: any) {
    return this.http.post(
      `${this.apiUrl}/correspondencia/editarobservaciones`,
      payload
    );
  }

  getEstadosCorrespondencia() {
    return this.http.get(
      `${this.apiUrl}/correspondencia/estadosCorrespondencia`
    );
  }

  // Se usa el endpoint del backend para buscar personas por área, puesto o nombre
  obtenerUsuarios(query: string) {
    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });
    const params = new HttpParams().set('term', query || '');
    return this.http
      .get<any>(`${this.apiUrl}/correspondencia/buscarPersonalOC`, {
        headers,
        params,
      })
      .pipe(
        map((res) => {
          // Si la respuesta tiene el formato {data: {centro_computo: [], rupeet: []}}
          if (res?.data && typeof res.data === 'object' && !Array.isArray(res.data)) {
            const centroComputo = Array.isArray(res.data.centro_computo) ? res.data.centro_computo : [];
            const rupeet = Array.isArray(res.data.rupeet) ? res.data.rupeet : [];
            // Devolver un objeto con ambos arrays para que el componente pueda filtrar
            return { centro_computo: centroComputo, rupeet: rupeet };
          }
          // Fallback al formato anterior
          const base = Array.isArray(res)
            ? res
            : Array.isArray(res?.data)
            ? res.data
            : Array.isArray(res?.resultados)
            ? res.resultados
            : [];
          return base;
        })
      );
  }

  // Nuevo método que integra la API externa de datos de personal
  obtenerUsuariosConAPIExterna(query: string) {
    return this.personalDataService.obtenerDatosPersonal(query).pipe(
      map(personalData => {
        // Formatear los datos para que sean compatibles con el componente existente
        return this.personalDataService.formatearDatosPersonal(personalData);
      })
    );
  }

  // Método híbrido que combina ambas fuentes de datos
  obtenerUsuariosHibrido(query: string) {
    // Intentar primero con la API externa
    return this.obtenerUsuariosConAPIExterna(query).pipe(
      switchMap(externalData => {
        // Si hay datos de la API externa, usarlos
        if (externalData && externalData.length > 0) {
          return of(externalData);
        }
        // Si no hay datos, usar la API interna como fallback
        return this.obtenerUsuarios(query);
      })
    );
  }

  // Método para obtener todos los usuarios/remitentes con área y puesto
  obtenerTodosLosRemitentes() {
    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });
    // Enviamos un query vacío para traer todos
    return this.http
      .post<any>(
        `${this.apiUrl}/correspondencia/areaPuestoNombre`,
        { query: '' },
        { headers }
      )
      .pipe(
        map((res) => {
          if (Array.isArray(res)) return res;
          if (res && typeof res === 'object') {
            if (Array.isArray(res.data)) return res.data;
            if (Array.isArray(res.personas)) return res.personas;
            if (Array.isArray(res.resultados)) return res.resultados;
          }
          return [];
        })
      );
  }

  // Método para obtener el PDF de correspondencia usando el nuevo endpoint seguro
  getCorrespondenceDocument(fileRoute: string) {
    const token =
      localStorage.getItem('token') || sessionStorage.getItem('token');
    let headers = new HttpHeaders();
    if (token) {
      headers = headers.append('Authorization', `Bearer ${token}`);
    }
    const url = `${this.apiUrl}/correspondencia/Documentscorrespondencia/${fileRoute}`;
    return this.http.get(url, { responseType: 'blob', headers });
  }

  // Método para exportar correspondencias a Excel en el módulo de correspondencia principal
  exportToExcel() {
    const token =
      localStorage.getItem('token') || sessionStorage.getItem('token');
    let headers = new HttpHeaders();
    if (token) {
      headers = headers.append('Authorization', `Bearer ${token}`);
    }
    return this.http.get(`${this.apiUrl}/excel/correspondencias/excel`, {
      responseType: 'arraybuffer',
      headers,
    });
  }

  // Método para exportar correspondencias diarias (por fechas)
  exportExcelByDates(startDate: string, endDate: string) {
    const token =
      localStorage.getItem('token') || sessionStorage.getItem('token');
    let headers = new HttpHeaders();
    if (token) {
      headers = headers.append('Authorization', `Bearer ${token}`);
    }

    const params = new HttpParams()
      .set('startDate', startDate)
      .set('endDate', endDate);

    return this.http.get(`${this.apiUrl}/excel/correspondencias/diarias`, {
      responseType: 'arraybuffer',
      headers,
      params,
    });
  }

  // Método para exportar correspondencias mensuales
  exportExcelMonthly() {
    const token =
      localStorage.getItem('token') || sessionStorage.getItem('token');
    let headers = new HttpHeaders();
    if (token) {
      headers = headers.append('Authorization', `Bearer ${token}`);
    }

    return this.http.get(`${this.apiUrl}/excel/correspondencias/mensuales`, {
      responseType: 'arraybuffer',
      headers,
    });
  }

  // Método correcto para obtener el resumen de correspondencia por área
  obtenerResumenPorArea(fecha?: string, rl_usuario_puesto_id?: number) {
    const token = localStorage.getItem('token');
    const headers = new HttpHeaders({
      Authorization: `Bearer ${token}`,
    });
    let url = `${this.apiUrl}/correspondencia/correspondenciaArea`;
    const params: string[] = [];
    if (fecha) {
      params.push(`fechaInicio=${encodeURIComponent(fecha)}`);
    }
    if (rl_usuario_puesto_id) {
      params.push(
        `rl_usuario_puesto_id=${encodeURIComponent(rl_usuario_puesto_id)}`
      );
    }
    if (params.length > 0) {
      url += `?${params.join('&')}`;
    }
    return this.http.get<any>(url, { headers }).pipe(map((res) => res));
  }

  /**
   * Descarga el Acuse de correspondencia generado por el backend
   */
  downloadCorrespondencePdf(id_correspondencia: number) {
    const token =
      localStorage.getItem('token') || sessionStorage.getItem('token');
    let headers = new HttpHeaders();
    if (token) {
      headers = headers.append('Authorization', `Bearer ${token}`);
    }
    const url = `${this.apiUrl}/correspondencia/correspondencia/pdf/${id_correspondencia}`;
    return this.http.get(url, { responseType: 'blob', headers });
  }

  editCorrespondenceFull(formData: FormData) {
    return this.http.post(
      `${this.apiUrl}/correspondencia/editarCorrespondencia`,
      formData
    );
  }
}
