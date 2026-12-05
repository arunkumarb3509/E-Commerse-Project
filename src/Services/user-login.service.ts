import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { CategoryService } from './category.service';
import { ProductService } from './product.service';
import { CartService } from './cart.service';

@Injectable({
  providedIn: 'root'
})
export class UserLoginService {
  private environment = environment;
  sidebar = false;
  authState$ = new BehaviorSubject<boolean>(this.isTokenValid());

  constructor(
    private http: HttpClient,
    private router: Router,
    private categoryService: CategoryService,
    private productService: ProductService,
    private cartService: CartService
  ) {}

  setSideBarStatus(status: boolean) {
    this.sidebar = status;
  }

  getSideBarStatus() {
    return this.sidebar;
  }

  getToken(): string | null {
    return localStorage.getItem('jwt') || localStorage.getItem('authToken');
  }

  getUserType(): string {
    return (localStorage.getItem('UserType') || '').trim().toLowerCase();
  }

  getUserId(): number {
    return Number(localStorage.getItem('userId')) || 0;
  }

  isTokenValid(): boolean {
    const token = this.getToken();
    if (!token) return false;
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return false;
      const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (payload.exp && payload.exp * 1000 <= Date.now()) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  isLoggedInCustomer(): boolean {
    if (!this.isTokenValid()) {
      return false;
    }
    return this.getUserType() === 'customer';
  }

  isLoggedInSeller(): boolean {
    if (!this.isTokenValid()) {
      return false;
    }
    return this.getUserType() === 'seller';
  }

  setSession(token: string, user: any): void {
    localStorage.setItem('jwt', token);
    localStorage.setItem('authToken', token);
    if (user?.customerType) {
      localStorage.setItem('UserType', user.customerType);
    }
    const uid = user?.id ?? user?.userId;
    if (uid) {
      localStorage.setItem('userId', String(uid));
    }
    if (user?.email) {
      localStorage.setItem('userEmail', user.email);
    }
    this.authState$.next(this.isTokenValid());
  }

  clearSessionState(): void {
    const authKeys = [
      'jwt',
      'authToken',
      'userId',
      'UserType',
      'userEmail',
      'selectedProductId',
      'selectedCategoryId',
      'selectedSubCategoryId',
    ];
    authKeys.forEach((k) => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });

    this.categoryService.resetState();
    this.productService.resetState();
    this.cartService.resetState();
    this.authState$.next(false);
  }

  logout(redirectTo: string = '/customer-signIn'): void {
    this.clearSessionState();
    this.router.navigate([redirectTo]);
  }

  updateSellerDetails(userId: number, payload: any): Observable<any> {
    return this.http.put<any>(`${this.environment.SELLER_DATA.UPDATE_PROFILE}${userId}`, payload);
  }
}
