import { Injectable } from '@angular/core';
import {
  CanActivate,
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  Router,
  CanActivateChild,
  CanLoad,
  Route
} from '@angular/router';
import { Observable } from 'rxjs';
import { SecurityService } from './security.service';
import { TranslationService } from '@core/services/translation.service';
import { ToastrService } from '@core/services/toastr.service';

@Injectable({ providedIn: 'root' })
export class AuthGuard implements CanActivate, CanActivateChild, CanLoad {
  constructor(
    private securityService: SecurityService,
    private router: Router,
    private toastr: ToastrService,
    private translationService: TranslationService
  ) { }

  canActivate(
    next: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean> | Promise<boolean> | boolean {
    if (!this.securityService.isLogin()) {
      this.router.navigate(['login']);
      return false;
    }

    if (this.blockPosOnlyUser(state.url)) {
      return false;
    }

    const claimType = next.data['claimType'];
    if (claimType && !this.securityService.hasClaim(claimType)) {
      if (this.securityService.isPOSPermissionOnly) {
        this.router.navigate(['/pos']);
        return false;
      }
      this.toastr.error(this.translationService.getValue(`UI_PERMISSION_ERROR`));
      if (this.router.url == '/login') {
        this.router.navigate(['/my-profile']);
      }
      return false;
    }

    return true;
  }

  canActivateChild(
    next: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ): Observable<boolean> | Promise<boolean> | boolean {
    if (!this.securityService.isLogin()) {
      this.router.navigate(['login']);
      return false;
    }

    if (this.blockPosOnlyUser(state.url)) {
      return false;
    }

    const claimType = next.data['claimType'];
    if (claimType && !this.securityService.hasClaim(claimType)) {
      if (this.securityService.isPOSPermissionOnly) {
        this.router.navigate(['/pos']);
        return false;
      }
      this.toastr.error(this.translationService.getValue(`UI_PERMISSION_ERROR`));
      return false;
    }

    return true;
  }

  canLoad(route: Route): boolean {
    if (!this.securityService.isLogin()) {
      this.router.navigate(['login']);
      return false;
    }

    if (this.securityService.isPOSPermissionOnly) {
      this.router.navigate(['/pos']);
      return false;
    }

    return true;
  }

  private blockPosOnlyUser(url: string): boolean {
    if (!this.securityService.isPOSPermissionOnly) {
      return false;
    }

    const path = (url || '').split('?')[0];
    const allowed =
      path === '/pos' ||
      path.startsWith('/pos/') ||
      path === '/my-profile';

    if (allowed) {
      return false;
    }

    this.router.navigate(['/pos']);
    return true;
  }
}
