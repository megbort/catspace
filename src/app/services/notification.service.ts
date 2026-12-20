import { inject, Service } from '@angular/core';
import { MatSnackBar, MatSnackBarConfig } from '@angular/material/snack-bar';
import {
  NotificationComponent,
  NotificationData,
} from '../components/ui/notification.component';

@Service()
export class NotificationService {
  snackBar = inject(MatSnackBar);

  private show(data: NotificationData, config?: MatSnackBarConfig) {
    const defaultConfig: MatSnackBarConfig = {
      duration: 3000,
      verticalPosition: 'top',
      horizontalPosition: 'center',
      ...config,
    };

    return this.snackBar.openFromComponent(NotificationComponent, {
      data,
      ...defaultConfig,
    });
  }

  success(message: string, config?: MatSnackBarConfig) {
    return this.show({ message, type: 'success' }, config);
  }

  error(message: string, config?: MatSnackBarConfig) {
    return this.show({ message, type: 'error' }, config);
  }

  warning(message: string, config?: MatSnackBarConfig) {
    return this.show({ message, type: 'warning' }, config);
  }
}
