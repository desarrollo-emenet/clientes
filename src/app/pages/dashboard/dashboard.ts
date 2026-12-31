import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { ClientService } from '../../services/user/clientService';
import { toast } from "ngx-sonner";
import { firstValueFrom } from 'rxjs';
import { UserService } from '../../services/user/user-service';
import { HttpErrorResponse } from '@angular/common/http';
import { HttpService } from '../../services/utility/http.service';
import { ContactoService } from '../../services/utility/contacto.service';
import { CalculoService } from '../../services/utility/calculo.service';
import { ObservableService } from '../../services/utility/observable.service';
import { infoCliente } from '../../models/info-cliente';
import { Preloader } from '../../shared/preloader/preloader';
import { AvatarModule } from 'primeng/avatar';

export interface Aviso {
  titulo: string;
  mensaje: string;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, CurrencyPipe, CommonModule, Preloader, AvatarModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css'
})
export class Dashboard implements OnInit {

  avisos: Aviso[] = [
  {
    titulo: 'Mantenimiento programado',
    mensaje: 'El día viernes 25 realizaremos mejoras en nuestra red de 02:00 a 04:00 AM. El servicio podría presentar intermitencias.'
  },
  {
    titulo: 'Corte de fibra',
    mensaje: 'No manipule ni altere su equipo, personal ya se encuentra laborando para restablecer el servicio.'
  }
];

  mostrarMensaje!: boolean;
  tipoMensaje: 'baja' | 'adeudo' | 'aviso' | null = null;
  tutorialAbierto = false;
  tutorialSeleccionado: 'estadoCuenta' | 'registrarPago' | null = null;

  infoCliente!: infoCliente;
  loading!: boolean;
  servicios: any = { internet: [] };
  totalMensual: number = 0;
  clienteAv: any = { nombre: '', cliente: '', avatarUrl: '' };

  constructor(
    private clientS: ClientService,
    private http: HttpService,
    private user: UserService,
    protected contactoService: ContactoService,
    protected calculo: CalculoService,
    private ObservableService: ObservableService,
  ) { }

  ngOnInit(): void {
    this.ObservableService.cliente$.subscribe(info => {
      if (!info) { return; }
      this.clienteAv = { ...info, avatarUrl: info.avatarUrl || null };
    });
    const numeroCliente = this.user.obtenerServicioActivo();
    if (!numeroCliente) return;
    this.loadClientData(numeroCliente);
  }

  protected async loadClientData(numeroCliente: string): Promise<void> {
    try {
      this.loading = true;

      const { cliente, servicios } = await firstValueFrom(this.clientS.getClientePorNumero(numeroCliente));
      this.infoCliente = cliente;
      this.servicios = servicios;
      this.verificarMensajes(this.infoCliente);
      this.ObservableService.actualizarObs(cliente, this.calculo.construirNotificaciones(cliente), servicios)
      this.totalMensual = this.calculo.calcularTotalMensual(servicios)
    } catch (error) {
      this.http.errorHttp(error as HttpErrorResponse, 'Error al cargar los datos');
    } finally {
      this.loading = false;
    }
  }

  protected irAContratar() {
    window.open('https://emenet.mx/planes', '_blank');
  }

  protected copiarAlPortapapeles(texto: string): void {
    if (!texto) return;
    navigator.clipboard.writeText(texto).then(() => {
      toast.dismiss();
      toast.success('Copiado al portapapeles');
    }).catch(() => {
      toast.dismiss();
      toast.error('No se pudo copiar');
    });
  }

  protected getSaludo(): string {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 12) { return 'Buenos días'; }
    if (hour >= 12 && hour < 19) { return 'Buenas tardes'; }
    return 'Buenas noches';
  }

  private verificarMensajes(cliente: any): void {
    if (cliente.clasificacion === 'BAJA') {
      this.tipoMensaje = 'baja'; this.mostrarMensaje = true;
      return;
    }
    const dia = new Date().getDate();
    if (dia >= 5 && Number(cliente.deuda) > 0) {
      this.tipoMensaje = 'adeudo'; this.mostrarMensaje = true;
    }

    //realziar cambio para mostrar avisos cuando haya algo
    /*if(cliente.pais === 'Mexico'){
      this.tipoMensaje = 'aviso'; this.mostrarMensaje = true;
      return
    }*/

  }

  abrirTutorial(tutorial: 'estadoCuenta' | 'registrarPago'): void {
    this.tutorialSeleccionado = tutorial;
    this.tutorialAbierto = true;
  }

  cerrarTutorial(): void { this.tutorialAbierto = false; }

  verTutorialCompleto(): void {
    const elemento = document.querySelector('.tutorial-view__video') as HTMLElement | null;
    if (!elemento) return;
    if (!document.fullscreenElement) {
      elemento.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  }
}
