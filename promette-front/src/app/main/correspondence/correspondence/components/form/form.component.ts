import { Component, Input, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { Subject, Subscription, of } from 'rxjs';
import {
  map,
  filter as rxFilter,
  distinctUntilChanged,
  switchMap,
  catchError,
  tap,
} from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  AbstractControl,
  ValidatorFn,
} from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { FileUploadModule } from 'primeng/fileupload';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { CoreModalService } from '../../../../../core/services/core.modal.service';
import { CorrespondenceService } from '../../services/correspondence.service';
import { CoreAlertService } from '../../../../../core/services/core.alert.service';

@Component({
  selector: 'correspondence-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    InputTextModule,
    ButtonModule,
    FileUploadModule,
    AutoCompleteModule,
  ],
  templateUrl: './form.component.html',
  styleUrls: ['./form.component.scss'],
})
export class CorrespondenceAddFormComponent implements OnInit, OnDestroy {
  @Input() data: any;
  @Input() id_usuario: any; // <-- Nuevo input para recibir id_usuario directo
  form: FormGroup;
  selectedFile: File | null = null;
  prioridades: any[] = [];
  formasEntrega: any[] = [];
  estadosCorrespondencia: any[] = [];
  today: string = new Date().toISOString().split('T')[0];

  filteredRemitentes: any[] = [];
  filteredDestinatarios: any[] = [];
  filteredCc: any[] = [];
  selectedDestinatario: any = null;
  selectedRemitente: any = null;
  selectedCc: any[] = [];

  public isSaving: boolean = false;
  public isSuccess: boolean = false;
  public isHovered: boolean = false;
  public particles: { x: number }[] = [];

  private autoQuery$ = new Subject<{
    term: string;
    tipo: 'destinatario' | 'remitente' | 'cc';
  }>();
  private autoSub?: Subscription;
  private composing = false;
  private autoCache = new Map<string, any[]>();

  private pendingCloseTimer: any = null;
  private lastPointerSelection = false;
  private phantomClickBlockUntil = 0;
  private docClickListener?: (e: Event) => void;

  @ViewChild('autoDestinatario') autoDestinatario!: any;
  @ViewChild('autoRemitente') autoRemitente!: any;

  constructor(
    private fb: FormBuilder,
    private modalService: CoreModalService,
    private correspondenceService: CorrespondenceService,
    private alertService: CoreAlertService
  ) {
    // El FormGroup se inicializará en ngOnInit donde `this.data` está disponible.
    this.form = this.fb.group({});
  }

  // Utilidades para clave única por persona (CURP + área + puesto)
  private getPersonCurp(item: any): string {
    const curp = (item?.curp || item?.informacion?.curp || '').toString();
    return curp.trim().toUpperCase();
  }
  private getPersonArea(item: any): string {
    const area = (item?.area || item?.nombre_area || '').toString();
    return area.trim().toUpperCase();
  }
  private getPersonPuesto(item: any): string {
    const puesto = (item?.puesto || '').toString();
    return puesto.trim().toUpperCase();
  }
  private buildPersonKey(item: any): string {
    return [
      this.getPersonCurp(item),
      this.getPersonArea(item),
      this.getPersonPuesto(item),
    ].join('|');
  }
  private dedupeByPersonKey(list: any[]): any[] {
    const seen = new Set<string>();
    const result: any[] = [];
    for (const it of list || []) {
      const key = this.buildPersonKey(it);
      if (!key) continue;
      if (!seen.has(key)) {
        seen.add(key);
        result.push(it);
      }
    }
    return result;
  }
  private excludeAlreadySelected(
    list: any[],
    tipo: 'destinatario' | 'remitente' | 'cc'
  ): any[] {
    const keysToExclude = new Set<string>();
    const pushKey = (item: any) => {
      if (!item) return;
      const key = this.buildPersonKey(item);
      if (key) keysToExclude.add(key);
    };
    // Excluir lo ya seleccionado en los otros campos
    if (tipo !== 'destinatario') pushKey(this.selectedDestinatario);
    if (tipo !== 'remitente') pushKey(this.selectedRemitente);
    if (tipo !== 'cc') {
      for (const cc of this.selectedCc || []) pushKey(cc);
    }
    return (list || []).filter(
      (it) => !keysToExclude.has(this.buildPersonKey(it))
    );
  }
  private processSuggestions(
    list: any[],
    tipo: 'destinatario' | 'remitente' | 'cc'
  ): any[] {
    // 1) deduplicar por persona (CURP+área+puesto)
    let processed = this.dedupeByPersonKey(list);
    // 2) excluir los ya seleccionados en otros controles
    processed = this.excludeAlreadySelected(processed, tipo);
    return processed;
  }
  private isSamePerson(a: any, b: any): boolean {
    if (!a || !b) return false;
    return this.buildPersonKey(a) === this.buildPersonKey(b);
  }
  private containsSamePerson(list: any[], item: any): boolean {
    if (!Array.isArray(list) || !item) return false;
    const key = this.buildPersonKey(item);
    return list.some((x) => this.buildPersonKey(x) === key);
  }
  //ngOnit se usa para inicializar el componente y cargar los datos necesarios en el formulario de correspondencia
  ngOnInit() {
    this.particles = Array.from({ length: 6 }, () => ({
      x: Math.random() * 220,
    }));
    // Inicializar el formulario aquí, donde this.data está disponible.
    if (this.data?.mode === 'status') {
      this.form = this.fb.group({
        ct_correspondencia_estado: [null, Validators.required],
        observaciones: ['', [Validators.required, Validators.maxLength(300)]],
        destinatario_1: [''], // Requerido condicionalmente
        remitente_1: [''], // Requerido condicionalmente
        ruta_correspondencia: [null], // Para el PDF opcional
        ct_usuarios_in: [''],
        dias_habiles: [null],
        dias_habiles_respuesta: [null],
      });
    } else {
      this.form = this.fb.group({
        ct_clasificacion_prioridad_id: [null, Validators.required],
        ct_forma_entrega_id: [null, Validators.required],
        fecha_correspondencia: ['', Validators.required],
        destinatario_1: ['', Validators.required],
        remitente_1: ['', Validators.required],
        resumen: ['', [Validators.required, Validators.maxLength(300)]],
        observaciones: [''],
        folio_correspondencia: [
          '',
          [Validators.required, Validators.maxLength(50)],
        ],
        ct_usuarios_in: [''],
        dias_habiles: [null],
        dias_habiles_respuesta: [null],
      });
    }

    let estadosLoaded = false;
    let formasEntregaLoaded = false;
    const trySetObservaciones = () => {
      if (
        this.data?.mode === 'status' &&
        this.data.correspondencia &&
        estadosLoaded &&
        formasEntregaLoaded
      ) {
        const obs = this.data.correspondencia.observaciones || '';
        this.form.get('observaciones')?.setValue(obs);
        // Nos sirve para obtener el id de estado de la correspondencia
        const idEstado = this.getIdEstadoCorrespondencia();
        this.form.get('ct_correspondencia_estado')?.setValue(idEstado);
        this.form.get('observaciones')?.markAsTouched();
        this.form.get('ct_correspondencia_estado')?.markAsTouched();
      }
    };
    this.correspondenceService.getEstadosCorrespondencia().subscribe({
      next: (resp: any) => {
        this.estadosCorrespondencia = resp.data || resp;
        estadosLoaded = true;
        const idEstado = this.getIdEstadoCorrespondencia();
        if (this.data?.mode === 'status' && idEstado) {
          this.estadosCorrespondencia = this.estadosCorrespondencia.filter(
            (e: any) => e.id_correspondencia_estado >= idEstado
          );
        }
        this.form.get('ct_correspondencia_estado')?.setValue(idEstado);
        trySetObservaciones();
        if (this.data?.mode === 'status') {
          this.form
            .get('observaciones')
            ?.setValidators([Validators.required, Validators.maxLength(300)]);
          this.form.get('observaciones')?.updateValueAndValidity();
        }
        this.setFormValuesIfEdit();
      },
      error: (err) => {
        // console.error('Error al cargar estados de correspondencia:', err);
        estadosLoaded = true;
        trySetObservaciones();
        this.setFormValuesIfEdit();
      },
    });
    this.correspondenceService.getFormaEntrega().subscribe({
      next: (resp: any) => {
        this.formasEntrega = resp.data || resp;
        formasEntregaLoaded = true;
        trySetObservaciones();
        this.setFormValuesIfEdit();
      },
      error: (err) => {
        // console.error('Error al cargar formas de entrega:', err);
        formasEntregaLoaded = true;
        trySetObservaciones();
        this.setFormValuesIfEdit();
      },
    });
    this.correspondenceService.getClasificacionPrioridad().subscribe({
      next: (resp: any) => {
        this.prioridades = resp.data || resp;
        this.setFormValuesIfEdit();
      },
      error: (err) => {
        // console.error('Error al cargar prioridades:', err);
        this.setFormValuesIfEdit();
      },
    });

    // Ajustar validadores según el modo
    if (this.data?.mode === 'status') {
      // Solo se editan los campos de estado y observación en el modal de estado
      this.form
        .get('ct_clasificacion_prioridad_id')
        ?.setValidators(Validators.required);
      this.form.get('ct_clasificacion_prioridad_id')?.updateValueAndValidity();
      this.form
        .get('resumen')
        ?.setValidators([Validators.required, Validators.maxLength(300)]);
      this.form.get('resumen')?.updateValueAndValidity();
      // (patchValue movido al subscribe de prioridades)
    }

    // Si el usuario selecciona un destinatario, guardar el objeto (solo en add)
    this.form.get('destinatario_1')?.valueChanges.subscribe((val) => {
      if (typeof val === 'object' && val && val.id_usuario_puesto) {
        this.selectedDestinatario = val;
        // Si no tiene área pero tiene nombre_area, asignarla
        if (
          !this.selectedDestinatario.area &&
          this.selectedDestinatario.nombre_area
        ) {
          this.selectedDestinatario.area =
            this.selectedDestinatario.nombre_area;
        }
      } else {
        this.selectedDestinatario = null;
      }
    });

    this.form.get('remitente_1')?.valueChanges.subscribe((val) => {
      if (typeof val === 'object' && val && val.id_usuario_puesto) {
        this.selectedRemitente = val;
        // Si no tiene área pero tiene nombre_area, asignarla
        if (
          !this.selectedRemitente.area &&
          this.selectedRemitente.nombre_area
        ) {
          this.selectedRemitente.area = this.selectedRemitente.nombre_area;
        }
      } else {
        this.selectedRemitente = null;
      }
    });

    // Si cambia el estado, actualizar la validez del campo destinatario SOLO en status
    if (this.data?.mode === 'status') {
      this.form
        .get('ct_correspondencia_estado')
        ?.valueChanges.subscribe((estado) => {
          const destinatarioCtrl = this.form.get('destinatario_1');

          if (estado == 4 || estado === '4') {
            destinatarioCtrl?.setValidators(Validators.required);
          } else {
            destinatarioCtrl?.clearValidators();
            destinatarioCtrl?.setValue('');
          }
          destinatarioCtrl?.updateValueAndValidity();
        });
    }

    // Establecer el id_usuario en el campo ct_usuarios_in
    let id_usuario_final = '';
    if (this.data?.currentUser?.user?.id_usuario) {
      id_usuario_final = this.data.currentUser.user.id_usuario;
    } else if (this.data?.currentUser?.user?.ct_usuario_in) {
      id_usuario_final = this.data.currentUser.user.ct_usuario_in;
    } else if (this.data?.id_usuario) {
      id_usuario_final = this.data.id_usuario;
    } else if (this.id_usuario) {
      id_usuario_final = this.id_usuario;
    }
    this.form.get('ct_usuarios_in')?.setValue(id_usuario_final);

    this.initAutoCompleteStream();

    // Click fantasma iOS suppression
    this.docClickListener = (e: Event) => {
      if (Date.now() < this.phantomClickBlockUntil) {
        e.stopPropagation();
        e.preventDefault();
      }
    };
    document.addEventListener('click', this.docClickListener, true);
  }

  private getIdEstadoCorrespondencia(): any {
    try {
      return this.data?.correspondencia?.rl_correspondencia_usuario_estados
        ?.length
        ? this.data.correspondencia.rl_correspondencia_usuario_estados[
            this.data.correspondencia.rl_correspondencia_usuario_estados
              .length - 1
          ]?.id_correspondencia_estado
        : null;
    } catch {
      return null;
    }
  }

  private initAutoCompleteStream() {
    this.autoSub = this.autoQuery$
      .pipe(
        rxFilter(({ term }) => !this.composing || term.length === 0),
        map(({ term, tipo }) => ({ term: this.normalizeTerm(term), tipo })),
        distinctUntilChanged(
          (a, b) => a.tipo === b.tipo && a.term === b.term && a.term.length > 1
        ),
        switchMap(({ term, tipo }) => {
          if (!term) return of({ results: [], tipo });
          const key = tipo + '|' + term;
          const useCache = term.length > 1;
          if (useCache && this.autoCache.has(key)) {
            const cached = this.autoCache.get(key) || [];
            return of({ results: this.processSuggestions(cached, tipo), tipo });
          }
          return this.correspondenceService.obtenerUsuarios(term).pipe(
            map((data: any) => {
              // Verificar si data tiene el formato {centro_computo: [], rupeet: []}
              if (data && data.centro_computo && data.rupeet) {
                // Filtrar según el tipo:
                // - destinatario y cc: solo centro_computo
                // - remitente: unión de ambos
                let people: any[] = [];
                if (tipo === 'destinatario' || tipo === 'cc') {
                  people = data.centro_computo || [];
                } else if (tipo === 'remitente') {
                  people = [...(data.centro_computo || []), ...(data.rupeet || [])];
                }
                return this.mapPeople(term, tipo, people);
              }
              // Si es un array normal (formato anterior), procesarlo directamente
              const people = Array.isArray(data) ? data : [];
              return this.mapPeople(term, tipo, people);
            }),
            catchError(() => of([])),
            tap((list) => {
              if (useCache) this.autoCache.set(key, list);
            }),
            map((list) => this.processSuggestions(list, tipo)),
            map((list) => ({ results: list, tipo }))
          );
        }),
        tap(({ results, tipo }) => {
          if (tipo === 'destinatario') this.filteredDestinatarios = results;
          else if (tipo === 'remitente') this.filteredRemitentes = results;
          else this.filteredCc = results;
        })
      )
      .subscribe();
  }

  private normalizeTerm(t: string) {
    return (t || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
  }

  private mapPeople(
    term: string,
    tipo: 'destinatario' | 'remitente' | 'cc',
    people: any[]
  ) {
    const lowered = term.toLowerCase();
    const buildNombreCompleto = (
      info: any,
      pa: any = {},
      existingNombreCompleto?: string
    ) => {
      // Obtener los componentes básicos
      const nombre = info.nombre || '';
      const ap1 = info.apellido_paterno || '';
      const ap2 = info.apellido_materno || '';
      const puesto = pa.puesto ? ` - ${pa.puesto}` : '';
      // El área real está en areaPertenece, no en area o nombre_area
      const area = pa.areaPertenece ? ` - ${pa.areaPertenece}` : '';
      
      // Si ya existe un nombreCompleto del backend que incluye área, usarlo
      if (existingNombreCompleto && existingNombreCompleto.trim() && existingNombreCompleto.includes(' - ') && area) {
        return existingNombreCompleto.trim();
      }
      
      // Si existe nombreCompleto pero no tiene área, agregarle el área
      if (existingNombreCompleto && existingNombreCompleto.trim() && area) {
        return `${existingNombreCompleto.trim()}${area}`;
      }
      
      // Si existe nombreCompleto sin área, usarlo tal como está
      if (existingNombreCompleto && existingNombreCompleto.trim()) {
        return existingNombreCompleto.trim();
      }

      // Construir el nombreCompleto desde los componentes individuales
      return `${nombre} ${ap1} ${ap2}${puesto}${area}`.trim();
    };

    const filtered = people.filter((p) => {
      const info = p.informacion || p;
      const nombre = (info.nombre || '').toLowerCase();
      const ap1 = (info.apellido_paterno || '').toLowerCase();
      const ap2 = (info.apellido_materno || '').toLowerCase();
      const puesto = (p.puesto || '').toLowerCase();
      const area = (p.areaPertenece || '').toLowerCase();
      const full = `${nombre} ${ap1} ${ap2}`;
      return (
        nombre.startsWith(lowered) ||
        ap1.startsWith(lowered) ||
        ap2.startsWith(lowered) ||
        full.includes(lowered) ||
        puesto.includes(lowered) ||
        area.includes(lowered)
      );
    });

    return filtered
      .flatMap((p) => {
        const info = p.informacion || p;
        const baseCurp = (p.curp || p?.informacion?.curp || '').toString();
        if (Array.isArray(p.puestosYAreas) && p.puestosYAreas.length) {
          return p.puestosYAreas.map((pa: any) => ({
            ...p,
            id_usuario_puesto: pa.id_usuario_puesto,
            nombreCompleto: buildNombreCompleto(info, pa, p.nombreCompleto),
            puesto: pa.puesto,
            area: pa.areaPertenece || pa.area,
            nombre_area: pa.areaPertenece || pa.area || pa.nombre_area || '',
            curp: pa.curp || baseCurp,
          }));
        }
        return [
          {
            ...p,
            id_usuario_puesto: p.id_usuario_puesto || p.id,
            nombreCompleto: buildNombreCompleto(info, p, p.nombreCompleto),
            puesto: p.puesto || '',
            area: p.areaPertenece || '',
            nombre_area: p.areaPertenece || '',
            curp: baseCurp,
          },
        ];
      })
      .slice(0, 50);
  }

  // Handlers referenciados por la plantilla (reintegrados)
  onRawInput(ev: any, tipo: 'destinatario' | 'remitente' | 'cc') {
    // Soporta 'cc' también
    const value = ev?.target?.value ?? '';
    // Si el valor es igual al seleccionado, no hacer nada
    if (typeof value === 'string') {
      this.autoQuery$.next({ term: value, tipo });
    }
  }
  onCompositionStart() {
    this.composing = true;
  }
  onCompositionEnd(ev: any, tipo: 'destinatario' | 'remitente' | 'cc') {
    this.composing = false;
    const value = ev?.target?.value ?? '';
    this.autoQuery$.next({ term: value, tipo });
  }
  onAutoFocus(tipo: 'destinatario' | 'remitente' | 'cc') {
    const ctrl = this.form.get(
      tipo === 'destinatario' ? 'destinatario_1' : 'remitente_1'
    );
    const val = ctrl?.value;
    if (typeof val === 'string') {
      if (val.length >= 1) {
        this.autoQuery$.next({ term: val, tipo });
      } else {
        this.autoQuery$.next({ term: 'a', tipo });
      }
    }
  }
  // Método legacy que PrimeNG invoca; delegamos al flujo actual
  filterPeople(event: any, tipo: 'destinatario' | 'remitente' | 'cc') {
    const ctrl = this.form.get(
      tipo === 'destinatario' ? 'destinatario_1' : 'remitente_1'
    );
    if (typeof ctrl?.value === 'object') return; // No buscar si ya hay selección
    const term = (event?.query || '').trim();
    this.autoQuery$.next({ term, tipo });
  }


  onCcChange(list: any[]) {
    this.selectedCc = Array.isArray(list)
      ? list.filter(
          (x) =>
            x &&
            (
              x.id_usuario_puesto ||
              x.curp ||
              (x.informacion && x.informacion.curp)
            )
        )
      : [];
    // Evitar duplicados en CC por CURP+área+puesto y excluir si coincide con remitente/destinatario
    this.selectedCc = this.dedupeByPersonKey(
      this.excludeAlreadySelected(this.selectedCc, 'cc')
    );
  }

  onCancel() {
    // Cierra el modal si está disponible
    try {
      this.modalService.close();
    } catch {}
  }
  //Valores del formulario al darle clic en el icono de editar
  private setFormValuesIfEdit() {
    if (
      (this.data?.mode === 'edit' || this.data?.mode === 'editFull') &&
      this.data.correspondencia
    ) {
      if (
        this.prioridades &&
        this.prioridades.length &&
        this.formasEntrega &&
        this.formasEntrega.length
      ) {
        // Buscar el id de prioridad y forma de entrega a partir del nombre si es necesario
        let idPrioridad =
          this.data.correspondencia.ct_clasificacion_prioridad_id;
        let idEntrega = this.data.correspondencia.ct_forma_entrega_id;
        // Si solo viene el nombre, buscar el id correspondiente y asignarlo
        if (!idPrioridad && this.data.correspondencia.nombre_prioridad) {
          const found = this.prioridades.find(
            (p: any) =>
              p.nombre_prioridad === this.data.correspondencia.nombre_prioridad
          );
          idPrioridad = found ? found.id_prioridad : '';
        }
        if (!idEntrega && this.data.correspondencia.nombre_entrega) {
          const found = this.formasEntrega.find(
            (e: any) =>
              e.nombre_entrega === this.data.correspondencia.nombre_entrega
          );
          idEntrega = found ? found.id_forma_entrega : '';
        }
        this.form.patchValue({
          ct_clasificacion_prioridad_id: idPrioridad || '',
          ct_forma_entrega_id: idEntrega || '',
          fecha_correspondencia:
            this.data.correspondencia.fecha_correspondencia || '',
          resumen: this.data.correspondencia.resumen_correspondencia || '',
          folio_correspondencia:
            this.data.correspondencia.folio_correspondencia || '',
          dias_habiles: this.data.correspondencia.dias_habiles ?? this.data.correspondencia.dias_habiles_respuesta ?? null,
          dias_habiles_respuesta: this.data.correspondencia.dias_habiles_respuesta ?? this.data.correspondencia.dias_habiles ?? null,
        });
      }
      // Prellenar remitente/destinatario con los nombres recibidos en la tabla (como texto)
      // Esto debe ocurrir independientemente de que los catálogos estén cargados
      if (this.data.correspondencia.nombre_destinatario) {
        this.form.get('destinatario_1')?.setValue(
          this.data.correspondencia.nombre_destinatario
        );
      }
      if (this.data.correspondencia.nombre_remitente) {
        this.form.get('remitente_1')?.setValue(
          this.data.correspondencia.nombre_remitente
        );
      }
    }
    // Devuelve el número de caracteres del campo resumen
  }
  getResumenCharCount(): number {
    const value = this.form.get('resumen')?.value;
    if (!value) return 0;
    return value.length;
  }

  getFolioCharCount(): number {
    const value = this.form.get('folio_correspondencia')?.value;
    if (!value) return 0;
    return value.length;
  }

  // Devuelve el número de caracteres del campo observaciones
  getObservacionesCharCount(): number {
    const value = this.form.get('observaciones')?.value;
    if (!value) return 0;
    return value.length;
  }

  // Devuelve el id_correspondencia_usuario válido desde rl_correspondencia_usuario_estado
  getIdCorrespondenciaUsuario(): number | undefined {
    const correspondencia = this.data?.correspondencia;
    const id_usuario = Number(localStorage.getItem('id_usuario'));
    // 1. Busca en el root
    if (correspondencia?.id_correspondencia_usuario) {
      return correspondencia.id_correspondencia_usuario;
    }
    // 2. Busca en rl_correspondencia_usuario_estado
    if (
      correspondencia?.rl_correspondencia_usuario_estado &&
      correspondencia.rl_correspondencia_usuario_estado
        .id_correspondencia_usuario
    ) {
      return correspondencia.rl_correspondencia_usuario_estado
        .id_correspondencia_usuario;
    }
    // 3. Busca en rl_correspondencia_usuario_estados por el usuario actual
    if (Array.isArray(correspondencia?.rl_correspondencia_usuario_estados)) {
      const match = correspondencia.rl_correspondencia_usuario_estados.find(
        (r: any) => r.ct_usuarios_in === id_usuario
      );
      if (match?.id_correspondencia_usuario) {
        return match.id_correspondencia_usuario;
      }
    }
    // 4. Si no encuentra nada, undefined

    return undefined;
  }

  onError(event: any) {
    let msg = 'Error al subir el archivo.';
    if (event && event.error && event.error.message) {
      msg += ' ' + event.error.message;
    } else if (event && event.type === 'invalidFileSize') {
      msg += ' El archivo es demasiado grande (máx. 1MB).';
    } else if (event && event.type === 'invalidFileType') {
      msg += ' Solo se permiten archivos PDF.';
    }
    this.alertService.error(msg);
    // console.error('Error en la subida del archivo:', event);
  }

  onFileSelect(event: any) {
    const file = event.files[0];
    if (file) {
      this.selectedFile = file;
      this.form.get('ruta_correspondencia')?.setValue(file.name);
      this.form.get('ruta_correspondencia')?.markAsTouched();
      this.form.get('ruta_correspondencia')?.updateValueAndValidity();
    }
  }

  onFileClear() {
    this.selectedFile = null;
    this.form.get('ruta_correspondencia')?.setValue(null);
    this.form.get('ruta_correspondencia')?.markAsTouched();
    this.form.get('ruta_correspondencia')?.updateValueAndValidity();
  }

  // El usuario debe seleccionar o escribir un destinatario para poder guardar
  isDestinatarioValido(): boolean {
    const destinatario = this.form.get('destinatario_1')?.value;
    return (
      destinatario &&
      typeof destinatario === 'object' &&
      !!destinatario.id_usuario_puesto
    );
  }

  onSubmit() {
    if (this.isSaving) return;
    this.isSaving = true;
    let destinatarioRequerido = true;
    let destinatarioIdUsuarioPuesto = null;
    const destinatarioCtrl = this.form.get('destinatario_1');
    let estado = this.form.get('ct_correspondencia_estado')?.value;

    // Validaciones de no repetición entre remitente, destinatario y CC
    const destSel = this.form.get('destinatario_1')?.value;
    const remSel = this.form.get('remitente_1')?.value;
    if (
      destSel &&
      remSel &&
      typeof destSel === 'object' &&
      typeof remSel === 'object'
    ) {
      if (this.isSamePerson(destSel, remSel)) {
        this.alertService.error(
          'El remitente y el destinatario no pueden ser la misma persona (misma CURP, área y puesto).'
        );
        this.isSaving = false;
        return;
      }
    }
    if (Array.isArray(this.selectedCc)) {
      if (destSel && this.containsSamePerson(this.selectedCc, destSel)) {
        this.alertService.error(
          'Una persona en CC coincide con el destinatario. Ajuste la lista para evitar duplicados.'
        );
        this.isSaving = false;
        return;
      }
      if (remSel && this.containsSamePerson(this.selectedCc, remSel)) {
        this.alertService.error(
          'Una persona en CC coincide con el remitente. Ajuste la lista para evitar duplicados.'
        );
        this.isSaving = false;
        return;
      }
      // Deduplicar CC por si el usuario agregó la misma persona varias veces con igual área/puesto
      this.selectedCc = this.dedupeByPersonKey(this.selectedCc);
    }

    
    if (this.data?.mode === 'status') {
      destinatarioRequerido = estado == 4 || estado === '4';
      if (!destinatarioRequerido && destinatarioCtrl) {
        destinatarioCtrl.setValue('');
      }
    } else if (this.data?.mode === 'edit' || this.data?.mode === 'editFull') {
      destinatarioRequerido = false;
    }

    // Validar destinatario solo si es requerido
    if (destinatarioRequerido && destinatarioCtrl) {
      let destinatarioObj = destinatarioCtrl.value;
      if (destinatarioObj === '' || destinatarioObj === null) {
        if (this.data?.mode !== 'status' || estado == 4 || estado === '4') {
          this.alertService.error(
            'Debe ingresar un destinatario (puede seleccionar de la lista o escribir texto libre).'
          );
          destinatarioCtrl.markAsTouched();
          this.isSaving = false;
          return;
        }
        // En status, si el campo está oculto y no es estado 4, no mostrar error
      } else if (typeof destinatarioObj === 'string' && destinatarioObj.trim()) {
        // Si es texto libre, es válido - se enviará como nombre_destinatario
        // No necesitamos hacer nada más aquí
      } else if (
        typeof destinatarioObj === 'object' &&
        (destinatarioObj.id_usuario_puesto || destinatarioObj.curp || destinatarioObj?.informacion?.curp)
      ) {
        // Si viene id de puesto, úsalo como respaldo; si no, validamos por CURP
        if (destinatarioObj.id_usuario_puesto) {
          destinatarioIdUsuarioPuesto = destinatarioObj.id_usuario_puesto;
        }
        // Asegurar selectedDestinatario para obtener CURP después
        this.selectedDestinatario = destinatarioObj;
      } else {
        this.alertService.error(
          'Debe ingresar un destinatario (puede seleccionar de la lista o escribir texto libre).'
        );
        destinatarioCtrl.markAsTouched();
        this.isSaving = false;
        return;
      }
    }

    if (this.data?.mode === 'status') {
      // Se valida el campo de observaciones y el estado
      const obsCtrl = this.form.get('observaciones');
      const estadoCtrl = this.form.get('ct_correspondencia_estado');
      const remitenteCtrl = this.form.get('remitente_1');
      
      obsCtrl?.markAsTouched();
      obsCtrl?.updateValueAndValidity();
      estadoCtrl?.markAsTouched();
      estadoCtrl?.updateValueAndValidity();
      
      
      if (!obsCtrl?.valid || !estadoCtrl?.valid) {
        this.isSaving = false;
        return;
      }
      // dt_correspondencia_id (id_correspondencia)
      const correspondencia = this.data?.correspondencia;
      const dtCorrespondenciaId = correspondencia?.id_correspondencia;
      if (dtCorrespondenciaId) {
        const updatePayload: any = {
          dt_correspondencia_id: dtCorrespondenciaId,
          observaciones: obsCtrl.value,
          ct_correspondencia_estado: estadoCtrl.value,
        };
        // Lógica para enviar destinatario solo si es estado 4 (returnada)
        if (estado == 4 || estado === '4') {
          // Obtener objeto y curp del destinatario seleccionado
          const destinatarioObj = destinatarioCtrl?.value;
          const curpDestinatario = destinatarioObj?.curp || destinatarioObj?.informacion?.curp || '';

          // Reglas: aceptar si hay id_usuario_puesto O al menos CURP
          if (destinatarioIdUsuarioPuesto) {
            updatePayload.id_usuario_puesto_2 = destinatarioIdUsuarioPuesto;
          } else if (curpDestinatario) {
            updatePayload.curp_destinatario = curpDestinatario;
          } else {
            this.alertService.error(
              "Debe seleccionar un destinatario válido para el estado 'Returnada'."
            );
            destinatarioCtrl?.markAsTouched();
            this.isSaving = false;
            return;
          }

          // Agregar datos completos del destinatario si existen
          if (destinatarioObj && typeof destinatarioObj === 'object') {
            const nombreDest = destinatarioObj.nombre || destinatarioObj.informacion?.nombre || '';
            const paternoDest = destinatarioObj.paterno || destinatarioObj.informacion?.paterno || '';
            const maternoDest = destinatarioObj.materno || destinatarioObj.informacion?.materno || '';
            const rfcDest = destinatarioObj.rfc || destinatarioObj.informacion?.rfc || '';

            if (nombreDest) updatePayload.nombre_destinatario = nombreDest;
            if (paternoDest) updatePayload.apellido_paterno_destinatario = paternoDest;
            if (maternoDest) updatePayload.apellido_materno_destinatario = maternoDest;
            if (rfcDest) updatePayload.rfc_destinatario = rfcDest;

          }
        }
        
        this.correspondenceService
          .editarObservaciones(updatePayload)
          .subscribe({
            next: (response: any) => {
              this.isSaving = false;
              if (response && response.success) {
                this.isSuccess = true;
                this.alertService.success(
                  '¡Observación y estado actualizados correctamente!'
                );
                setTimeout(() => {
                  if (this.data?.onSave) {
                    this.data.onSave();
                  }
                  this.modalService.close();
                }, 2000); // Espera para mostrar la animación de éxito
              } else {
                this.isSuccess = false;
                this.alertService.error(
                  'Ocurrió un error al actualizar observaciones y estado.'
                );
              }
            },
            error: (error: any) => {
              this.isSaving = false;
              this.isSuccess = false;
              this.alertService.error(
                'No se pudo guardar la observación y estado.'
              );
              if (error.error && error.error.message) {
                this.alertService.error(error.error.message);
              }
            },
          });
      } else {
        this.alertService.error(
          'No se encontró el identificador de correspondencia. No es posible guardar la observación y estado.'
        );
        this.isSaving = false;
      }
      return;
    }

    const formData = new FormData();
    
    // Campos básicos
    const prioridad = this.form.get('ct_clasificacion_prioridad_id')?.value;
    const formaEntrega = this.form.get('ct_forma_entrega_id')?.value;
    
    formData.append('ct_clasificacion_prioridad_id', prioridad);
    formData.append('ct_forma_entrega_id', formaEntrega);
    
    // Enviar la fecha exactamente como la selecciona el usuario
    let fecha = this.form.get('fecha_correspondencia')?.value || '';
    // Formatear la fecha a 'YYYY-MM-DDT12:00:00' si viene en formato 'YYYY-MM-DD' para el back end
    if (fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      fecha = `${fecha}T12:00:00`;
    }
    formData.append('fecha_correspondencia', fecha);
    
    const folio = this.form.get('folio_correspondencia')?.value;
    const resumen = this.form.get('resumen')?.value;
    formData.append('folio_correspondencia', folio);
    formData.append('resumen_correspondencia', resumen);

    // Días hábiles para respuesta (si el campo está presente y es numérico)
    const diasHabilesVal = this.form.get('dias_habiles')?.value ?? this.form.get('dias_habiles_respuesta')?.value;
    if (diasHabilesVal !== undefined && diasHabilesVal !== null && diasHabilesVal !== '') {
      formData.append('dias_habiles', String(diasHabilesVal));
    }

    if (this.selectedFile) {
      // Si hay un archivo seleccionado, se agrega al FormData
      formData.append('ruta_correspondencia', this.selectedFile);
    } else if (
      (this.data?.mode === 'edit' || this.data?.mode === 'editFull') &&
      this.data.correspondencia?.ruta_correspondencia
    ) {
      formData.append(
        'ruta_correspondencia',
        this.data.correspondencia.ruta_correspondencia
      );
    }
    // Enviar id_usuario_puesto_2 solo si existe (respaldo); CURP ya se adjunta abajo
    if (destinatarioIdUsuarioPuesto) {
      formData.append('id_usuario_puesto_2', destinatarioIdUsuarioPuesto);
    }

    // CURPs: derivar de manera robusta (directo o dentro de informacion)
    // CURP, nombre y RFC destinatario desde selección o valor del control
    let appendedCurpDest = false;
    let destinatarioData = null;
    
    if (this.selectedDestinatario) {
      const curpDestSel =
        this.selectedDestinatario.curp ||
        this.selectedDestinatario?.informacion?.curp ||
        '';
      if (curpDestSel) {
        formData.append('curp_destinatario', curpDestSel);
        appendedCurpDest = true;
        destinatarioData = this.selectedDestinatario;
      }
    }
    if (!appendedCurpDest) {
      const destVal = this.form.get('destinatario_1')?.value;
      // Si es un objeto, intentar extraer CURP
      if (typeof destVal === 'object' && destVal !== null) {
        const curpDestCtrl = destVal?.curp || destVal?.informacion?.curp || '';
        if (curpDestCtrl) {
          formData.append('curp_destinatario', curpDestCtrl);
          destinatarioData = destVal;
        }
      } else if (typeof destVal === 'string' && destVal.trim()) {
        // Si es texto libre, enviarlo como nombre completo del destinatario
        formData.append('nombre_destinatario', destVal.trim());
      }
    }
    
    // Agregar nombre y RFC del destinatario por separado (solo si hay datos estructurados)
    if (destinatarioData) {
      const nombreDest = destinatarioData.nombre || destinatarioData.informacion?.nombre || '';
      const paternoDest = destinatarioData.paterno || destinatarioData.informacion?.paterno || '';
      const maternoDest = destinatarioData.materno || destinatarioData.informacion?.materno || '';
      const rfcDest = destinatarioData.rfc || destinatarioData.informacion?.rfc || '';
      
      if (nombreDest) formData.append('nombre_destinatario', nombreDest);
      if (paternoDest) formData.append('apellido_paterno_destinatario', paternoDest);
      if (maternoDest) formData.append('apellido_materno_destinatario', maternoDest);
      if (rfcDest) formData.append('rfc_destinatario', rfcDest);
    }

    // CURP, nombre y RFC remitente desde selección o valor del control
    let appendedCurpRem = false;
    let remitenteData = null;
    
    if (this.selectedRemitente) {
      const curpRemSel =
        this.selectedRemitente.curp ||
        this.selectedRemitente?.informacion?.curp ||
        '';
      if (curpRemSel) {
        formData.append('curp_remitente', curpRemSel);
        appendedCurpRem = true;
        remitenteData = this.selectedRemitente;
      }
    }
    if (!appendedCurpRem) {
      const remVal = this.form.get('remitente_1')?.value;
      // Si es un objeto, intentar extraer CURP
      if (typeof remVal === 'object' && remVal !== null) {
        const curpRemCtrl = remVal?.curp || remVal?.informacion?.curp || '';
        if (curpRemCtrl) {
          formData.append('curp_remitente', curpRemCtrl);
          remitenteData = remVal;
        }
      } else if (typeof remVal === 'string' && remVal.trim()) {
        // Si es texto libre, enviarlo como nombre completo del remitente
        formData.append('nombre_remitente', remVal.trim());
      }
    }
    
    // Agregar nombre y RFC del remitente por separado (solo si hay datos estructurados)
    if (remitenteData) {
      const nombreRem = remitenteData.nombre || remitenteData.informacion?.nombre || '';
      const paternoRem = remitenteData.paterno || remitenteData.informacion?.paterno || '';
      const maternoRem = remitenteData.materno || remitenteData.informacion?.materno || '';
      const rfcRem = remitenteData.rfc || remitenteData.informacion?.rfc || '';
      
      if (nombreRem) formData.append('nombre_remitente', nombreRem);
      if (paternoRem) formData.append('apellido_paterno_remitente', paternoRem);
      if (maternoRem) formData.append('apellido_materno_remitente', maternoRem);
      if (rfcRem) formData.append('rfc_remitente', rfcRem);
    }

    // CC (remitentes adicionales) por CURP como JSON (solo en modo agregar)
    if (this.data?.mode === 'add' && Array.isArray(this.selectedCc) && this.selectedCc.length) {
      const curpsCC = this.selectedCc
        .map((p: any) => p?.curp || p?.informacion?.curp)
        .filter((c: any) => !!c);
      
      const nombresCC = this.selectedCc
        .map((p: any) => p?.nombre || p?.informacion?.nombre || '')
        .filter((n: any) => !!n);
      
      const apellidosPaternosCC = this.selectedCc
        .map((p: any) => p?.paterno || p?.informacion?.paterno || '')
        .filter((ap: any) => !!ap);
      
      const apellidosMarternosCC = this.selectedCc
        .map((p: any) => p?.materno || p?.informacion?.materno || '')
        .filter((am: any) => !!am);
      
      const rfcsCC = this.selectedCc
        .map((p: any) => p?.rfc || p?.informacion?.rfc)
        .filter((r: any) => !!r);
      
      if (curpsCC.length) {
        try {
          formData.append('curps_remitentes_adicionales', JSON.stringify(curpsCC));
          formData.append('nombres_remitentes_adicionales', JSON.stringify(nombresCC));
          formData.append('apellidos_paternos_remitentes_adicionales', JSON.stringify(apellidosPaternosCC));
          formData.append('apellidos_maternos_remitentes_adicionales', JSON.stringify(apellidosMarternosCC));
          formData.append('rfcs_remitentes_adicionales', JSON.stringify(rfcsCC));
        } catch (e) {
          console.error('Error al agregar CC al FormData:', e);
        }
      }
    }

    // ct_usuarios_in: no enviarlo en inserción; solo en edición/estado
    if (this.data?.mode === 'edit' || this.data?.mode === 'editFull' || this.data?.mode === 'status') {
      let id_usuario_final = '';
      if (this.data?.currentUser?.user?.id_usuario) {
        id_usuario_final = this.data.currentUser.user.id_usuario;
      } else if (this.data?.currentUser?.user?.ct_usuario_in) {
        id_usuario_final = this.data.currentUser.user.ct_usuario_in;
      } else if (this.data?.id_usuario) {
        id_usuario_final = this.data.id_usuario;
      } else if (this.id_usuario) {
        id_usuario_final = this.id_usuario;
      }
      this.form.get('ct_usuarios_in')?.setValue(id_usuario_final);
      formData.append('ct_usuarios_in', this.form.get('ct_usuarios_in')?.value);
    }


    // Si no hay archivo nuevo, no se envia
    if (
      this.data?.mode === 'editFull' &&
      this.data.correspondencia?.id_correspondencia
    ) {
      // Agregar id_correspondencia al FormData
      formData.append(
        'id_correspondencia',
        this.data.correspondencia.id_correspondencia
      );
      this.correspondenceService.editCorrespondenceFull(formData).subscribe({
        next: (response: any) => {
          this.isSaving = false;
          if (
            response &&
            (response.id_correspondencia ||
              response.folio_sistema ||
              response.success)
          ) {
            this.isSuccess = true;
            this.alertService.success(
              '¡Correspondencia actualizada correctamente!'
            );
            setTimeout(() => {
              if (this.data?.onSave) {
                this.data.onSave();
              }
              this.modalService.close();
            }, 2000); // Espera para mostrar la animación de éxito
          } else {
            this.isSuccess = false;
            this.alertService.error('Ocurrió un error al actualizar.');
          }
        },
        error: (error: any) => {
          this.isSaving = false;
          this.isSuccess = false;
          this.alertService.error('No se pudo actualizar la correspondencia.');
          if (error.error && error.error.message) {
            this.alertService.error(error.error.message);
          }
        },
      });
    } else if (
      this.data?.mode === 'edit' &&
      this.data.correspondencia?.id_correspondencia
    ) {
      this.correspondenceService.updateCorrespondence(formData).subscribe({
        next: (response: any) => {
          this.isSaving = false;
          // Muestra el mensaje si la respuesta tiene un id o folio, o success true
          if (
            response &&
            (response.id_correspondencia ||
              response.folio_sistema ||
              response.success)
          ) {
            this.isSuccess = true;
            this.alertService.success(
              '¡Correspondencia actualizada correctamente!'
            );
            setTimeout(() => {
              if (this.data?.onSave) {
                this.data.onSave();
              }
              this.modalService.close();
            }, 2000); // Espera para mostrar la animación de éxito
          } else {
            this.isSuccess = false;
            this.alertService.error('Ocurrió un error al actualizar.');
          }
        },
        error: (error: any) => {
          this.isSaving = false;
          this.isSuccess = false;
          this.alertService.error('No se pudo actualizar la correspondencia.');
          if (error.error && error.error.message) {
            this.alertService.error(error.error.message);
          }
        },
      });
    } else {
      const isEditMode =
        this.data?.mode === 'edit' || this.data?.mode === 'editFull';
      const peticion =
        this.data.mode === 'edit'
          ? this.correspondenceService.editCorrespondenceFull(formData)
          : this.correspondenceService.createCorrespondence(formData);

      peticion.subscribe({
        next: (response: any) => {
          this.isSaving = false;
          if (response && (response.success || response.id_correspondencia)) {
            this.isSuccess = true;
            this.alertService.success(
              `¡Correspondencia ${
                isEditMode ? 'editada' : 'agregada'
              } correctamente!`
            );
            setTimeout(() => {
              if (this.data?.onSave) {
                this.data.onSave();
              }
              this.modalService.close();
            }, 2000); // Espera para mostrar la animación de éxito
          } else {
            this.isSuccess = false;
            this.alertService.error(
              `Ocurrió un error al ${
                isEditMode ? 'editar' : 'agregar'
              } la correspondencia.`
            );
          }
        },
        error: (error: any) => {
          this.isSaving = false;
          this.isSuccess = false;
          this.alertService.error('No se pudo guardar la correspondencia.');
          if (error.error && error.error.message) {
            this.alertService.error(error.error.message);
          }
        },
      });
    }
  }

  ngOnDestroy(): void {
    if (this.docClickListener) {
      document.removeEventListener('click', this.docClickListener, true);
    }
  }

  onOptionPointerDown(
    ev: Event,
    item: any,
    tipo: 'destinatario' | 'remitente'
  ) {
    ev.preventDefault();
    ev.stopPropagation();
    this.lastPointerSelection = true;
    const controlName =
      tipo === 'destinatario' ? 'destinatario_1' : 'remitente_1';
    const control = this.form.get(controlName);
    control?.setValue(item);

    const label: string =
      item?.nombreCompleto ||
      [
        item?.informacion?.nombre,
        item?.informacion?.apellido_paterno,
        item?.informacion?.apellido_materno,
      ]
        .filter(Boolean)
        .join(' ');
    try {
      const inputEl: HTMLInputElement | null = document.querySelector(
        `input#${controlName}`
      );
      if (inputEl) inputEl.value = label || '';
    } catch {}

    setTimeout(() => {
      if (tipo === 'destinatario') {
        this.filteredDestinatarios = [];
        if (this.autoDestinatario) this.autoDestinatario.hide();
      } else {
        this.filteredRemitentes = [];
        if (this.autoRemitente) this.autoRemitente.hide();
      }
    }, 0);

    this.phantomClickBlockUntil = Date.now() + 450;

    try {
      const inputBlur: HTMLInputElement | null = document.querySelector(
        `input#${controlName}`
      );
      inputBlur?.blur();
    } catch {}

    setTimeout(() => {
      const nextId = this.resolveNextFieldId(tipo);
      if (nextId) {
        const nextEl = document.getElementById(nextId) as
          | HTMLInputElement
          | HTMLSelectElement
          | null;
        if (nextEl) nextEl.focus();
      }
    }, 35);
  }

  onInputBlur(tipo: 'destinatario' | 'remitente') {
    if (this.pendingCloseTimer) clearTimeout(this.pendingCloseTimer);
    this.pendingCloseTimer = setTimeout(() => {
      if (!this.lastPointerSelection) {
        if (tipo === 'destinatario') this.filteredDestinatarios = [];
        else this.filteredRemitentes = [];
      }
      this.lastPointerSelection = false;
    }, 80);
  }

  private resolveNextFieldId(
    tipo: 'destinatario' | 'remitente'
  ): string | null {
    if (tipo === 'destinatario') {
      const exists = document.getElementById('remitente_1');
      if (exists) return 'remitente_1';
    } else {
      if (this.data?.mode !== 'status') {
        const prio = document.getElementById('ct_clasificacion_prioridad_id');
        if (prio) return 'ct_clasificacion_prioridad_id';
      }
    }
    return null;
  }

  // Muestra el PDF de correspondencia en el modal reutilizable
  verPdfCorrespondencia(nombreArchivo: string) {
    if (!nombreArchivo) {
      this.alertService.error(
        'No hay archivo de correspondencia para mostrar.'
      );
      return;
    }
    this.correspondenceService
      .getCorrespondenceDocument(nombreArchivo)
      .subscribe({
        next: (blob: Blob) => {
          const blobUrl = URL.createObjectURL(blob);
          const safeUrl =
            (window as any).ng &&
            (window as any).ng.core &&
            (window as any).ng.core.DomSanitizer
              ? (
                  window as any
                ).ng.core.DomSanitizer.bypassSecurityTrustResourceUrl(blobUrl)
              : blobUrl;
          this.modalService.open(
            undefined,
            `Documento de correspondencia ${nombreArchivo}`,
            undefined,
            undefined,
            safeUrl
          );
        },
        error: () => {
          this.alertService.error(
            'No se pudo obtener el PDF de correspondencia.'
          );
        },
      });
  }

  displayWithNombreArea = (item: any): string => {
    if (!item) return '';
    const nombre = item.nombreCompleto || '';
    const area = item.area || item.nombre_area || '';
    return area ? `${nombre} — ${area}` : nombre;
  };

  onDiasHabilesInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const value = input.value;
    // Se limitan a solo números y se eliminan caracteres no numéricos
    input.value = value.replace(/[^0-9]/g, '');

    const numericValue = parseInt(input.value, 10);

    // Rango de 0 a 365 (permitir 0 según payload)
    if (Number.isNaN(numericValue)) {
      input.value = '';
      return;
    }
    if (numericValue < 0 || numericValue > 365) {
      input.value = '';
    }
  }
}
