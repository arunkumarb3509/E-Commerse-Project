import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { CartService } from 'src/Services/cart.service';
import { UserLoginService } from 'src/Services/user-login.service';

@Component({
  selector: 'app-top-header',
  templateUrl: './top-header.component.html',
  styleUrls: ['./top-header.component.scss']
})
export class TopHeaderComponent implements OnInit, OnDestroy {
  socialMediaLinks = [
    { name: 'Instagram', icon: 'bi bi-instagram', url: '#' },
    { name: 'Twitter', icon: 'bi bi-twitter-x', url: '#' },
    { name: 'Facebook', icon: 'bi bi-facebook', url: '#' }
  ];
  cartCount: number = 0;
  isAuthenticated = false;
  userEmail: string = '';
  private subs = new Subscription();

  constructor(
    private cartService: CartService,
    private router: Router,
    public userLoginService: UserLoginService
  ) {}

  ngOnInit(): void {
    this.subs.add(
      this.cartService.cartCount$.subscribe((count) => {
        this.cartCount = count;
      })
    );

    this.subs.add(
      this.userLoginService.authState$.subscribe((valid) => {
        this.isAuthenticated = valid;
        this.userEmail = localStorage.getItem('userEmail') || '';
        this.cartService.updateCartCountForActiveUser();
      })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get isLoggedIn(): boolean {
    return this.isAuthenticated || this.userLoginService.isTokenValid();
  }

  get userRole(): string {
    return this.userLoginService.getUserType();
  }

  viewToCart() {
    this.router.navigate(['/viewCart']);
  }

  signOut(): void {
    this.userLoginService.logout('/customer-signIn');
  }
}
