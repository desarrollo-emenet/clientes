import { Routes } from '@angular/router';

import { requireAuthGuard } from './guards/require-auth-guard';

import { Login } from './auth/login/login';
import { CreateAccount } from './auth/create-account/create-account';
import { Recover } from './auth/recover/recover';
import { ResponseRecover } from './auth/responseRecover/response-recover';

import { Dashboard } from './pages/dashboard/dashboard';
import { Client } from './pages/client/client';
import { Payment } from './pages/payment/payment';
import { Visits } from './pages/visits/visits';
import { EditProfile } from './pages/edit-profile/edit-profile';
import { EmailVerificado } from './auth/email-verificado/email-verificado';
import { emailVerificadoGuard } from './guards/email-verificado-guard';
import { Service } from './pages/service/service';
import { serviceAccessGuard } from './guards/service-access-guard';
import { FAQ } from './pages/faq/faq';
import { FormPagos } from './pages/form-pagos/form-pagos';
import { Adicionales } from './pages/adicionales/adicionales';
import { recoverEmailGuard } from './guards/recover-email-guard';
import { SpeedTest } from './pages/speed-test/speed-test';
import { AvisoPrivacidad } from './pages/aviso-privacidad/aviso-privacidad';
import { Perfil } from './pages/perfil/perfil';
import { Reportes } from './pages/reportes/reportes';


export const routes: Routes = [
  { path: '', redirectTo: '/iniciar-sesion', pathMatch: 'full' },    //si no coinicide con ninguna ruta regresa al inicio de sesion

  { path: 'iniciar-sesion', component: Login },
  { path: 'crear-cuenta', component: CreateAccount },
  { path: 'recuperar-password', component: Recover },
  { path: 'response-password', component: ResponseRecover, canActivate: [recoverEmailGuard] },
  { path: 'email-verificado', component: EmailVerificado, canActivate: [emailVerificadoGuard] },
  { path: 'aviso-privacidad', component: AvisoPrivacidad},


  // Requieren login
  { path: 'dashboard/:numero_cliente', component: Dashboard, canActivate: [requireAuthGuard, serviceAccessGuard] },
  { path: 'servicios', component: Service, canActivate: [requireAuthGuard] },
  { path: 'estadoCuenta/:numero_cliente', component: Client, canActivate: [requireAuthGuard] },
  { path: 'formas-de-pago/:numero_cliente', component: Payment, canActivate: [requireAuthGuard] },
  { path: 'visitas/:numero_cliente', component: Visits, canActivate: [requireAuthGuard] },
  { path: 'edit-perfil', component: EditProfile, canActivate: [requireAuthGuard] },
  { path: 'mi-perfil', component: Perfil, canActivate:[requireAuthGuard] },
  { path: 'faq', component: FAQ, canActivate: [requireAuthGuard] },
  { path: 'formulario-pagos/:numero_cliente', component: FormPagos, canActivate: [requireAuthGuard] },
  { path: 'adicionales', component: Adicionales, canActivate: [requireAuthGuard]},
  { path: 'speedtest', component: SpeedTest, canActivate: [requireAuthGuard]},
  { path: 'reportes/:numero_cliente', component: Reportes, canActivate: [requireAuthGuard]},


  { path: '**', redirectTo: '/iniciar-sesion' }

];
