import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { environment } from 'src/environments/environment';


@Injectable({
  providedIn: 'root',
})

export class CartService {
  private environment = environment;
  // private addToCartsUrl = 'http://localhost:5000/api/addToCart';
  // private getCartItemByCustomerUrl = 'http://localhost:5000/api/cart/';
  // private removeItemFromCartUrl = 'http://localhost:5000/api/removeItemFromCart/';
  // private savedItemForLaterUrl= 'http://localhost:5000/api/cart/saveForLater';
  // private getCustomerSavedItemsUrl='http://localhost:5000/api/saved-items/';
  // private moveItemToCartUrl='http://localhost:5000/api/cart/moveToCart';
  // private removeSavedItemFromCartUrl='http://localhost:5000/api/removeSavedItemFromCart/';
  productId = new BehaviorSubject(0);
  
   private cartCountSource = new BehaviorSubject<number>(0);
   cartCount$ = this.cartCountSource.asObservable();
   private cartItems: any[] = []; // Store cart items as objects

  constructor(private http: HttpClient) {}

  //  private getToken(): string {
  //     return localStorage.getItem('jwt') || ''; // Assuming token is stored in localStorage
  //   }
  
    // Set the HTTP headers with the token
    // private getHeaders(): HttpHeaders {
    //   const token = this.getToken();
    //   return new HttpHeaders({
    //     'Authorization': `Bearer ${token}`,
    //     // 'Content-Type': 'application/json'
    //   });
    // }

    addToCart(productId: string, guestUserId: string, quantity: number = 1, selectedSize?: string): Observable<any> {
      return this.http.post<any>(this.environment.ADDTOCART.CREATE_ADD_TO_CART, {
        productId,
        guestUserId,
        quantity,
        selectedSize: selectedSize || null
      });
    }

    updateCartQuantity(productId: number | string, quantity: number, guestUserId: string, selectedSize?: string): Observable<any> {
      return this.http.put<any>(`${this.base}cart/updateQuantity`, {
        productId,
        quantity,
        guestUserId,
        selectedSize: selectedSize || null
      });
    }

    migrateGuestCart(guestUserId: string): Observable<any> {
      return this.http.post<any>(`${this.base}cart/migrate`, { guestUserId });
    }

    getCartItemsByCustomer(guestUserId: string): Observable<any> {
      return this.http.get<any>(`${this.environment.ADDTOCART.GET_CART_ITEM_BY_CUSTOMER}${guestUserId || 'customer'}`);
    }

    getCustomerCart(customerId: number): Observable<any> {
      return this.http.get<any>(`${this.environment.CUSTOMER_DATA.GET_ALL_PRODUCT_BY_CUSTOMER_ID}${customerId}`);
    }

  updateCartCount() {
    const newCount = this.cartItems.reduce((total, item) => total + (item.quantity || 1), 0);
    this.cartCountSource.next(newCount); // Update BehaviorSubject value
  }

  removeItemFromCart(productId: string, guestUserId?: string) {
    const query = guestUserId ? `?guestUserId=${encodeURIComponent(guestUserId)}` : '';
    return this.http.delete<any>(`${this.environment.ADDTOCART.DELETE_ITEM_FROM_CART}${productId}${query}`);
  }

  saveItemForLater(productId: string, guestUserId: string) {
    return this.http.post<any>(this.environment.ADDTOCART.CREATE_SAVE_FOR_LATER, { productId, guestUserId });
  }
  
  moveItemToCart(productId: string, guestUserId: string) {
    return this.http.post<any>(this.environment.ADDTOCART.CREATE_MOVE_TO_CART, { productId, guestUserId });
  }

  getSavedItemsByCustomer(guestUserId: string): Observable<any> {
    return this.http.get<any>(`${this.environment.ADDTOCART.GET_CUSTOMER_SAVED_ITEMS}${guestUserId || 'customer'}`);
  }
  
  removeSavedItemFromCart(productId: string, guestUserId?: string) {
    const query = guestUserId ? `?guestUserId=${encodeURIComponent(guestUserId)}` : '';
    return this.http.delete<any>(`${this.environment.ADDTOCART.DELETE_CART_FROM_SAVED_ITEM}${productId}${query}`);
  }

  resetState(): void {
    this.productId.next(0);
    this.cartItems = [];
    this.cartCountSource.next(0);
  }

  updateCartCountForActiveUser(): void {
    const token = localStorage.getItem('jwt') || localStorage.getItem('authToken');
    const role = (localStorage.getItem('UserType') || '').trim().toLowerCase();
    const userId = Number(localStorage.getItem('userId')) || 0;
    const guestUserId = sessionStorage.getItem('guestUserId') || 'guest';

    if (token && role === 'customer' && userId > 0) {
      this.getCustomerCart(userId).subscribe({
        next: (response) => {
          const items = response?.getAddToCartItem || [];
          const count = items.reduce((sum: number, item: any) => sum + (Number(item.quantity) || 1), 0);
          this.cartCountSource.next(count);
        },
        error: () => {
          this.cartCountSource.next(0);
        }
      });
      return;
    }

    this.updateCartCountFromServer(guestUserId);
  }

  updateCartCountFromServer(guestUserId: string): void {
    const token = localStorage.getItem('jwt') || localStorage.getItem('authToken');
    const role = (localStorage.getItem('UserType') || '').trim().toLowerCase();
    const userId = Number(localStorage.getItem('userId')) || 0;
    if (token && role === 'customer' && userId > 0) {
      this.getCustomerCart(userId).subscribe({
        next: (response) => {
          const items = response?.getAddToCartItem || [];
          const count = items.reduce((sum: number, item: any) => sum + (Number(item.quantity) || 1), 0);
          this.cartCountSource.next(count);
        },
        error: () => this.cartCountSource.next(0)
      });
      return;
    }

    this.getCartItemsByCustomer(guestUserId).subscribe(
      (response) => {
        if (response && response.cartItems) {
          const count = response.cartItems.reduce((sum: number, item: any) => sum + (Number(item.quantity) || 1), 0);
          this.cartCountSource.next(count);
        } else {
          this.cartCountSource.next(0);
        }
      },
      () => {
        this.cartCountSource.next(0);
      }
    );
  }



  // checkout page methods
   // create order session (locks prices, create razorpay order server-side)
  createSession(payload: any): Observable<any> {
    return this.http.post(`${this.environment.CHECKOUT.CREATE_SESSION}`, payload);
  }

  // verify payment (signature) and finalize order into final order document
  verifyPayment(payload: any): Observable<any> {
    return this.http.post(`${this.environment.CHECKOUT.VERIFY_PAYMENT}`, payload);
  }

  // finalize COD order (optional dedicated endpoint)
  finalizeCOD(payload: any): Observable<any> {
    return this.http.post(`${this.environment.CHECKOUT.FINALIZE_COD}`, payload);
  }
  private base =  'http://localhost:5000/api/';



  getCustomerOrders(customerId: number, params?: { page?: number; limit?: number; status?: string; search?: string }): Observable<any> {
    const query = new URLSearchParams();
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.status) query.set('status', params.status);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return this.http.get<any>(`${this.base}customer/${customerId}${qs}`);
  }

  getOrderById(orderId: string): Observable<any> {
    return this.http.get<any>(`${this.environment.PRODUCT.GET_ORDER_BY_ID}${orderId}`);
  }

  cancelOrder(orderId: number | string): Observable<any> {
    return this.http.put<any>(`${this.base}orders/${orderId}/cancel`, {});
  }

  updateStatus(orderId: string, status: string): Observable<any> {
    return this.http.put<any>(`${this.base}orders/${orderId}/status`, { status });
  }



}

