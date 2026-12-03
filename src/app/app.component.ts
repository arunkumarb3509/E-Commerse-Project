import { Component, OnDestroy, OnInit } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { UserLoginService } from 'src/Services/user-login.service';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'e-commerse';
  userLogin = false;
  userLogout = true;
  showStorefrontChrome = true;
  private routerSub?: Subscription;

  constructor(
    private router: Router,
    private userLoginService: UserLoginService
  ) {}

  ngOnInit(): void {
    this.guestUser();
    this.syncSessionState();
    this.updateLayoutChrome(this.router.url);

    this.routerSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe((event) => {
        this.syncSessionState();
        this.updateLayoutChrome(event.urlAfterRedirects || event.url);
      });

    if (this.userLoginService.isTokenValid()) {
      const role = this.userLoginService.getUserType();
      const currentPath = (this.router.url || '/').split('?')[0];
      // Redirect sellers landing on root or sign-in into their dashboard;
      // Customers remain free to browse the public storefront.
      if (role === 'seller' && (currentPath === '/' || currentPath === '/customer-signIn')) {
        this.router.navigate(['/fashionflair/dashboard/welcome']);
      }
    } else {
      this.userLoginService.clearSessionState();
    }
  }

  ngOnDestroy(): void {
    this.routerSub?.unsubscribe();
  }

  private syncSessionState(): void {
    const valid = this.userLoginService.isTokenValid();
    this.userLogin = valid;
    this.userLogout = !valid;
  }

  private updateLayoutChrome(url: string): void {
    const path = (url || '/').split('?')[0].split('#')[0];
    const isDashboardRoute = path.startsWith('/fashionflair');
    const authRoutes = [
      '/customer-signIn',
      '/sign-up',
      '/customer-signup',
      '/seller-signup',
      '/forgot-password',
      '/signUpSuccess'
    ];
    const isAuthRoute = authRoutes.some((route) => path === route || path.startsWith(route + '/'));
    this.showStorefrontChrome = !isDashboardRoute && !isAuthRoute;
  }

  guestUser(): void {
    if (sessionStorage.getItem('guestUserId')) {
      return;
    }

    const now = new Date();
    const components = [
      String(now.getDate()).padStart(2, '0'),
      String(now.getMonth() + 1).padStart(2, '0'),
      String(now.getFullYear()),
      String(now.getHours()).padStart(2, '0'),
      String(now.getMinutes()).padStart(2, '0'),
      String(now.getSeconds()).padStart(2, '0'),
      String(Math.floor(Math.random() * 1000)).padStart(3, '0')
    ];

    const rawString = components.join('');
    const encryptedString = btoa(rawString);
    sessionStorage.setItem('guestUserId', encryptedString);
  }
}
