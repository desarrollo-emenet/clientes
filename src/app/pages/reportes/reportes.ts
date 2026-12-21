import { HttpErrorResponse } from '@angular/common/http';
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIf } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { firstValueFrom } from 'rxjs';
import { CompressService } from '../../services/utility/compress.service';
import { LoginS } from '../../services/auth/login';
import { HttpService } from '../../services/utility/http.service';
import { ClientService } from '../../services/user/clientService';
import { CalculoService } from '../../services/utility/calculo.service';
import { ObservableService } from '../../services/utility/observable.service';
import { UserService } from '../../services/user/user-service';
import { Preloader } from '../../shared/preloader/preloader';
import { infoCliente } from '../../models/info-cliente';
import { toast } from 'ngx-sonner';


@Component({
  selector: 'app-reportes',
  imports: [RouterLink, Preloader, NgIf, ReactiveFormsModule],
  templateUrl: './reportes.html',
  styleUrl: './reportes.css'
})
export class Reportes {

  infoCliente!: infoCliente;
  reportForm!: FormGroup;

  loading = false;
  processingFile = false;
  isDragging = false;
  loadingReporte = false;

  archivoSeleccionado: File | null = null;
  imagePreview: string | ArrayBuffer | null = null;

  private readonly MAX_FILE_SIZE = 2 * 1024 * 1024;

  private readonly TIPOS_PERMITIDOS = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'application/pdf'
  ];

  readonly problemas = [
    { id: '6', nombre: 'Internet lento', icono: 'fa-gauge-high', plantillaDetalle: 'Presento lentitud en mi servicio.' },
    { id: '7', nombre: 'Sin internet', icono: 'fa-wifi', plantillaDetalle: 'No tengo conexión a internet.' },
    { id: '8', nombre: 'Servicio intermitente', icono: 'fa-plug', plantillaDetalle: 'La conexión es de forma intermitente.' },
    { id: '9', nombre: 'Otro problema', icono: 'fa-circle-question', plantillaDetalle: '' },
  ];

  constructor(
    private fb: FormBuilder,
    private user: UserService,
    private clientS: ClientService,
    private calculo: CalculoService,
    protected http: HttpService,
    private ObservableService: ObservableService,
    private compress: CompressService,
    protected auth: LoginS
  ) { }


  async ngOnInit(): Promise<void> {
    this.crearFormulario();
    const numeroCliente = this.user.obtenerServicioActivo();
    if (!numeroCliente) {
      console.error('No se encontró el número de cliente activo.');
      return;
    }
    await this.loadClientData(numeroCliente);
    await this.cargarInfo();
  }

  private crearFormulario(): void {
    this.reportForm = this.fb.group({
      cliente: ['', Validators.required],
      telefono: [null, [Validators.required, Validators.pattern(/^\d{3}-\d{3}-\d{4}$/)]],
      problema: ['', Validators.required],
      detalle: ['', [Validators.required, Validators.maxLength(500)]],
      evidencia: [null as File | null],
      plataforma: ['mi emenet']
    });
  }

  get f() { return this.reportForm.controls; }


  protected async loadClientData(numeroCliente: string): Promise<void> {
    this.loading = true;
    try {
      const { cliente, servicios } = await firstValueFrom(this.clientS.getClientePorNumeroActualizado(numeroCliente));
      this.infoCliente = cliente;
      this.reportForm.patchValue({
        cliente: cliente.cliente,
        problema: this.obtenerProblemaInicial(cliente)
      });
      const problemaInicial = this.obtenerProblemaInicial(cliente);
      if (problemaInicial) {
        this.seleccionarProblema(problemaInicial, false);
      }
      this.ObservableService.actualizarObs(cliente, this.calculo.construirNotificaciones(cliente), servicios);
      //console.log('Datos del cliente cargados correctamente:', cliente, servicios);
    } catch (error) {
      this.http.errorHttp(error as HttpErrorResponse, 'Error al cargar los datos');
    } finally {
      this.loading = false;
    }
  }

  get servicioSuspendido(): boolean {
    return this.infoCliente?.infoRed.estado?.toLowerCase() === 'suspendido';
  }

  get puedeReportar(): boolean {
    if (!this.infoCliente || this.servicioSuspendido) { return false; }
    const clasificacion = this.infoCliente.clasificacion.toUpperCase();
    const estado = this.infoCliente.infoRed.estado?.toLowerCase();
    return clasificacion === 'INA' || estado === 'activo';
  }


  seleccionarProblema(id: string, isTouch: boolean = false): void {
    const problemaControl = this.reportForm.get('problema');
    const detalleControl = this.reportForm.get('detalle');

    problemaControl?.setValue(id);
    if (isTouch) {
      problemaControl?.markAsTouched();
    }

    if (!detalleControl) return;

    const nuevaPlantilla = this.problemas.find((p) => p.id === id)?.plantillaDetalle ?? '';
    const valorActual = (detalleControl.value || '').trim();
    const esPlantillaAutomatica = this.problemas.some(
      (p) => p.plantillaDetalle.trim() === valorActual
    );

    if (!valorActual || esPlantillaAutomatica) {
      detalleControl.setValue(nuevaPlantilla);

      if (isTouch) {
        detalleControl.markAsDirty();
      }
      detalleControl.updateValueAndValidity();
    }
  }


  private obtenerProblemaInicial(cliente: infoCliente): string {

    const clasificacion = cliente.clasificacion?.toUpperCase();
    const estado = cliente.infoRed?.estado?.toLowerCase();
    const estadoFibra = cliente.infoRed?.estadoFibra?.toLowerCase();
    if (clasificacion === 'INA') { return '6'; }
    if (estado !== 'activo') { return ''; }

    switch (estadoFibra) {
      case 'waiting':
        return '7';
      case 'bound':
        return '6';
      default:
        return '8';
    }
  }

  private async processFile(file: File): Promise<void> {
    if (this.processingFile) { return; }

    if (!this.TIPOS_PERMITIDOS.includes(file.type)) {
      toast.error('Tipo de archivo no permitido.');
      return;
    }
    this.processingFile = true;

    try {
      const archivo = file.type.startsWith('image/')
        ? await this.compress.compressImage(file)
        : file;

      if (archivo.size > this.MAX_FILE_SIZE) {
        toast.error('El archivo no debe superar los 2 MB.');
        return;
      }

      this.archivoSeleccionado = archivo;
      //this.selectedFile = archivo;

      this.imagePreview = archivo.type.startsWith('image/')
        ? await this.generatePreview(archivo)
        : 'assets/img/pdf.webp';

      const evidenciaControl = this.reportForm.get('evidencia');

      evidenciaControl?.setValue(archivo);
      evidenciaControl?.markAsDirty();
      evidenciaControl?.markAsTouched();
      evidenciaControl?.updateValueAndValidity();

    } catch (error) {
      console.error('Error al procesar archivo:', error);
      toast.error('No fue posible procesar el archivo.');
    } finally {
      this.processingFile = false;
    }
  }

  private generatePreview(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);

      reader.readAsDataURL(file);
    });
  }

  eliminarArchivo(): void {
    this.archivoSeleccionado = null;
    this.imagePreview = null;
    this.f['evidencia']?.reset(null);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragging = false;
  }

  onFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) { this.processFile(file); }
    input.value = '';
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.isDragging = false;
    const file = event.dataTransfer?.files?.[0];
    if (!file) { return; }
    this.processFile(file);
  }

  async enviarReporte(): Promise<void> {
    if (!this.puedeReportar) {
      toast.error('No puedes enviar un reporte en este momento.');
      return;
    }

    if (this.processingFile) {
      toast.warning('Espera a que termine de procesarse el archivo.');
      return;
    }
    if (this.reportForm.invalid) { this.reportForm.markAllAsDirty(); this.reportForm.markAllAsDirty(); return; }

    this.loadingReporte = true;

    try {
      //const formData = this.crearFormData();
      await firstValueFrom(this.clientS.enviarReporte(this.crearFormData()));
      toast.success('Datos enviados');
      //console.log('Datos enviados:');
      //formData.forEach((value, key) => { console.log(key, value); });
      this.limpiarFormulario();
    } catch (error) {
      toast.error('Error al enviar el reporte');
      //console.error('Error al enviar el reporte:', error);
    } finally {
      this.loadingReporte = false;
    }
  }

  private crearFormData(): FormData {
    const raw = this.reportForm.getRawValue();
    const formData = new FormData();
    //const cliente = this.infoCliente?.cliente ?? '';

    //const formData = new FormData();
    formData.append('cliente', raw.cliente);
    formData.append('telefono', raw.telefono.replace(/\D/g, ''));
    formData.append('problema', raw.problema);
    formData.append('detalle', raw.detalle);
    formData.append('plataforma', raw.plataforma);

    if (this.archivoSeleccionado) {
      formData.append('evidencia', this.archivoSeleccionado);
    }
    return formData;
  }

  private limpiarArchivo(): void {
    this.archivoSeleccionado = null;
    this.imagePreview = null;
    this.processingFile = false;
    this.isDragging = false;
  }

  limpiarFormulario(): void {
    this.reportForm.reset({
      cliente: this.infoCliente?.cliente ?? '',
      problema: this.infoCliente
        ? this.obtenerProblemaInicial(this.infoCliente)
        : '',
      descripcion: '',
      evidencia: null
    });

    this.limpiarArchivo();
  }

  cancelarReporte(): void {
    this.reportForm.reset({
      cliente: this.infoCliente?.cliente ?? '',
      problema: this.infoCliente
        ? this.obtenerProblemaInicial(this.infoCliente)
        : '',
      descripcion: '',
      evidencia: null
    });

    this.limpiarArchivo();
  }

  soloNumeros(event: Event, controlName: string, maxLength: number, isFormateado: boolean = true): void {
    this.user.soloNumeros(event, this.reportForm, controlName, maxLength, isFormateado);
  }

  private cargarInfo(): void {
    const telefono = this.infoCliente.telefono?.replace(/\s/g, '').substring(0, 10) ?? '';
    const telefonoFormateado = this.user.formatearTextoTelefono(telefono);
    this.reportForm.patchValue({ telefono: telefonoFormateado });

  }


  /*  debugFormulario(): void {
    console.log('Estado general:', this.reportForm.status);
    console.log('Formulario válido:', this.reportForm.valid);
    console.log('Valores:', this.reportForm.value);
  
    Object.entries(this.reportForm.controls).forEach(([nombre, control]) => {
      console.log(`${nombre}:`, {
        value: control.value,
        status: control.status,
        errors: control.errors,
        touched: control.touched,
        dirty: control.dirty
      });
    });*/
}

