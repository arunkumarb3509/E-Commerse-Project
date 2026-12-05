import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { CategoryService } from 'src/Services/category.service';
import { ProductService } from 'src/Services/product.service';

@Component({
  selector: 'app-view-products',
  templateUrl: './view-products.component.html',
  styleUrls: ['./view-products.component.scss']
})
export class ViewProductsComponent implements OnInit {
  editProductForm!: FormGroup;
  mainCategories: any[] = [];
  subCategories: any[] = [];
  categoryTypes: any[] = [];
  selectedCategory: string | null = null;
  getAllProductDetails: any[] = [];
  noProductData = false;
  id: number =0;
  selectedProduct: any;
  sizeStockMapping: { [key: string]: number } = {};
  selectedSizes: string[] = [];
  filteredSubCategories: any[] = [];
  selectedCategoryType: string = '';
  selectedCategoryTypeId:number =0;


  countries: string[] = [
    'United States',
    'Canada',
    'United Kingdom',
    'Australia',
    'Germany',
    'France',
    'Italy',
    'Spain',
    'India',
    'China',
    'Japan',
    'Brazil',
    'Mexico',
    'South Africa',
    'Russia',
    'Argentina',
    'New Zealand'
  ];

  menSizes = ['3XL', 'XXL','XL','L', 'M', 'S/M','S'];
  womenSizes = ['XXXL', 'XXL','XL','L', 'M', 'S'];
  kidsSizes = ['2T', '3T', '4T', 'SM', 'M'];
  newbornSizes=['Newborn(NB)','0-3 Month','3-6 Month','6-9 Month','9-12 Month'];
  seasonalSizes=['XXXL', 'XXL','XL','L', 'M', 'S'];
  
  constructor(
    private fb: FormBuilder, 
    private toastr: ToastrService,
    public productService:ProductService,
    public categoryService:CategoryService,
    private router: Router,
    private route: ActivatedRoute,
  private spinner: NgxSpinnerService) {}

  ngOnInit(): void {
    this.initializeForm();
    const routeId = Number(this.route.snapshot.paramMap.get('id'));
    if (routeId > 0) {
      this.productService.productId.next(routeId);
    }
    this.loadProductById();
    this.loadMainCategories();
  }


  initializeForm(): void {
    this.editProductForm = this.fb.group({
      mainCategoryName: ['', Validators.required],
      subCategoryName: ['', Validators.required],
      categoryType: [null],
      materialType: [''],
      returnPolicy: [''],
      careInstructions: [''],
      productCode: ['', Validators.required],
      productName: ['', Validators.required],
      brand: ['', Validators.required],
      price: ['', [Validators.required, Validators.pattern(/^\d+(\.\d{1,2})?$/)]], // Regex for price
      totalStock: ['', [Validators.required, Validators.min(0)]],
      reorderLevel: ['', [Validators.required, Validators.min(0)]],
      availability: ['', Validators.required],
      productDescription: [''],
      weight: ['', Validators.required],
      Dimension: ['', Validators.required],
      ShippingClass:['', Validators.required],
      metaTitle:['', Validators.required],
      metaDescription: [''],
      keywords:['', Validators.required],
    });
  }

  getTotalStock(): number {
    return Object.values(this.sizeStockMapping).reduce((acc, stock) => acc + stock, 0);
  }

  onSizeChange(event: Event): void {
    const checkbox = event.target as HTMLInputElement;
    const size = checkbox.value;
  
    if (checkbox.checked) {
      // Add the size if checked
      this.selectedSizes.push(size);
      this.sizeStockMapping[size] = 0; // Initialize stock to 0
    } else {
      // Remove the size if unchecked
      this.selectedSizes = this.selectedSizes.filter((s) => s !== size);
      delete this.sizeStockMapping[size];
    }
  
    this.updateTotalStock(); // Recalculate total stock
    
  }
  
  updateTotalStock() {
    this.editProductForm.patchValue({
      totalStock: this.getTotalStock(),
    });
  }

  onStockInputChange(size: string, event: Event): void {
    const inputElement = event.target as HTMLInputElement;
    const value = parseInt(inputElement.value, 10);

    if (!isNaN(value)) {
      this.sizeStockMapping[size] = value; // Update stock mapping with the input value
    } else {
      // If the input is invalid, reset to 0
      this.sizeStockMapping[size] = 0;
    }

    // After each input change, update the total stock
    this.updateTotalStock();
  }

  onSubCategoryChange(event: Event): void {
    const selectedSubCategoryId = (event.target as HTMLSelectElement).value;

    if (!selectedSubCategoryId) {
      this.selectedCategoryType = '';
      this.selectedCategoryTypeId = 0;
      this.editProductForm.get('categoryType')?.setValue('');
      return;
    }

    // Find the selected subcategory
    const selectedSubCategory = this.filteredSubCategories.find(
      (subcategory) => String(subcategory.subCategoryId) === String(selectedSubCategoryId)
    );

    console.log('Selected SubCategory:', selectedSubCategory);

    // Update `selectedCategoryType` and the form control
    if (selectedSubCategory && selectedSubCategory.categoryType) {
      this.selectedCategoryTypeId = selectedSubCategory.categoryType.categoryTypeId;
      this.selectedCategoryType = selectedSubCategory.categoryType.typeName;
      this.editProductForm.get('categoryType')?.setValue(this.selectedCategoryTypeId);
      console.log('Category Type ID:', this.selectedCategoryTypeId, 'Name:', this.selectedCategoryType);
    } else {
      this.selectedCategoryType = '';
      this.selectedCategoryTypeId = 0;
      this.editProductForm.get('categoryType')?.setValue(null);
    }
  }

  loadMainCategories(): void {
    this.spinner.show();
    this.categoryService.getMainCategories().subscribe({
      next: (response) => {
        this.spinner.hide();
        console.log('Main Categories API Response:', response);
        this.mainCategories = Array.isArray(response)
          ? response
          : response.data || [];
        console.log('Main Categories Array:', this.mainCategories);
      },
      error: (error) => {
        this.spinner.hide();
        console.error('Error fetching main categories:', error);
      }
    });
  }


  loadCategoryTypes(): void {
    this.spinner.show();
    this.categoryService.getCategoryType().subscribe({
      next: (response) => {
        this.spinner.hide();
        console.log('Category Types API Response:', response);
        this.categoryTypes = Array.isArray(response)
          ? response
          : response.data || [];
        console.log('Category Types Array:', this.categoryTypes);
      },
      error: (error) => {
        this.spinner.hide();
        console.error('Error fetching category types:', error);
      }
    });
  }

  loadAllProductDetails(): void {
    this.spinner.show();
    this.productService.getAllProductDetails().subscribe(
      (response) => {
        this.spinner.hide();
        if (response.noProductData) {
          this.noProductData = true;
        } else {
          this.noProductData = false;
          this.getAllProductDetails = response;
        }
      },
      (error) => {
        this.spinner.hide();
        console.error('Error fetching products', error);
      }
    );
  }


  onCategoryChange(event: Event): void {
    this.spinner.show();
    const selectedCategoryId = (event.target as HTMLSelectElement).value;

    if (!selectedCategoryId) {
      this.spinner.hide();
      this.filteredSubCategories = [];
      this.editProductForm.patchValue({ subCategoryName: '', categoryType: '' });
      return;
    }

    const selectedCategoryObj = this.mainCategories.find(
      (category) => String(category.categoryId) === String(selectedCategoryId)
    );

    this.categoryService.getMainCategoryByIdForProduct(selectedCategoryId).subscribe({
      next: (response) => {
        this.spinner.hide();
        this.filteredSubCategories = response?.data?.subCategories ?? response?.subCategories ?? [];
        this.editProductForm.patchValue({ subCategoryName: '', categoryType: '' });
        this.selectedCategoryType = '';
        this.selectedCategoryTypeId = 0;
      },
      error: (error) => {
        this.spinner.hide();
        console.error('Error fetching subcategories:', error);
      }
    });

    if (selectedCategoryObj) {
      this.resolveSizeCategory(selectedCategoryObj.categoryName);
      this.resetSizesAndStocks();
    }
  }

  private resolveSizeCategory(categoryName: string = ''): void {
    const lower = categoryName.toLowerCase();
    if (categoryName === "Men's Clothing" || categoryName === "Men's Activewear" || lower.includes("men's") || lower === 'men' || lower === 'shirt' || lower === 't-shirt') {
      this.selectedCategory = 'Men';
    } else if (categoryName === "Women's Clothing" || categoryName === "Women's Activewear" || lower.includes('women')) {
      this.selectedCategory = 'Women';
    } else if (categoryName === "Boys's Clothing" || categoryName === "Girls's Clothing" || categoryName === 'Toddler Clothing' || lower.includes('kid')) {
      this.selectedCategory = 'Kids';
    } else if (categoryName === 'Newborn Clothing' || lower.includes('newborn')) {
      this.selectedCategory = 'Newborn';
    } else {
      this.selectedCategory = 'Seasonal';
    }
  }

  resetSizesAndStocks(): void {
    this.selectedSizes = []; // Clear selected sizes
    this.sizeStockMapping = {}; // Clear stock mapping
    this.updateTotalStock(); // Recalculate total stock to reflect changes
  }

  loadProductById(): void {
    this.spinner.show();
    this.id = Number(this.route.snapshot.paramMap.get('id')) || Number(this.productService.productId.getValue()) || 0;

    if (!this.id) {
      this.spinner.hide();
      this.toastr.error('Product ID is missing.');
      return;
    }

    this.productService.getProductById(this.id).subscribe({
      next: (response) => {
        this.spinner.hide();

        const product = response?.data ?? response;
        if (!product || !product.productId) {
          this.toastr.error('Product not found.');
          return;
        }

        this.selectedProduct = product;
        this.selectedCategoryType = product.categoryType?.typeName || '';
        this.selectedCategoryTypeId = product.categoryType?.categoryTypeId || product.categoryTypeId || 0;

        if (product.mainCategory?.categoryName) {
          this.resolveSizeCategory(product.mainCategory.categoryName);
        } else {
          this.selectedCategory = 'Seasonal';
        }

        const seo = Array.isArray(product.seoInformation)
          ? (product.seoInformation[0] || {})
          : (product.seoInformation || {});
        const shipping = Array.isArray(product.shippingInformation)
          ? (product.shippingInformation[0] || {})
          : (product.shippingInformation || {});

        this.editProductForm.patchValue({
          mainCategoryName: product.categoryId ?? '',
          subCategoryName: product.subcategoryId ?? '',
          categoryType: this.selectedCategoryTypeId || null,
          materialType: product.materialType ?? '',
          returnPolicy: seo.returnPolicy ?? '',
          careInstructions: seo.careInstructions ?? '',
          productCode: product.productCode ?? '',
          productName: product.productName ?? '',
          brand: product.brand ?? '',
          price: product.price ?? 0,
          totalStock: product.stockQuantity ?? product.totalStock ?? 0,
          reorderLevel: product.reorderLevel ?? 0,
          availability: product.availability ?? '',
          productDescription: product.productDescription ?? '',
          weight: shipping.weight?.$numberDecimal ?? shipping.weight ?? '',
          Dimension: shipping.dimensions ?? '',
          ShippingClass: shipping.shippingClass ?? '',
          metaTitle: seo.metaTitle ?? '',
          metaDescription: seo.metaDescription ?? '',
          keywords: seo.keywords ?? ''
        });
        this.editProductForm.markAsPristine();

        if (product.categoryId) {
          this.categoryService
            .getMainCategoryByIdForProduct(String(product.categoryId))
            .subscribe({
              next: (subRes) => {
                this.filteredSubCategories = subRes?.data?.subCategories ?? subRes?.subCategories ?? [];
              },
              error: (err) => {
                console.error('Error pre-loading subcategories:', err);
              }
            });
        }

        this.selectedSizes = [];
        this.sizeStockMapping = {};
        if (product.productSizes?.length > 0) {
          this.selectedSizes = product.productSizes.map((s: any) => s.sizeId).filter(Boolean);
          product.productSizes.forEach((s: any) => {
            if (s.sizeId) {
              this.sizeStockMapping[s.sizeId] = s.stockQuantity ?? s.totalQuantity ?? 0;
            }
          });
        }
      },
      error: (error) => {
        this.spinner.hide();
        console.error('Error fetching product:', error);
        this.toastr.error(error?.error?.message || 'Error loading product details.');
      }
    });
  }

  onSubmit(): void {
    if (this.editProductForm.invalid) {
      this.editProductForm.markAllAsTouched();
      this.toastr.warning('Please fill out the required fields correctly.');
      return;
    }

    if (!this.id) {
      this.toastr.error('Product ID is missing');
      return;
    }

    const patchPayload: any = {};
    const fieldMap: { [controlName: string]: (val: any) => void } = {
      mainCategoryName: (v) => { if (v) patchPayload.categoryId = v; },
      subCategoryName: (v) => { if (v) patchPayload.subCategoryId = v; },
      categoryType: (v) => { if (v !== null && v !== '') patchPayload.categoryTypeId = v; },
      materialType: (v) => { patchPayload.materialType = v; },
      returnPolicy: (v) => { patchPayload.returnPolicy = v; },
      careInstructions: (v) => { patchPayload.careInstructions = v; },
      productCode: (v) => { patchPayload.productCode = v; },
      productName: (v) => { patchPayload.productName = v; },
      brand: (v) => { patchPayload.brand = v; },
      price: (v) => { patchPayload.price = parseFloat(v); },
      totalStock: (v) => {
        const parsed = parseInt(v, 10);
        if (Number.isInteger(parsed) && parsed >= 0) {
          patchPayload.totalStock = parsed;
          patchPayload.stockQuantity = parsed;
        }
      },
      reorderLevel: (v) => { patchPayload.reorderLevel = parseInt(v, 10); },
      availability: (v) => { patchPayload.availability = v; },
      productDescription: (v) => { patchPayload.productDescription = v; },
      weight: (v) => { patchPayload.weight = parseFloat(v); },
      Dimension: (v) => { patchPayload.dimension = v; },
      ShippingClass: (v) => { patchPayload.shippingClass = v; },
      metaTitle: (v) => { patchPayload.metaTitle = v; },
      metaDescription: (v) => { patchPayload.metaDescription = v; },
      keywords: (v) => { patchPayload.keywords = v; },
    };

    Object.keys(fieldMap).forEach((ctrlName) => {
      const ctrl = this.editProductForm.get(ctrlName);
      if (ctrl && ctrl.dirty) {
        fieldMap[ctrlName](ctrl.value);
      }
    });

    if (this.selectedSizes.length > 0) {
      patchPayload.selectedSizes = this.selectedSizes;
      patchPayload.sizeStockMapping = this.selectedSizes.reduce((mapping, size) => {
        mapping[size] = this.sizeStockMapping[size] || 0;
        return mapping;
      }, {} as { [key: string]: number });
      patchPayload.totalStock = this.getTotalStock();
      patchPayload.stockQuantity = this.getTotalStock();
    }

    if (Object.keys(patchPayload).length === 0) {
      this.toastr.info('No changes detected to update.');
      return;
    }

    this.spinner.show();

    this.productService.updateProduct(this.id, patchPayload).subscribe({
      next: (response) => {
        this.spinner.hide();
        if (response?.updatedProduct || response?.message === 'Product updated successfully') {
          this.toastr.success('Product updated successfully');
          this.router.navigate(['/fashionflair/dashboard/products/view-products']);
        } else {
          this.toastr.error(response?.message || 'Error updating the product');
        }
      },
      error: (error) => {
        this.spinner.hide();
        console.error('Error updating the product:', error);
        this.toastr.error(error?.error?.message || 'Server error. Please try again later.');
      }
    });
  }
  
}
