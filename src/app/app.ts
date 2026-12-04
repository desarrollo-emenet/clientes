import { Component, signal, HostListener, OnDestroy, NgZone } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { NgIf, NgClass, AsyncPipe } from '@angular/common';
import { Platform } from '@angular/cdk/platform';

import { Header } from './shared/header/header';
import { NotificationService } from './services/utility/notification.service';
import { ClientService } from './services/user/clientService';
import { LoginS } from './services/auth/login';
import { NavComponent } from './shared/nav/nav';
import { HttpService } from './services/utility/http.service';

import { filter } from 'rxjs/operators';
import { firstValueFrom, Subscription } from 'rxjs';
import { NgxSonnerToaster } from 'ngx-sonner';

import { App as CapacitorApp, } from '@capacitor/app';
import { PluginListenerHandle } from '@capacitor/core';
import { AppUpdateService } from './services/capacitor/app-update.service';
import {
  ActionPerformed,
  PushNotificationSchema,
  PushNotifications,
  Token,
} from '@capacitor/push-notifications'


@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NgIf, NgClass, NavComponent, Header, ReactiveFormsModule, AsyncPipe, NgxSonnerToaster],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnDestroy {
  //protected readonly title = signal('Marcos');

  private backButtonListener?: PluginListenerHandle;

  bannerVisible$;
  notification$;

  showSidebar = true;
  showheader = true;
  showFooter = true;

  /** Controla si el bottom nav está oculto */
  bottomNavOculto = false;

  private posicionScrollAnterior = 0;
  private readonly UMBRAL_SCROLL = 8;  // px mínimos para reaccionar
  private rutaSub!: Subscription;

  rutasSinNav = [
    '/iniciar-sesion',
    '/crear-cuenta',
    '/aviso-privacidad',
    '/recuperar-password',
    '/response-password',
    '/email-verificado',
    '/servicios',
    '/formulario',
    '/ver-ticket',
    '/404',
    '/'
  ];

  rutasSinFooter = [
    "/iniciar-sesion",
    "/crear-cuenta",
    "/recuperar-password",
    '/response-password',
    '/email-verificado',
    '/dashboard',
    '/servicios',
    '/estadoCuenta',
    '/formas-de-pago',
    '/visitas',
    '/edit-perfil',
    '/faq',
    '/formulario-pagos',
    '/adicionales',
    '/speedtest',
  ];

  constructor(
    private router: Router,
    private platform: Platform,
    private ngZone: NgZone,
    private auth: LoginS,
    private bannerService: NotificationService,
    private clientS: ClientService,
    protected http: HttpService,
    private appUpdateService: AppUpdateService
  ) {

    this.bannerVisible$ = this.bannerService.bannerVisible$;
    this.notification$ = this.bannerService.currentNotification$;

    if (this.platform.ANDROID) { this.initPush(); }

    this.actualizarVistas(window.location.pathname);

    this.rutaSub = this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: NavigationEnd) => {
        const url = event.urlAfterRedirects ?? event.url;
        this.actualizarVistas(url);
        this.bottomNavOculto = false;
        this.posicionScrollAnterior = 0;
      });
  }

  @HostListener('window:scroll')
  onScroll(): void {
    if (!this.showSidebar) return;

    const posicionActual = window.scrollY;
    const diferencia = posicionActual - this.posicionScrollAnterior;

    if (Math.abs(diferencia) < this.UMBRAL_SCROLL) return;

    this.bottomNavOculto = diferencia > 0;
    this.posicionScrollAnterior = posicionActual;
  }

  ngOnDestroy(): void {
    this.rutaSub?.unsubscribe();
    this.backButtonListener?.remove();
  }

  async ngOnInit(): Promise<void> {
    if (!this.platform.ANDROID) return;
    this.appUpdateService.verificarActualizacion();
    this.backButtonListener = await CapacitorApp.addListener('backButton',
      ({ canGoBack }) => {
        // Permite a modales abiertos cerrarse antes de navegar atrás
        const alguienLoManejo = !window.dispatchEvent(new CustomEvent('app-back', { cancelable: true }));
        if (alguienLoManejo) { return; }
        if (canGoBack) { window.history.back(); return; }
        CapacitorApp.exitApp();
      }
    );
  }

  private actualizarVistas(url: string): void {
    if (!url) return;
    const urlLimpia = url.split('?')[0];
    this.showSidebar = !this.rutasSinNav.includes(urlLimpia);
    this.showheader = !this.rutasSinNav.includes(urlLimpia);
    this.showFooter = !this.rutasSinFooter.some(r => urlLimpia.startsWith(r));
  }

  async initPush(): Promise<void> {

    PushNotifications.requestPermissions().then((result) => {
      if (result.receive === 'granted') {
        PushNotifications.register();
      } else {
        console.error('Permiso de notificaciones denegado');
      }
    });

    PushNotifications.addListener('registration', async (token: Token) => {
      //console.log('token enviado al servidor: ' + token.value);

      localStorage.setItem('fcm_token', token.value);
      if (!localStorage.getItem('fcm_token')) {
        return;
      }

      /*try {
        await firstValueFrom(this.clientS.enviarTokenNoti(token.value, 'android'));
      } catch (error) {
        this.http.errorHttp(error as HttpErrorResponse, 'Error al sincronizar datos');
      }*/
    });

    PushNotifications.addListener('registrationError', (error: any) => {
      console.error('Push registration error: ' + error);
    });

    PushNotifications.addListener('pushNotificationReceived', (notification: PushNotificationSchema) => {
      console.log('Push notification received: ' + JSON.stringify(notification));

      this.ngZone.run(() => {
        this.bannerService.mostrar(notification.title || '', notification.body || '', notification.data);
      });
    });

    PushNotifications.addListener('pushNotificationActionPerformed', (action: ActionPerformed) => {
      console.log('Push notification action performed: ' + JSON.stringify(action));
      this.procesarRedireccion(action.notification.data);
    });


  }


  clickBanner() {
    this.notification$.subscribe(notif => {
      if (notif && notif.data) {
        this.procesarRedireccion(notif.data);
      }
    }).unsubscribe(); // Nos desuscribimos de inmediato para evitar bucles
    this.bannerService.ocultar();
  }

  cerrarBanner(event: Event) {
    event.stopPropagation(); // Evita que se dispare el click del banner completo
    this.bannerService.ocultar();
  }

  procesarRedireccion(data: any) {
    if (data && data.tipo) {
      const numero = localStorage.getItem('servicio_activo')
      this.ngZone.run(() => {
        switch (data.tipo) {

          case 'pago':
          case 'recordatorio_pago':
            if (numero) {
              this.auth.goNavigate('/formas-de-pago');
            } else {
              this.auth.goNavigate('/servicios', false)
            }
            break;

          case 'deuda':
            if (numero) {
              this.auth.goNavigate('/estadoCuenta');
            } else {
              this.auth.goNavigate('/servicios', false)
            }
            break;
          default:
            this.auth.goNavigate('/dashboard');
            break;
        }
      });
    }
  }

}

