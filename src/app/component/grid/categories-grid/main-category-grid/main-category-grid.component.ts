import { Component, OnInit } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { CategoryService } from 'src/Services/category.service';

@Component({
  selector: 'app-main-category-grid',
  templateUrl: './main-category-grid.component.html',
  styleUrls: ['./main-category-grid.component.scss'],
})
export class MainCategoryGridComponent implements OnInit {
  mainCategoryForm!: FormGroup;
  selectedCategory: any;
  mainCategories: any[] = [];
  showConfirmDialog = false;
  categoryToDelete: number | null = null;
  noMainCategory: boolean = false;
  isLoading: boolean = false;

  searchTerm: string = '';
  pageSize: number = 7;
  currentPage: number = 1;
  totalPages: number = 1;
  totalRecords: number = 0;

  constructor(
    private router: Router,
    public categoryService: CategoryService,
    private toastr: ToastrService
  ) {}

  ngOnInit(): void {
    this.categoryService.mainCategoryList.subscribe({
      next: (status) => {
        if (status) {
          this.loadMainCategories();
          this.categoryService.mainCategoryList.next(false);
        }
      },
    });
    this.loadMainCategories();
  }

  loadMainCategories(): void {
    this.isLoading = true;
    this.categoryService.getMainCategoriesPaginated(this.currentPage, this.pageSize, this.searchTerm).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.mainCategories = Array.isArray(res) ? res : (res?.data || res?.categories || []);
        if (res?.pagination) {
          this.currentPage = res.pagination.currentPage;
          this.totalPages = res.pagination.totalPages;
          this.totalRecords = res.pagination.totalRecords;
        } else {
          this.totalRecords = res?.total ?? this.mainCategories.length;
          this.totalPages = Math.max(1, Math.ceil(this.totalRecords / this.pageSize));
        }
        this.noMainCategory = this.mainCategories.length === 0;
      },
      error: (error) => {
        this.isLoading = false;
        this.mainCategories = [];
        this.noMainCategory = true;
        console.error('Error fetching categories', error);
      }
    });
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadMainCategories();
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
    this.loadMainCategories();
  }

  navigateToEditCategory(categoryId: number): void {
    this.categoryService.mainCategoryId.next(categoryId);
    this.router.navigate(['/fashionflair/dashboard/view-maincategory']);
  }

  openConfirmDialog(categoryId: number): void {
    this.showConfirmDialog = true;
    this.categoryToDelete = categoryId;
  }

  confirmDelete(): void {
    if (this.categoryToDelete !== null) {
      this.deleteCategory(this.categoryToDelete);
    }
    this.closeDialog();
  }

  cancelDelete(): void {
    this.closeDialog();
  }

  closeDialog(): void {
    this.showConfirmDialog = false;
    this.categoryToDelete = null;
  }

  deleteCategory(categoryId: number): void {
    this.categoryService.deleteMainCategory(categoryId).subscribe({
      next: () => {
        this.toastr.success('Main category and its subcategories successfully deleted');
        if (this.mainCategories.length === 1 && this.currentPage > 1) {
          this.currentPage--;
        }
        this.loadMainCategories();
      },
      error: (error) => {
        console.error('Error deleting category', error);
        this.toastr.error(error?.error?.message || 'Failed to delete the category.');
      }
    });
  }
}
