import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CartService } from 'src/Services/cart.service';
import { UserLoginService } from 'src/Services/user-login.service';

@Component({
  selector: 'app-top-header',
  templateUrl: './top-header.component.html',
  styleUrls: ['./top-header.component.scss']
})
export class TopHeaderComponent implements OnInit {
  socialMediaLinks = [
    { name: 'Instagram', icon: 'bi bi-instagram', url: '#' },
    { name: 'Twitter', icon: 'bi bi-twitter-x', url: '#' },
    { name: 'Facebook', icon: 'bi bi-facebook', url: '#' }
  ];
  cartCount: number = 0;

  constructor(
    private cartService: CartService,
    private router: Router,
    public userLoginService: UserLoginService
  ) {}

  ngOnInit(): void {
    const guestUserId = sessionStorage.getItem('guestUserId');

    this.cartService.cartCount$.subscribe(count => {
      this.cartCount = count;
    });

    if (guestUserId) {
      this.cartService.updateCartCountFromServer(guestUserId);
    }
  }

  get isLoggedIn(): boolean {
    return this.userLoginService.isTokenValid();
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
