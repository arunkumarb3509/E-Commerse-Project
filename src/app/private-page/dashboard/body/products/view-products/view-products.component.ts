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

    const selectedCategory = this.mainCategories.find(category => String(category.categoryId) === String(selectedCategoryId));

    // Call API to fetch subcategories for the selected main category
    this.categoryService.getMainCategoryByIdForProduct(selectedCategoryId).subscribe({
      next: (response) => {
        this.spinner.hide();
        console.log('Subcategories for category:', response);
        this.filteredSubCategories = response.subCategories || [];
        this.editProductForm.patchValue({ subCategoryName: '', categoryType: '' });
        this.selectedCategoryType = '';
        this.selectedCategoryTypeId = 0;
      },
      error: (error) => {
        this.spinner.hide();
        console.error('Error fetching subcategories:', error);
      }
    });

    if (selectedCategory) {
      const categoryName = selectedCategory.categoryName;
  
      if (categoryName === "Men's Clothing" || categoryName === "Men's Activewear") {
        this.selectedCategory = 'Men';
      } else if (categoryName === "Women's Clothing" || categoryName === "Women's Activewear" ) {
        this.selectedCategory = 'Women';
      } else if (categoryName === "Boys's Clothing" || categoryName === "Girls's Clothing" ) {
        this.selectedCategory = 'Kids';
      } else if (categoryName === "Newborn Clothing") {
        this.selectedCategory = 'Newborn';
      }else if (categoryName === "Toddler Clothing") {
        this.selectedCategory = 'Kids';
      }else if (categoryName === "Seasonal Clothing" || categoryName === "Specialty Clothing") {
        this.selectedCategory = 'Seasonal';
      }else {
        this.selectedCategory = 'Seasonal';
      }

       // Reset sizes and stocks when category changes
     this.resetSizesAndStocks();
    }
  }

  resetSizesAndStocks(): void {
    this.selectedSizes = []; // Clear selected sizes
    this.sizeStockMapping = {}; // Clear stock mapping
    this.updateTotalStock(); // Recalculate total stock to reflect changes
  }

  loadProductById(): void {
    this.spinner.show();
    // Retrieve the product ID from the BehaviorSubject
    this.productService.productId.subscribe({
      next: (product) => {
        this.id = product;
      }
    });

    if (!this.id) {
      this.spinner.hide();
      return;
    }

    // Fetch product details by ID
   
this.productService.getProductById(this.id).subscribe({
  next: (response) => {
    this.spinner.hide();

    const product = response.data;

    this.selectedProduct = product;

    console.log('Fetched Product:', product);
    console.log('SEO Information:', product.seoInformation);
    console.log('Shipping Information:', product.shippingInformation);

    // Get first records from array relations
    const seo = product.seoInformation?.[0] || {};
    const shipping = product.shippingInformation?.[0] || {};

    // Populate edit form
    this.editProductForm.patchValue({
      mainCategoryName: product.categoryId ?? null,
      subCategoryName: product.subcategoryId ?? null,
      categoryType: product.categoryType?.categoryTypeId ?? null,

      materialType: product.materialType ?? '',
      returnPolicy: seo.returnPolicy ?? '',
      careInstructions: seo.careInstructions ?? '',

      productCode: product.productCode ?? '',
      productName: product.productName ?? '',
      brand: product.brand ?? '',
      price: product.price ?? 0,

      totalStock: product.totalStock ?? 0,
      reorderLevel: product.reorderLevel ?? 0,
      availability: product.availability ?? '',
      productDescription: product.productDescription ?? '',

      weight: shipping.weight ?? '',
      Dimension: shipping.dimensions ?? '',
      ShippingClass: shipping.shippingClass ?? '',

      metaTitle: seo.metaTitle ?? '',
      metaDescription: seo.metaDescription ?? '',
      keywords: seo.keywords ?? ''
    });

    // Load subcategories using the correct category ID
    if (product.categoryId) {
      this.categoryService
        .getMainCategoryByIdForProduct(String(product.categoryId))
        .subscribe({
          next: (response) => {
            console.log('Pre-loaded subcategories:', response);

            this.filteredSubCategories =
              response.data?.subCategories || [];

            console.log(
              'Filtered Subcategories:',
              this.filteredSubCategories
            );
          },
          error: (err) => {
            console.error('Error pre-loading subcategories:', err);
          }
        });
    }

    // Populate product sizes
    if (product.productSizes?.length > 0) {
      this.selectedSizes = product.productSizes.map(
        (s: any) => s.sizeId
      );

      product.productSizes.forEach((s: any) => {
        this.sizeStockMapping[s.sizeId] = s.stockQuantity ?? 0;
      });
    }
  },

  error: (error) => {
    this.spinner.hide();
    console.error('Error fetching product:', error);
  }
});

  }

  onSubmit(): void {
    this.spinner.show();
    if (this.editProductForm.valid) {
      const userId = localStorage.getItem('userId');

      if (this.id) {
        // Prepare the updated data from the form
        // Note: form controls are mainCategoryName, subCategoryName, categoryType, weight, Dimension, ShippingClass
        const updatedData = {
          categoryId: this.editProductForm.value.mainCategoryName,
          subCategoryId: this.editProductForm.value.subCategoryName,
          categoryTypeId: this.editProductForm.value.categoryType,
          materialType: this.editProductForm.value.materialType,
          returnPolicy: this.editProductForm.value.returnPolicy,
          careInstructions: this.editProductForm.value.careInstructions,
          productCode: this.editProductForm.value.productCode,
          productName: this.editProductForm.value.productName,
          brand: this.editProductForm.value.brand,
          price: parseFloat(this.editProductForm.value.price),
          totalStock: parseInt(this.editProductForm.value.totalStock, 10),
          reorderLevel: parseInt(this.editProductForm.value.reorderLevel, 10),
          availability: this.editProductForm.value.availability,
          productDescription: this.editProductForm.value.productDescription,
          weight: parseFloat(this.editProductForm.value.weight),
          dimension: this.editProductForm.value.Dimension,
          shippingClass: this.editProductForm.value.ShippingClass,
          metaTitle: this.editProductForm.value.metaTitle,
          metaDescription: this.editProductForm.value.metaDescription,
          keywords: this.editProductForm.value.keywords,
          selectedSizes: this.selectedSizes,
          sizeStockMapping: this.selectedSizes.reduce((mapping, size) => {
            mapping[size] = this.sizeStockMapping[size] || 0;
            return mapping;
          }, {} as { [key: string]: number }),
          userId
        };

        console.log('Update Product Payload:', updatedData);

        // Call the service to update the product
        this.productService.updateProduct(this.id, updatedData).subscribe({
          next: (response) => {
            this.spinner.hide();
            console.log('Update Product Response:', response);
            if (response && response.message === 'Product updated successfully') {
              this.editProductForm.reset();
              this.router.navigate(['/fashionflair/dashboard/products/view-products']);
              this.toastr.success('Product updated successfully');
            } else {
              this.toastr.error('Error updating the product');
            }
          },
          error: (error) => {
            this.spinner.hide();
            console.error('Error updating the product:', error);
            this.toastr.error('Server error. Please try again later.');
          }
        });
      } else {
        this.spinner.hide();
        this.toastr.error('Product ID is missing');
      }
    } else {
      this.spinner.hide();
      this.editProductForm.markAllAsTouched();
      this.toastr.warning('Please fill out the form correctly');
    }
  }
  
}
