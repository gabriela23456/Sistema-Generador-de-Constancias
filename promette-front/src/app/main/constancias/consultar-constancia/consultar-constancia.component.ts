import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

interface ConstanciaData {
  id: string;
  folio: string;
  nombre: string;
  curp: string;
  correo: string;
  curso: string;
  fechaInicio: string;
  fechaFin: string;
  fechaEmision: string;
  qrCode: string;
  validationUrl: string;
  estado: 'activa' | 'revocada';
}

@Component({
  selector: 'app-consultar-constancia',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './consultar-constancia.component.html',
  styleUrls: ['./consultar-constancia.component.scss']
})
export class ConsultarConstanciaComponent implements OnInit {
  searchForm: FormGroup;
  constancias: ConstanciaData[] = [];
  isLoading = false;
  errorMessage = '';
  showResults = false;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient
  ) {
    this.searchForm = this.fb.group({
      curp: ['', [Validators.required, Validators.pattern(/^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[A-Z0-9]{2}$/)]]
    });
  }

  ngOnInit(): void {}

  searchByCURP(): void {
    if (this.searchForm.get('curp')?.valid) {
      this.isLoading = true;
      this.errorMessage = '';
      this.showResults = false;

      const curp = this.searchForm.get('curp')?.value;
      
      this.http.get(`${environment.apiUrlPromette}/constancias/search-by-curp/${curp}`)
        .subscribe({
          next: (response: any) => {
            if (response.success && response.data) {
              this.constancias = response.data as ConstanciaData[];
              // Corregir el formato del QR code para cada constancia
              this.constancias.forEach(constancia => {
                if (constancia.qrCode && !constancia.qrCode.startsWith('data:')) {
                  constancia.qrCode = `data:image/png;base64,${constancia.qrCode}`;
                }
              });
              this.showResults = true;
            } else {
              this.errorMessage = 'No se encontró ninguna constancia con esa CURP.';
            }
            this.isLoading = false;
          },
          error: (error) => {
            console.error('Error buscando constancia:', error);
            this.errorMessage = 'Error al buscar la constancia.';
            this.isLoading = false;
          }
        });
    } else {
      this.errorMessage = 'Por favor ingresa una CURP válida.';
    }
  }

  onCurpInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = (input.value || '').toUpperCase();
    input.value = value;
    this.searchForm.get('curp')?.setValue(value, { emitEvent: false });
  }

  // Eliminado: búsqueda por ID. Se restringe a CURP según requerimiento.

  downloadConstancia(item: ConstanciaData): void {
    if (item) {
      this.http.get(`${environment.apiUrlPromette}/constancias/download/${item.id}`, {
        responseType: 'blob'
      }).subscribe({
        next: (response) => {
          const blob = new Blob([response], { type: 'application/pdf' });
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `constancia_${item?.nombre.replace(/\s+/g, '_')}.pdf`;
          link.click();
          window.URL.revokeObjectURL(url);
        },
        error: (error) => {
          console.error('Error descargando constancia:', error);
          alert('Error al descargar la constancia.');
        }
      });
    }
  }

  validateConstancia(item: ConstanciaData): void {
    if (item) {
      window.open(item.validationUrl, '_blank');
    }
  }

  clearSearch(): void {
    this.searchForm.reset();
    this.constancias = [];
    this.errorMessage = '';
    this.showResults = false;
  }

  getEstadoClass(estado: string): string {
    return estado === 'activa' ? 'badge bg-success' : 'badge bg-danger';
  }

  getEstadoText(estado: string): string {
    return estado === 'activa' ? 'Activa' : 'Revocada';
  }

  onQrCodeError(event: any): void {
    console.error('Error cargando QR code:', event);
    // Si hay error, intentar regenerar el QR code
    const imgElement = event.target;
    const constanciaId = imgElement.getAttribute('data-constancia-id');
    if (constanciaId) {
      this.regenerateQrCode(constanciaId);
    }
  }

  onQrCodeLoad(event: any): void {
    console.log('QR code cargado correctamente');
  }

  private regenerateQrCode(constanciaId: string): void {
    // Intentar regenerar el QR code desde el backend
    this.http.get(`${environment.apiUrlPromette}/constancias/${constanciaId}/qr`)
      .subscribe({
        next: (response: any) => {
          if (response.success && response.data) {
            // Actualizar el QR code en la constancia correspondiente
            const constancia = this.constancias.find(c => c.id === constanciaId);
            if (constancia) {
              constancia.qrCode = `data:image/png;base64,${response.data}`;
            }
          }
        },
        error: (error) => {
          console.error('Error regenerando QR code:', error);
        }
      });
  }
}

