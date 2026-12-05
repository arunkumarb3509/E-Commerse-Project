import { Component, OnInit } from '@angular/core';
import { ToastrService } from 'ngx-toastr';
import { ProductService } from 'src/Services/product.service';

@Component({
  selector: 'app-seller-orders',
  templateUrl: './seller-orders.component.html',
  styleUrls: ['./seller-orders.component.scss']
})
export class SellerOrdersComponent implements OnInit {
  orders: any[] = [];
  isLoading = true;
  searchTerm = '';
  statusFilter = '';
  currentPage = 1;
  pageSize = 8;
  totalPages = 1;
  totalRecords = 0;

  readonly allowedStatuses = ['PLACED', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED'];

  constructor(
    private productService: ProductService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.loadSellerOrders();
  }

  loadSellerOrders(): void {
    this.isLoading = true;
    this.productService.getSellerOrders({
      page: this.currentPage,
      limit: this.pageSize,
      status: this.statusFilter || undefined,
      search: this.searchTerm || undefined
    }).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.orders = res?.data || [];
        if (res?.pagination) {
          this.currentPage = res.pagination.currentPage;
          this.totalPages = res.pagination.totalPages;
          this.totalRecords = res.pagination.totalRecords;
        } else {
          this.totalRecords = this.orders.length;
          this.totalPages = 1;
        }
      },
      error: (err) => {
        this.isLoading = false;
        console.error('Failed to fetch seller orders:', err);
        this.toastr.error(err?.error?.message || 'Unable to load seller orders.');
      }
    });
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadSellerOrders();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.currentPage) return;
    this.currentPage = page;
    this.loadSellerOrders();
  }

  get pageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.currentPage - 2);
    const end = Math.min(this.totalPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  onStatusChange(order: any, nextStatus: string): void {
    if (!order?.orderId || !nextStatus) return;
    this.productService.updateSellerOrderStatus(order.orderId, nextStatus).subscribe({
      next: (res) => {
        order.orderStatus = res?.status || nextStatus;
        this.toastr.success(`Order #${order.orderId} updated to ${order.orderStatus}.`);
      },
      error: (err) => {
        this.toastr.error(err?.error?.message || 'Failed to update order status.');
        this.loadSellerOrders();
      }
    });
  }
}
