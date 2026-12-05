import { Component, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { ProductService } from 'src/Services/product.service';

@Component({
  selector: 'app-product-grid',
  templateUrl: './product-grid.component.html',
  styleUrls: ['./product-grid.component.scss'],
})
export class ProductGridComponent implements OnInit {
  mainCategoryForm!: FormGroup;
  selectedCategory: any;
  getAllProductDetails: any[] = [];
  showConfirmDialog = false;
  noProductData = false;
  isLoading = false;
  categoryToDelete: number | null = null;

  searchTerm: string = '';
  pageSize: number = 10;
  currentPage: number = 1;
  totalPages: number = 1;
  totalRecords: number = 0;

  constructor(
    private router: Router,
    public productService: ProductService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.loadAllProductDetails();
  }

  loadAllProductDetails(): void {
    this.isLoading = true;
    this.productService.getSellerProducts({
      page: this.currentPage,
      limit: this.pageSize,
      search: this.searchTerm
    }).subscribe({
      next: (response) => {
        this.isLoading = false;
        const rows = Array.isArray(response) ? response : (response?.data || []);
        this.getAllProductDetails = rows;

        if (response?.pagination) {
          this.currentPage = response.pagination.currentPage;
          this.totalPages = response.pagination.totalPages;
          this.totalRecords = response.pagination.totalRecords;
        } else {
          this.totalRecords = rows.length;
          this.totalPages = 1;
        }

        this.noProductData = this.getAllProductDetails.length === 0;
      },
      error: (error) => {
        this.isLoading = false;
        console.error('Error fetching seller products', error);
        this.getAllProductDetails = [];
        this.noProductData = true;
      }
    });
  }

  openDeleteDialog(productId: number): void {
    this.categoryToDelete = productId;
    this.showConfirmDialog = true;
  }

  confirmDelete(): void {
    if (this.categoryToDelete !== null) {
      const idToDelete = this.categoryToDelete;
      this.productService.deleteProduct(idToDelete).subscribe({
        next: () => {
          this.toastr.success('Product deleted successfully');
          if (this.getAllProductDetails.length === 1 && this.currentPage > 1) {
            this.currentPage--;
          }
          this.loadAllProductDetails();
        },
        error: (error) => {
          console.error('Error deleting product:', error);
          this.toastr.error(error?.error?.message || 'Failed to delete product');
        }
      });
    }
    this.showConfirmDialog = false;
    this.categoryToDelete = null;
  }

  cancelDelete(): void {
    this.showConfirmDialog = false;
    this.categoryToDelete = null;
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadAllProductDetails();
  }

  get pageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.currentPage - 2);
    const end = Math.min(this.totalPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.currentPage) return;
    this.currentPage = page;
    this.loadAllProductDetails();
  }

  navigateToEditProducts(productId: any): void {
    this.productService.productId.next(productId);
    this.router.navigate(['/fashionflair/dashboard/products/edit-products', productId]);
  }

  navigateToViewProductDetails(productId: any): void {
    this.productService.productId.next(productId);
    this.router.navigate(['/fashionflair/dashboard/products/view/products-details', productId]);
  }
}
