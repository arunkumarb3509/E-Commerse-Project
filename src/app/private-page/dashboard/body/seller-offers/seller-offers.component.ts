import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ProductService } from 'src/Services/product.service';

@Component({
  selector: 'app-seller-offers',
  templateUrl: './seller-offers.component.html',
  styleUrls: ['./seller-offers.component.scss']
})
export class SellerOffersComponent implements OnInit {
  offers: any[] = [];
  isLoading = true;
  searchTerm = '';
  currentPage = 1;
  pageSize = 8;
  totalPages = 1;
  totalRecords = 0;

  constructor(private productService: ProductService, private router: Router) {}

  ngOnInit(): void {
    this.loadOffers();
  }

  loadOffers(): void {
    this.isLoading = true;
    this.productService.getSellerOffers({
      page: this.currentPage,
      limit: this.pageSize,
      search: this.searchTerm
    }).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.offers = res?.data || [];
        if (res?.pagination) {
          this.currentPage = res.pagination.currentPage;
          this.totalPages = res.pagination.totalPages;
          this.totalRecords = res.pagination.totalRecords;
        }
      },
      error: (err) => {
        this.isLoading = false;
        console.error('Error loading offers:', err);
        this.offers = [];
      }
    });
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadOffers();
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.currentPage) return;
    this.currentPage = page;
    this.loadOffers();
  }

  get pageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.currentPage - 2);
    const end = Math.min(this.totalPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  openProduct(productId: number): void {
    this.productService.productId.next(productId);
    this.router.navigate(['/fashionflair/dashboard/products/view/products-details', productId]);
  }
}
