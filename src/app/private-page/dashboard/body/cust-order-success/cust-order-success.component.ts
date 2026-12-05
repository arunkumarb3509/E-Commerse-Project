import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { CartService } from 'src/Services/cart.service';

@Component({
  selector: 'app-cust-order-success',
  templateUrl: './cust-order-success.component.html',
  styleUrls: ['./cust-order-success.component.scss']
})
export class CustOrderSuccessComponent implements OnInit {
  orderId: string | null = null;
  order: any = null;
  loading = true;
  loadError = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private cartService: CartService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.orderId = this.route.snapshot.paramMap.get('orderId');
    if (!this.orderId) {
      this.loading = false;
      this.loadError = 'Order ID is missing.';
      return;
    }
    this.loadOrderDetails();
  }

  loadOrderDetails(): void {
    if (!this.orderId) return;
    this.loading = true;
    this.loadError = '';
    this.cartService.getOrderById(this.orderId).subscribe({
      next: (res) => {
        this.order = res?.data || res?.order || null;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.loadError = err?.error?.message || 'Unable to load order details.';
      }
    });
  }

  cancelOrder(): void {
    if (!this.order?.orderId) return;
    this.cartService.cancelOrder(this.order.orderId).subscribe({
      next: (res) => {
        this.toastr.success(res?.message || 'Order cancelled and stock restored.');
        this.loadOrderDetails();
      },
      error: (err) => {
        this.toastr.error(err?.error?.message || 'Unable to cancel this order.');
      }
    });
  }

  getItemImage(item: any): string {
    const first = item?.product?.productImages?.[0];
    const buf = first?.images;
    if (buf?.type === 'Buffer' && Array.isArray(buf.data) && buf.data.length > 0) {
      let binary = '';
      for (let i = 0; i < buf.data.length; i += 8192) {
        binary += String.fromCharCode(...buf.data.slice(i, i + 8192));
      }
      return `data:image/jpeg;base64,${btoa(binary)}`;
    }
    if (typeof buf === 'string' && buf.length > 0) {
      return buf.startsWith('data:image/') ? buf : `data:image/jpeg;base64,${buf}`;
    }
    if (first?.imageUrl) {
      return `http://localhost:5000${first.imageUrl.startsWith('/') ? '' : '/'}${first.imageUrl}`;
    }
    return '../../../assets/Images/No-Image.png';
  }

  goToOrders(): void {
    this.router.navigate(['/fashionflair/dashboard/my-orders']);
  }

  continueShopping(): void {
    this.router.navigate(['/']);
  }
}
