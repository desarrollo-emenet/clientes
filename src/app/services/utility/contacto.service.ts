import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class ContactoService {
  public contactSupport(telefono: string, texto: string) {
    const phone = telefono;
    const numeroCliente = localStorage.getItem('servicio_activo');
    const mensajeCompleto = numeroCliente ? `Soy el cliente ${numeroCliente}, ${texto} .`: texto;
    const text = encodeURIComponent(mensajeCompleto);
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
  }

  public embotSupport(){
    const numeroCliente = localStorage.getItem('servicio_activo');
    window.open(`https://emenet.mx/?cliente=${numeroCliente}`, '_blank');
  }
}

