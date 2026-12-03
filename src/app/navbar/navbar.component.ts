import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CategoryService } from 'src/Services/category.service';
import { ProductService } from 'src/Services/product.service';

@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.scss']
})
export class NavbarComponent implements OnInit {
  main_category: any[] = [];
  menCategories: any[] = [];
  womenCategories: any[] = [];
  kidsCategories: any[] = [];

  selectedCategoryName: string = '';
  showDropdown: boolean = false;
  searchTerm: string = '';

  menOpen: boolean = false;
  womenOpen: boolean = false;
  kidsOpen: boolean = false;

  constructor(
    public categoryService: CategoryService,
    private productService: ProductService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.categoryService.getMainCategoryBySubCategory().subscribe({
      next: (categories) => {
        const list = Array.isArray(categories) ? categories : (categories?.data || []);
        this.main_category = this.formatCategories(list);
        this.splitCategories();
      },
      error: (error) => {
        console.error('Error fetching main categories', error);
      }
    });
  }

  formatCategories(data: any[]): any[] {
    const grouped: any = {};

    data.forEach(item => {
      if (!item.mainCategoryName) return;

      if (!grouped[item.mainCategoryName]) {
        grouped[item.mainCategoryName] = {
          categoryName: item.mainCategoryName,
          mainCategoryId: item.mainCategoryId,
          subCategories: []
        };
      }

      grouped[item.mainCategoryName].subCategories.push({
        subCategoryId: item.subCategoryId,
        subCategoryName: item.subCategoryName
      });
    });

    return Object.values(grouped);
  }

  splitCategories(): void {
    const men = ["Men's Clothing", "Men's Footwear", "Men's Activewear","Specialty Clothing","Seasonal Clothing"];
    const women = ["Women's Clothing", "Women's Footwear", "Women's Activewear","Sustainable & Ethical Fashion","Luxury & Designer Clothing"];
    const kids = [
      "Boys' Footwear",
      "Girls' Footwear",
      "Newborn Clothing",
      "Infant Clothing",
      "Toddler Clothing",
      "Children's Footwear"
    ];

    this.menCategories = this.main_category.filter(cat => men.includes(cat.categoryName) || cat.categoryName.toLowerCase().includes('men'));
    this.womenCategories = this.main_category.filter(cat => women.includes(cat.categoryName) || cat.categoryName.toLowerCase().includes('women'));
    this.kidsCategories = this.main_category.filter(cat => kids.includes(cat.categoryName) || cat.categoryName.toLowerCase().includes('kid'));
  }

  showCategory(type: 'men' | 'women' | 'kids'): void {
    if (type === 'men') this.selectedCategoryName = 'MEN';
    if (type === 'women') this.selectedCategoryName = 'WOMEN';
    if (type === 'kids') this.selectedCategoryName = 'KIDS';
  }

  onSearchInput(): void {
    this.productService.searchQuery.next(this.searchTerm);
  }

  onSearchSubmit(): void {
    this.productService.searchQuery.next(this.searchTerm);
    if (this.router.url !== '/') {
      this.router.navigate(['/']);
    }
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.productService.searchQuery.next('');
  }

  selectSubCategoryFilter(subCategoryName: string): void {
    this.searchTerm = subCategoryName;
    this.productService.searchQuery.next(subCategoryName);
    if (this.router.url !== '/') {
      this.router.navigate(['/']);
    }
  }

  toggleDropdown(event: Event): void {
    event.preventDefault();
    this.showDropdown = !this.showDropdown;
  }
}
