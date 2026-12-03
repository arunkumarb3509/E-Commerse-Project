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
  allProductDetails: any[] = [];
  getAllProductDetails: any[] = [];
  showConfirmDialog = false;
  noProductData = false;
  categoryToDelete: number | null = null;

  searchTerm: string = '';
  pageSize: number = 20;
  currentPage: number = 1;
  totalPages: number = 1;

  constructor(
    private router: Router,
    public productService: ProductService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.loadAllProductDetails();
  }

  loadAllProductDetails(): void {
    this.productService.getSellerProducts().subscribe({
      next: (response) => {
        if (response?.noProductData) {
          this.noProductData = true;
          this.allProductDetails = [];
        } else {
          this.noProductData = false;
          this.allProductDetails = Array.isArray(response) ? response : (response?.data || []);
        }
        this.currentPage = 1;
        this.applyFilter();
      },
      error: (error) => {
        console.error('Error fetching seller products', error);
        this.allProductDetails = [];
        this.applyFilter();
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
          this.allProductDetails = this.allProductDetails.filter((p) => p.productId !== idToDelete);
          this.applyFilter();
          this.toastr.success('Product deleted successfully');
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

  applyFilter(): void {
    const term = this.searchTerm.trim().toLowerCase();
    const filtered = term
      ? this.allProductDetails.filter(
          (p) =>
            p.productCode?.toLowerCase().includes(term) ||
            p.productName?.toLowerCase().includes(term) ||
            p.brand?.toLowerCase().includes(term)
        )
      : this.allProductDetails;
    this.totalPages = Math.max(1, Math.ceil(filtered.length / this.pageSize));
    if (this.currentPage > this.totalPages) this.currentPage = this.totalPages;
    const start = (this.currentPage - 1) * this.pageSize;
    this.getAllProductDetails = filtered.slice(start, start + this.pageSize);
    this.noProductData = filtered.length === 0;
  }

  onSearch(): void {
    this.currentPage = 1;
    this.applyFilter();
  }

  get pageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.currentPage - 2);
    const end = Math.min(this.totalPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.applyFilter();
  }

  navigateToEditProducts(productId: any) {
    this.productService.productId.next(productId);
    this.router.navigate(['/fashionflair/dashboard/products/edit-products']);
  }

  navigateToViewProductDetails(productId: any) {
    this.productService.productId.next(productId);
    this.router.navigate(['/fashionflair/dashboard/products/view/products-details']);
  }
}
