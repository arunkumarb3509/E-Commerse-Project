import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { CategoryService } from 'src/Services/category.service';

@Component({
  selector: 'app-sub-category-grid',
  templateUrl: './sub-category-grid.component.html',
  styleUrls: ['./sub-category-grid.component.scss'],
})
export class SubCategoryGridComponent implements OnInit {
  subCategories: any[] = [];
  errorMessage: string | null = null;
  categoryTypes: any[] = [];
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
    this.categoryService.subCategoryList.subscribe({
      next: (status) => {
        if (status) {
          this.currentPage = 1;
          this.loadSubCategories();
          this.categoryService.subCategoryList.next(false);
        }
      },
    });
    this.loadSubCategories();
    this.loadCategoryTypes();
  }

  loadCategoryTypes(): void {
    this.categoryService.getCategoryType().subscribe({
      next: (categories) => {
        this.categoryTypes = Array.isArray(categories) ? categories : (categories?.data || []);
      },
      error: (error) => {
        console.error('Error fetching category types', error);
      }
    });
  }

  loadSubCategories(): void {
    this.isLoading = true;
    this.categoryService.getSubCategoriesPaginated(this.currentPage, this.pageSize, this.searchTerm).subscribe({
      next: (response) => {
        this.isLoading = false;
        const rows = Array.isArray(response) ? response : (response?.data || []);
        this.subCategories = rows;

        if (response?.pagination) {
          this.currentPage = response.pagination.currentPage;
          this.totalPages = response.pagination.totalPages;
          this.totalRecords = response.pagination.totalRecords;
        } else {
          this.totalRecords = rows.length;
          this.totalPages = 1;
        }

        if (this.subCategories.length === 0) {
          this.errorMessage = this.searchTerm.trim() ? 'No matching subcategories found' : 'No subcategories found';
        } else {
          this.errorMessage = null;
        }
      },
      error: (error) => {
        this.isLoading = false;
        console.error('Error fetching subcategories', error);
        this.errorMessage = 'No subcategories found';
        this.subCategories = [];
      }
    });
  }

  onSearch(): void {
    this.currentPage = 1;
    this.loadSubCategories();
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
    this.loadSubCategories();
  }

  getCategoryTypeName(categoryTypeId: number): string {
    const categoryType = this.categoryTypes.find((ct) => ct.categoryTypeId === categoryTypeId);
    return categoryType ? categoryType.typeName : 'Unknown';
  }

  navigateToViewCategory(categoryId: number): void {
    this.categoryService.subCategoryId.next(categoryId);
    this.router.navigate(['/fashionflair/dashboard/view-subcategory']);
  }

  deleteSubCategory(subCategoryId: number): void {
    if (!confirm('Are you sure you want to delete this subcategory?')) return;
    this.categoryService.deleteSubCategory(subCategoryId).subscribe({
      next: () => {
        this.toastr.success('Subcategory deleted successfully');
        if (this.subCategories.length === 1 && this.currentPage > 1) {
          this.currentPage--;
        }
        this.loadSubCategories();
      },
      error: (err) => {
        this.toastr.error(err?.error?.message || 'Failed to delete subcategory');
      }
    });
  }
}
