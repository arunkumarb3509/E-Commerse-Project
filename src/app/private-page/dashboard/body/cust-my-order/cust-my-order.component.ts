import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { CartService } from 'src/Services/cart.service';

@Component({
  selector: 'app-cust-my-order',
  templateUrl: './cust-my-order.component.html',
  styleUrls: ['./cust-my-order.component.scss']
})
export class CustMyOrderComponent implements OnInit {
  orders: any[] = [];
  loading = true;
  filterStatus = '';
  searchText = '';
  currentPage = 1;
  pageSize = 6;
  totalPages = 1;
  totalRecords = 0;
  private customerId = 0;

  constructor(
    private cartService: CartService,
    private router: Router,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.customerId = Number(localStorage.getItem('userId')) || 0;
    if (!this.customerId) {
      this.orders = [];
      this.loading = false;
      return;
    }
    this.loadOrders();
  }

  loadOrders(): void {
    if (!this.customerId) return;
    this.loading = true;
    this.cartService.getCustomerOrders(this.customerId, {
      page: this.currentPage,
      limit: this.pageSize,
      status: this.filterStatus || undefined,
      search: this.searchText || undefined
    }).subscribe({
      next: (res) => {
        this.orders = res?.data || res?.orders || [];
        if (res?.pagination) {
          this.currentPage = res.pagination.currentPage;
          this.totalPages = res.pagination.totalPages;
          this.totalRecords = res.pagination.totalRecords;
        } else {
          this.totalRecords = this.orders.length;
          this.totalPages = 1;
        }
        this.loading = false;
      },
      error: () => {
        this.orders = [];
        this.loading = false;
      }
    });
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadOrders();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.currentPage) return;
    this.currentPage = page;
    this.loadOrders();
  }

  get pageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.currentPage - 2);
    const end = Math.min(this.totalPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  viewOrder(order: any): void {
    this.router.navigate(['/fashionflair/dashboard/order-success', order.orderId || order._id]);
  }

  cancelOrder(order: any, event: Event): void {
    event.stopPropagation();
    const oid = order.orderId || order._id;
    if (!oid) return;
    this.cartService.cancelOrder(oid).subscribe({
      next: (res) => {
        this.toastr.success(res?.message || 'Order cancelled and stock restored.');
        this.loadOrders();
      },
      error: (err) => {
        this.toastr.error(err?.error?.message || 'Could not cancel order.');
      }
    });
  }

  getItemThumbnail(item: any): string {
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
}
