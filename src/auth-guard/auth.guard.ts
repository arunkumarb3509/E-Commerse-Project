import { Injectable } from '@angular/core';
import {
  ActivatedRouteSnapshot,
  CanActivate,
  CanActivateChild,
  Router,
  RouterStateSnapshot
} from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { UserLoginService } from 'src/Services/user-login.service';

@Injectable({
  providedIn: 'root',
})
export class AuthGuard implements CanActivate, CanActivateChild {
  constructor(
    private router: Router,
    private userLoginService: UserLoginService,
    private toastr: ToastrService
  ) {}

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
    if (!this.userLoginService.isTokenValid()) {
      this.userLoginService.clearSessionState();
      this.router.navigate(['/customer-signIn']);
      return false;
    }

    const allowedRoles = route.data?.['roles'] as string[] | undefined;
    if (allowedRoles && allowedRoles.length > 0) {
      const currentRole = this.userLoginService.getUserType();
      if (!allowedRoles.map((r) => r.toLowerCase()).includes(currentRole)) {
        this.toastr.error('Access denied for your account role.');
        if (currentRole === 'seller') {
          this.router.navigate(['/fashionflair/dashboard/welcome']);
        } else {
          this.router.navigate(['/']);
        }
        return false;
      }
    }

    return true;
  }

  canActivateChild(childRoute: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
    return this.canActivate(childRoute, state);
  }
}
