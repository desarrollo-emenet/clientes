import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';

import {
    AppUpdate,
    AppUpdateAvailability
} from '@capawesome/capacitor-app-update';

@Injectable({
    providedIn: 'root'
})
export class AppUpdateService {
    private verificando = false;
    async verificarActualizacion(): Promise<void> {
        // Solo Android
        if (Capacitor.getPlatform() !== 'android') { return; }
        // Evitar verificaciones simultáneas
        if (this.verificando) { return; }
        this.verificando = true;
        try {
            const info = await AppUpdate.getAppUpdateInfo();
            //console.log('Información de actualización:', info);
            if (
                info.updateAvailability ===
                AppUpdateAvailability.UPDATE_AVAILABLE
            ) {
                if (info.immediateUpdateAllowed) {
                    //console.log('Actualización disponible. Iniciando...');
                    await AppUpdate.performImmediateUpdate();
                } else {
                    //console.log('La actualización inmediata no está permitida.');
                    // Alternativa: abrir directamente Google Play
                    await AppUpdate.openAppStore();
                }
            }
        } catch (error) {
            console.error('Error al verificar actualización:', error);
        } finally {
            this.verificando = false;
        }
    }
}