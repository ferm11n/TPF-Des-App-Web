import { Injectable, inject } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';

type NotifyType = 'success' | 'error' | 'warning' | 'info';

const DEFAULT_DURATION: Record<NotifyType, number> = {
  success: 3500,
  info: 3500,
  warning: 5000,
  error: 6000,
};

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly snackBar = inject(MatSnackBar);

  success(message: string, action: string = 'OK'): void {
    this.show('success', message, action);
  }

  error(message: string, action: string = 'Cerrar'): void {
    this.show('error', message, action);
  }

  warning(message: string, action: string = 'Cerrar'): void {
    this.show('warning', message, action);
  }

  info(message: string, action: string = 'OK'): void {
    this.show('info', message, action);
  }

  private show(type: NotifyType, message: string, action: string): void {
    const config: MatSnackBarConfig = {
      duration: DEFAULT_DURATION[type],
      panelClass: [`notify`, `notify--${type}`],
      horizontalPosition: 'right',
      verticalPosition: 'top',
    };
    this.snackBar.open(message, action, config);
  }
}
