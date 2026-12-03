import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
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
  constructor(private cartService: CartService, private router: Router) { }

  ngOnInit(): void {
     const customerId = Number(localStorage.getItem('userId'));
    if (!customerId) {
      this.orders = [];
      this.loading = false;
      return;
    }
    this.cartService.getCustomerOrders(customerId).subscribe({
      next: (res) => {
        this.orders = res?.data || res?.orders || [];
        this.loading = false;
      },
      error: () => {
        this.orders = [];
        this.loading = false;
      }
    });
  }

  viewOrder(order: any) {
    this.router.navigate(['/fashionflair/dashboard/order-success', order.orderId || order._id]);
  }

  filteredOrders() {
    const q = (this.searchText || '').toLowerCase().trim();
    return this.orders.filter(o => {
      if (this.filterStatus && o.status !== this.filterStatus) return false;
      if (!q) return true;
      const oid = String(o.orderId || o._id || '').toLowerCase();
      return oid.includes(q) ||
             (o.customerName && o.customerName.toLowerCase().includes(q));
    });
  }

}
