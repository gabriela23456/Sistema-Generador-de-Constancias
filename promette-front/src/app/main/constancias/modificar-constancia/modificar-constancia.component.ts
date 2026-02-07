import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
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
  duracion?: number;
  fechaInicio: string;
  fechaFin: string;
  fechaEmision: string;
  orientacion: string;
  posicionX: number;
  posicionY: number;
  imagenFondo: string;
  qrCode: string;
  validationUrl: string;
  estado: 'activa' | 'revocada';
}

@Component({
  selector: 'app-modificar-constancia',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './modificar-constancia.component.html',
  styleUrls: ['./modificar-constancia.component.scss']
})
export class ModificarConstanciaComponent implements OnInit {
  @ViewChild('imageInput') imageInputRef!: ElementRef<HTMLInputElement>;
  searchForm: FormGroup;
  constanciaForm: FormGroup;
  constanciaData: ConstanciaData | null = null;
  constancias: ConstanciaData[] = [];
  selectedConstanciaIndex: number = 0;
  isLoading = false;
  isSaving = false;
  errorMessage = '';
  showResults = false;
  showEditForm = false;
  uploadedFile: File | null = null;
  previewImage: string | null = null;
  previewGenerated: string | null = null;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient
  ) {
    this.searchForm = this.fb.group({
      curp: ['', [Validators.required, Validators.pattern(/^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[A-Z0-9]{2}$/)]]
    });

    this.constanciaForm = this.fb.group({
      nombre: ['', [Validators.required, this.nameValidator]],
      apellidoPaterno: ['', [Validators.required, this.nameValidator]],
      apellidoMaterno: ['', [Validators.required, this.nameValidator]],
      curp: ['', [Validators.required, Validators.pattern(/^[A-Z]{4}[0-9]{6}[HM][A-Z]{5}[A-Z0-9]{2}$/)]],
      correo: ['', [Validators.required, Validators.email]],
      curso: ['', [Validators.required, this.courseValidator]],
      duracion: [null, [Validators.required, Validators.min(1)]],
      fechaInicio: ['', Validators.required],
      fechaFin: ['', Validators.required],
      orientacion: ['vertical', Validators.required],
      posicionX: [5, Validators.required],
      posicionY: [5, Validators.required],
      useDefaultLayout: [true],
      estado: ['activa', Validators.required]
    });
  }

  ngOnInit(): void {}

  // Validador personalizado para campos de nombre (solo letras, espacios y acentos)
  nameValidator(control: any) {
    if (!control.value) return null;
    
    const nameRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]+$/;
    const isValid = nameRegex.test(control.value);
    
    return isValid ? null : { invalidName: true };
  }

  // Validador personalizado para curso (sin símbolos + o -)
  courseValidator(control: any) {
    if (!control.value) return null;
    
    const courseRegex = /^[^+\-]+$/;
    const isValid = courseRegex.test(control.value);
    
    return isValid ? null : { invalidCourse: true };
  }

  // Filtrar caracteres en tiempo real para campos de nombre
  onNameInput(event: any, fieldName: string): void {
    const input = event.target;
    const value = input.value;
    
    // Permitir solo letras, espacios y acentos
    const filteredValue = value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s]/g, '');
    
    if (value !== filteredValue) {
      input.value = filteredValue;
      this.constanciaForm.get(fieldName)?.setValue(filteredValue);
    }
  }

  // Filtrar caracteres en tiempo real para campo de curso
  onCourseInput(event: any): void {
    const input = event.target;
    const value = input.value;
    
    // No permitir símbolos + o -
    const filteredValue = value.replace(/[+\-]/g, '');
    
    if (value !== filteredValue) {
      input.value = filteredValue;
      this.constanciaForm.get('curso')?.setValue(filteredValue);
    }
  }

  searchByCURP(): void {
    if (this.searchForm.get('curp')?.valid) {
      this.isLoading = true;
      this.errorMessage = '';
      this.showResults = false;
      this.showEditForm = false;

      const curp = this.searchForm.get('curp')?.value;
      
      this.http.get(`${environment.apiUrlPromette}/constancias/search-by-curp/${curp}`)
        .subscribe({
          next: (response: any) => {
            if (response.success && response.data) {
              this.constancias = response.data as ConstanciaData[];
              if (this.constancias.length > 0) {
                this.constanciaData = this.constancias[0];
                this.selectedConstanciaIndex = 0;
                this.loadConstanciaData();
                this.showResults = true;
              } else {
                this.errorMessage = 'No se encontró ninguna constancia con esa CURP.';
              }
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

  // Eliminado: búsqueda por ID. Se restringe a CURP según requerimiento.

  loadConstanciaData(): void {
    if (this.constanciaData) {
      // Separar el nombre completo en nombre(s), apellido paterno y apellido materno
      const parts = (this.constanciaData.nombre || '').trim().split(/\s+/);
      const apellidoMaterno = parts.length > 1 ? parts.pop() as string : '';
      const apellidoPaterno = parts.length > 0 ? parts.pop() as string : '';
      const nombre = parts.join(' ');

      // Corregir el QR code si es necesario
      if (this.constanciaData.qrCode && !this.constanciaData.qrCode.startsWith('data:')) {
        this.constanciaData.qrCode = `data:image/png;base64,${this.constanciaData.qrCode}`;
      }

      this.constanciaForm.patchValue({
        nombre: (nombre || '').toString().toUpperCase(),
        apellidoPaterno: (apellidoPaterno || '').toString().toUpperCase(),
        apellidoMaterno: (apellidoMaterno || '').toString().toUpperCase(),
        curp: (this.constanciaData.curp || '').toString().toUpperCase(),
        correo: this.constanciaData.correo,
        curso: (this.constanciaData.curso || '').toString().toUpperCase(),
        duracion: this.constanciaData.duracion ?? null,
        fechaInicio: this.constanciaData.fechaInicio,
        fechaFin: this.constanciaData.fechaFin,
        orientacion: this.constanciaData.orientacion,
        posicionX: this.constanciaData.posicionX,
        posicionY: this.constanciaData.posicionY,
        estado: this.constanciaData.estado
      });

      if (this.constanciaData.imagenFondo) {
        // Si la imagen de fondo es una URL relativa, construir la URL completa
        if (this.constanciaData.imagenFondo.startsWith('/uploads/')) {
          this.previewImage = `${environment.apiUrlPromette}${this.constanciaData.imagenFondo}`;
        } else {
          this.previewImage = this.constanciaData.imagenFondo;
        }
      }
    }
  }

  editConstancia(): void {
    this.showEditForm = true;
  }

  onFileSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (!target || !target.files || target.files.length === 0) return;
    const file = target.files[0];
    if (file) {
      if (file.type.startsWith('image/')) {
        this.uploadedFile = file;
        const reader = new FileReader();
        reader.onload = (e) => {
          this.previewImage = e.target?.result as string;
        };
        reader.readAsDataURL(file);
      } else {
        alert('Por favor selecciona un archivo de imagen válido.');
      }
    }
  }

  onCurpInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = (input.value || '').toUpperCase();
    input.value = value;
    this.constanciaForm.get('curp')?.setValue(value, { emitEvent: false });
  }

  onSearchCurpInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = (input.value || '').toUpperCase();
    input.value = value;
    this.searchForm.get('curp')?.setValue(value, { emitEvent: false });
  }

  onUppercaseInput(controlName: 'nombre' | 'apellidoPaterno' | 'apellidoMaterno' | 'curso'): void {
    const control = this.constanciaForm.get(controlName);
    if (!control) return;
    const current = (control.value || '').toString().toUpperCase();
    if (current !== control.value) {
      control.setValue(current, { emitEvent: false });
    }
  }

  onDefaultLayoutToggle(): void {
    if (this.constanciaForm.get('useDefaultLayout')?.value) {
      this.uploadedFile = null;
      this.previewImage = null;
      if (this.imageInputRef?.nativeElement) {
        this.imageInputRef.nativeElement.value = '';
      }
      // Forzar posiciones por defecto en cm
      this.constanciaForm.patchValue({ posicionX: 5, posicionY: 5 });
    }
  }

  removeImage(): void {
    this.uploadedFile = null;
    this.previewImage = null;
    if (this.imageInputRef?.nativeElement) {
      this.imageInputRef.nativeElement.value = '';
    }
  }

  saveChanges(): void {
    if (this.constanciaForm.valid && this.constanciaData) {
      this.isSaving = true;
      
      const formData = new FormData();
      const value = this.constanciaForm.value as any;
      const payload = {
        ...value,
        nombre: `${(value.nombre || '').toString().toUpperCase()} ${(value.apellidoPaterno || '').toString().toUpperCase()} ${(value.apellidoMaterno || '').toString().toUpperCase()}`.trim(),
        curso: (value.curso || '').toString().toUpperCase(),
        duracion: Number(value.duracion)
      };
      formData.append('data', JSON.stringify(payload));
      
      if (this.uploadedFile) {
        formData.append('image', this.uploadedFile);
      }

      this.http.put(`${environment.apiUrlPromette}/constancias/update/${this.constanciaData.id}`, formData)
        .subscribe({
          next: (response: any) => {
            if (response.success) {
              // Mostrar alerta mejorada
              this.showSuccessAlert('Constancia actualizada exitosamente.');
              this.constanciaData = response.data;
              this.showEditForm = false;
              this.uploadedFile = null;
              this.previewGenerated = null;
              // Recargar la página para mostrar los cambios
              setTimeout(() => {
                window.location.reload();
              }, 2000);
            } else {
              this.showErrorAlert('Error al actualizar la constancia.');
            }
            this.isSaving = false;
          },
          error: (error) => {
            console.error('Error actualizando constancia:', error);
            this.showErrorAlert('Error al actualizar la constancia.');
            this.isSaving = false;
          }
        });
    } else {
      this.showErrorAlert('Por favor completa todos los campos requeridos.');
    }
  }

  cancelEdit(): void {
    this.showEditForm = false;
    this.uploadedFile = null;
    this.previewGenerated = null;
    if (this.constanciaData) {
      this.loadConstanciaData();
    }
  }

  revokeConstancia(): void {
    if (this.constanciaData && confirm('¿Estás seguro de que deseas revocar esta constancia?')) {
      this.http.put(`${environment.apiUrlPromette}/constancias/revoke/${this.constanciaData.id}`, {})
        .subscribe({
          next: (response: any) => {
            if (response.success) {
              this.showSuccessAlert('Constancia revocada exitosamente.');
              this.constanciaData!.estado = 'revocada';
              this.constanciaForm.patchValue({ estado: 'revocada' });
            } else {
              this.showErrorAlert('Error al revocar la constancia.');
            }
          },
          error: (error) => {
            console.error('Error revocando constancia:', error);
            this.showErrorAlert('Error al revocar la constancia.');
          }
        });
    }
  }

  reactivateConstancia(): void {
    if (this.constanciaData && confirm('¿Estás seguro de que deseas reactivar esta constancia?')) {
      this.http.put(`${environment.apiUrlPromette}/constancias/reactivate/${this.constanciaData.id}`, {})
        .subscribe({
          next: (response: any) => {
            if (response.success) {
              this.showSuccessAlert('Constancia reactivada exitosamente.');
              this.constanciaData!.estado = 'activa';
              this.constanciaForm.patchValue({ estado: 'activa' });
            } else {
              this.showErrorAlert('Error al reactivar la constancia.');
            }
          },
          error: (error) => {
            console.error('Error reactivando constancia:', error);
            this.showErrorAlert('Error al reactivar la constancia.');
          }
        });
    }
  }

  selectConstancia(index: number): void {
    if (index >= 0 && index < this.constancias.length) {
      this.selectedConstanciaIndex = index;
      this.constanciaData = this.constancias[index];
      this.loadConstanciaData();
      this.showEditForm = false;
      this.uploadedFile = null;
      this.previewGenerated = null;
      
      // Auto-scroll a la sección de detalles de la constancia
      setTimeout(() => {
        this.scrollToConstanciaDetails();
      }, 100);
    }
  }

  private scrollToConstanciaDetails(): void {
    const element = document.getElementById('constancia-details');
    if (element) {
      element.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'start',
        inline: 'nearest'
      });
    }
  }

  onQrCodeError(event: any): void {
    console.error('Error cargando QR code:', event);
    // Si hay error, intentar regenerar el QR code
    if (this.constanciaData) {
      this.regenerateQrCode();
    }
  }

  onQrCodeLoad(event: any): void {
    console.log('QR code cargado correctamente');
  }

  private regenerateQrCode(): void {
    if (this.constanciaData) {
      // Intentar regenerar el QR code desde el backend
      this.http.get(`${environment.apiUrlPromette}/constancias/${this.constanciaData.id}/qr`)
        .subscribe({
          next: (response: any) => {
            if (response.success && response.data) {
              this.constanciaData!.qrCode = `data:image/png;base64,${response.data}`;
            }
          },
          error: (error) => {
            console.error('Error regenerando QR code:', error);
          }
        });
    }
  }

  clearSearch(): void {
    this.searchForm.reset();
    this.constanciaData = null;
    this.constancias = [];
    this.selectedConstanciaIndex = 0;
    this.errorMessage = '';
    this.showResults = false;
    this.showEditForm = false;
    this.uploadedFile = null;
    this.previewImage = null;
    this.previewGenerated = null;
  }

  getEstadoClass(estado: string): string {
    return estado === 'activa' ? 'badge bg-success' : 'badge bg-danger';
  }

  getEstadoText(estado: string): string {
    return estado === 'activa' ? 'Activa' : 'Revocada';
  }

  openValidationUrl(url: string): void {
    window.open(url, '_blank');
  }

  previewConstancia(): void {
    if (this.constanciaForm.valid) {
      const formData = new FormData();
      const value = this.constanciaForm.value;
      
      // Ajustar fechas para evitar problemas de zona horaria
      const fechaInicio = value.fechaInicio ? new Date(value.fechaInicio + 'T00:00:00') : null;
      const fechaFin = value.fechaFin ? new Date(value.fechaFin + 'T00:00:00') : null;
      
      const payload = {
        ...value,
        nombre: `${(value.nombre || '').toString().toUpperCase()} ${(value.apellidoPaterno || '').toString().toUpperCase()} ${(value.apellidoMaterno || '').toString().toUpperCase()}`.trim(),
        curso: (value.curso || '').toString().toUpperCase(),
        duracion: Number(value.duracion),
        fechaInicio: fechaInicio ? fechaInicio.toISOString().split('T')[0] : value.fechaInicio,
        fechaFin: fechaFin ? fechaFin.toISOString().split('T')[0] : value.fechaFin,
        posicionX: this.constanciaForm.get('useDefaultLayout')?.value ? 5 : value.posicionX,
        posicionY: this.constanciaForm.get('useDefaultLayout')?.value ? 5 : value.posicionY
      };
      formData.append('data', JSON.stringify(payload));
      
      if (this.uploadedFile) {
        formData.append('image', this.uploadedFile);
      }

      this.http.post(`${environment.apiUrlPromette}/constancias/preview`, formData, {
        responseType: 'blob'
      }).subscribe({
        next: (response) => {
          const blob = new Blob([response], { type: 'image/png' });
          const reader = new FileReader();
          reader.onload = () => {
            this.previewGenerated = reader.result as string;
          };
          reader.readAsDataURL(blob);
        },
        error: (error) => {
          console.error('Error generando previsualización:', error);
          this.showErrorAlert('Error al generar la previsualización.');
        }
      });
    } else {
      this.showErrorAlert('Por favor completa todos los campos requeridos.');
    }
  }

  showSuccessAlert(message: string): void {
    // Crear elemento de alerta personalizado
    const alertDiv = document.createElement('div');
    alertDiv.className = 'alert alert-success alert-dismissible fade show position-fixed';
    alertDiv.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);';
    alertDiv.innerHTML = `
      <div class="d-flex align-items-center">
        <i class="bi bi-check-circle-fill me-2" style="font-size: 1.2rem;"></i>
        <div>
          <strong>¡Éxito!</strong><br>
          <small>${message}</small>
        </div>
        <button type="button" class="btn-close ms-auto" data-bs-dismiss="alert"></button>
      </div>
    `;
    
    document.body.appendChild(alertDiv);
    
    // Auto-remover después de 4 segundos
    setTimeout(() => {
      if (alertDiv.parentNode) {
        alertDiv.remove();
      }
    }, 4000);
  }

  showErrorAlert(message: string): void {
    // Crear elemento de alerta personalizado
    const alertDiv = document.createElement('div');
    alertDiv.className = 'alert alert-danger alert-dismissible fade show position-fixed';
    alertDiv.style.cssText = 'top: 20px; right: 20px; z-index: 9999; min-width: 300px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);';
    alertDiv.innerHTML = `
      <div class="d-flex align-items-center">
        <i class="bi bi-exclamation-triangle-fill me-2" style="font-size: 1.2rem;"></i>
        <div>
          <strong>Error</strong><br>
          <small>${message}</small>
        </div>
        <button type="button" class="btn-close ms-auto" data-bs-dismiss="alert"></button>
      </div>
    `;
    
    document.body.appendChild(alertDiv);
    
    // Auto-remover después de 5 segundos
    setTimeout(() => {
      if (alertDiv.parentNode) {
        alertDiv.remove();
      }
    }, 5000);
  }
}

