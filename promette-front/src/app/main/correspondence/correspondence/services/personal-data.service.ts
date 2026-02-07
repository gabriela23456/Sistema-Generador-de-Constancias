import { Injectable } from '@angular/core';
import { HttpClient, HttpParams, HttpHeaders } from '@angular/common/http';
import { Observable, map } from 'rxjs';

export interface PersonalData {
  rfc: string;
  curp: string;
  nombre: string;
  paterno: string;
  materno: string;
  plazas: string;
  area: string;
  puesto: string;
}

export interface PersonalDataResponse {
  status: string;
  result: PersonalData[];
}

@Injectable({
  providedIn: 'root'
})
export class PersonalDataService {
  private apiUrl = 'https://computo.septlaxcala.gob.mx/AP/servicios/plantillaOC/obtenerDatosPersonalOC.php';

  constructor(private http: HttpClient) {}

  /**
   * Obtiene datos de personal de la API externa
   * @param query Término de búsqueda (opcional)
   * @returns Observable con los datos de personal
   */
  obtenerDatosPersonal(query?: string): Observable<PersonalData[]> {
    const term = (query || '').trim();
    if (!term) {
      return new Observable<PersonalData[]>((sub) => {
        sub.next([]);
        sub.complete();
      });
    }

    // Enviar como x-www-form-urlencoded con el campo 'nombre'
    const bodyParams = new HttpParams().set('nombre', term);
    const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });

    return this.http.post<PersonalDataResponse>(this.apiUrl, bodyParams.toString(), { headers }).pipe(
      map((response) => {
        if (response && response.status === 'ok' && Array.isArray(response.result)) {
          return response.result;
        }
        return [];
      })
    );
  }

  /**
   * Convierte los datos de personal al formato esperado por el componente
   * @param personalData Datos de personal de la API externa
   * @returns Datos formateados para el autocomplete
   */
  formatearDatosPersonal(personalData: PersonalData[]): any[] {
    return personalData.map(persona => {
      // Parsear las plazas si es necesario
      let plazasParsed = [];
      try {
        plazasParsed = JSON.parse(persona.plazas);
      } catch (e) {
        // Si no se puede parsear, usar un array vacío
        plazasParsed = [];
      }

      // Crear el nombre completo concatenado con el formato: Nombre ApellidoPaterno ApellidoMaterno - Área - Puesto
      const nombreCompleto = `${persona.nombre} ${persona.paterno} ${persona.materno} - ${persona.area} - ${persona.puesto}`.trim();

      return {
        id_usuario_puesto: persona.rfc, // Usar RFC como identificador único
        nombreCompleto: nombreCompleto,
        nombre: persona.nombre,
        apellido_paterno: persona.paterno,
        apellido_materno: persona.materno,
        area: persona.area,
        puesto: persona.puesto,
        rfc: persona.rfc,
        curp: persona.curp,
        plazas: plazasParsed,
        // Mantener compatibilidad con el formato existente
        informacion: {
          nombre: persona.nombre,
          apellido_paterno: persona.paterno,
          apellido_materno: persona.materno,
          nombreCompleto: nombreCompleto
        }
      };
    });
  }
}
