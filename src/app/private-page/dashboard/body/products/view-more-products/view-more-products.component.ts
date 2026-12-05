import { Location } from '@angular/common';
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { CategoryService } from 'src/Services/category.service';
import { ProductService } from 'src/Services/product.service';

@Component({
  selector: 'app-view-more-products',
  templateUrl: './view-more-products.component.html',
  styleUrls: ['./view-more-products.component.scss']
})
export class ViewMoreProductsComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  @ViewChild('fileInput') fileInput!: ElementRef;
  id: number =0;
  selectedProduct: any;
  selectedProductOffer: any;
  selectedFile: File | undefined;
  formData = new FormData();
  getProductImages :any[] = [];
  errorMessage: string = '';
  uploadedImages: { name: string; url: string }[] = [];
  selectedFiles: File[] = [];
  uploadedFiles: any[] = [];
  fileObjects: File[] = []; 
  noImagesFound:boolean=false;
  isModalOpen = false;
  selectedImage: any;
  productOfferForm!: FormGroup;
  noProductOffer: boolean = false;
  mainImage: string = '../../../assets/Images/No-Image.png';
  isLoading: boolean = false;
  loadError: string = '';
  private readonly imageBaseUrl = 'http://localhost:5000';

  @ViewChild('imageModal') imageModal!: ElementRef;

  constructor(
    private fb: FormBuilder,
    private toastr: ToastrService,
    public productService: ProductService,
    public categoryService: CategoryService,
    private router: Router,
    private route: ActivatedRoute,
    private location: Location,
    private spinner: NgxSpinnerService
  ) {}

    // ngOnChanges(changes: SimpleChanges): void {
    //   if (changes['selectedProduct'] && this.selectedProduct) {
    //     this.setDiscountPrice();
    //   }
    // }


  ngOnInit(): void {
    this.productOfferForm = this.fb.group({
      offerName: ['', Validators.required],
      discountPercentage: [
        '',
        [
          Validators.required,
          Validators.min(1),
          Validators.max(100), 
          Validators.pattern('^[0-9]+$') 
        ]
      ],
      discountPrice: [
        '',
        [
          Validators.required,
          Validators.pattern('^[0-9]+$') 
        ]
      ],
      startDate: ['', Validators.required],
      endDate: ['', Validators.required],
      description: ['']
    });

     // Listen for changes in `discountPercentage` and calculate `discountPrice`
     this.productOfferForm.get('discountPercentage')?.valueChanges.subscribe((percentage) => {
      this.calculateDiscountPrice(percentage);

    });

    const routeProductId = Number(this.route.snapshot.paramMap.get('id'));
    if (routeProductId && routeProductId > 0) {
      this.productService.productId.next(routeProductId);
    }

    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const pId = Number(params.get('id'));
      if (pId > 0) {
        this.productService.productId.next(pId);
      }
    });

    this.productService.productId
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (productId) => {
          this.id = Number(productId) || 0;
          if (this.id > 0) {
            this.loadProductById();
            this.getProductImage();
            this.loadProductOfferById();
          } else {
            this.loadError = 'No product selected. Choose a product from your catalog.';
          }
        },
        error: (error) => {
          console.error('Error reading dynamic product ID:', error);
        }
      });
  }

  goBack(): void {
    if (window.history.length > 1) {
      this.location.back();
    } else {
      this.router.navigate(['/fashionflair/dashboard/products/view-products']);
    }
  }

  get shippingInfo(): any {
    const s = this.selectedProduct?.shippingInformation;
    return Array.isArray(s) ? (s[0] || null) : (s || null);
  }

  get seoInfo(): any {
    const s = this.selectedProduct?.seoInformation;
    return Array.isArray(s) ? (s[0] || null) : (s || null);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadProductDetails(id: number): void {
    if (!id || id <= 0) {
      return;
    }
    this.spinner.show();
    this.productService.getProductById(id).subscribe({
      next: (product) => {
        this.spinner.hide();
        this.selectedProduct = product.data;
        console.log('Product Details API Response:', product);
        // Check if the product has images
        if (product.productImages && product.productImages.length > 0) {
          this.mainImage = `data:image/png;base64,${product.productImages[0].images}`;
          this.selectedImage = this.mainImage;
          this.noImagesFound = false;
        } else {
          this.noImagesFound = true;
          this.mainImage = '../../../assets/Images/no-image-available.png';
        }
      },
      error: (error) => {
        this.spinner.hide();
        console.error('Error fetching product:', error);
      }
    });
  }

  changeMainImage(imagePath: string): void {
    this.mainImage = imagePath;
    this.selectedImage = imagePath;
  }

  calculateDiscountPrice(discountPercentage: number): void {
    if (this.selectedProduct && discountPercentage) {
      const originalPrice = this.selectedProduct.price;
      const discountPrice = originalPrice - (originalPrice * discountPercentage) / 100;

      // Set the calculated discount price in the form
      this.productOfferForm.patchValue({ discountPrice: discountPrice.toFixed(1) });
    
    }
  }


  getProductImage(): void {
    this.spinner.show();
    this.productService.getProductImageById(this.id).subscribe({
      next: (response) => {
        this.spinner.hide();
        console.log('Product Images API Response:', response);
        if (response.productImages && response.productImages.length > 0) {
          this.getProductImages = response.productImages;
        } else {
          this.getProductImages = [];
          this.errorMessage = 'No images found for this product.';
        }
      },
      error: (error) => {
        this.spinner.hide();
        console.error('Error fetching product images:', error);
        this.errorMessage = 'Failed to fetch product images. Please try again.';
      }
    });
  }

 
  
loadProductById(): void {
  if (!this.id) {
    this.id =
      Number(this.route.snapshot.paramMap.get('id')) ||
      Number(this.productService.productId.getValue()) ||
      0;
  }

  if (!this.id || this.id <= 0) {
    this.loadError = 'Product ID is missing.';
    return;
  }

  this.isLoading = true;
  this.loadError = '';
  this.spinner.show();

  this.productService.getProductById(this.id).subscribe({
    next: (response) => {
      this.spinner.hide();
      this.isLoading = false;

      const product = response?.data ?? response;
      if (!product || !product.productId) {
        this.loadError = 'Unable to load product details.';
        return;
      }

      this.selectedProduct = product;

      this.getProductImages = product.productImages || [];

      if (this.getProductImages.length > 0) {
        this.mainImage = this.getImageSource(this.getProductImages[0]) || '../../../assets/Images/No-Image.png';
        this.selectedImage = this.mainImage;
        this.noImagesFound = this.getProductImages.length === 0;
      } else {
        this.noImagesFound = true;
        this.mainImage = '../../../assets/Images/No-Image.png';
      }

      const offers = product.productOffers || [];
      const activeOffer = offers.find((o: any) => o.isActive !== false && (!o.endDate || new Date(o.endDate) >= new Date())) || offers[0];

      if (activeOffer) {
        this.selectedProductOffer = {
          productOffer: activeOffer,
          status: this.getOfferStatus(activeOffer.endDate)
        };
        this.noProductOffer = false;
      } else {
        this.selectedProductOffer = null;
        this.noProductOffer = true;
      }
    },

    error: (error) => {
      this.spinner.hide();
      this.isLoading = false;
      this.loadError = error?.error?.message || 'Failed to load product details.';
      console.error('Error fetching product:', error);
    }
  });
}

getImageSource(image: any): string {
  const buffer = image?.images;

  if (
    buffer?.type === 'Buffer' &&
    Array.isArray(buffer.data) &&
    buffer.data.length > 0
  ) {
    const bytes = buffer.data;
    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.slice(i, i + chunkSize));
    }
    return `data:image/jpeg;base64,${btoa(binary)}`;
  }

  if (typeof buffer === 'string' && buffer.length > 0) {
    return buffer.startsWith('data:image/') ? buffer : `data:image/jpeg;base64,${buffer}`;
  }

  if (image?.imageUrl) {
    return image.imageUrl.startsWith('http')
      ? image.imageUrl
      : `${this.imageBaseUrl}${image.imageUrl.startsWith('/') ? '' : '/'}${image.imageUrl}`;
  }

  return '';
}


// Calculate offer expiry status
getOfferStatus(endDate: string): string {
  if (!endDate) {
    return '';
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiryDate = new Date(endDate);
  expiryDate.setHours(0, 0, 0, 0);

  const diffDays = Math.ceil(
    (expiryDate.getTime() - today.getTime()) /
    (1000 * 60 * 60 * 24)
  );

  if (diffDays > 0) {
    return `Expires in ${diffDays} day(s)`;
  }

  if (diffDays === 0) {
    return 'Expires today';
  }

  return `Expired ${Math.abs(diffDays)} day(s) ago`;
}


  onFileSelected(event: Event, index: number): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) {
      this.formData.append(`Image${index + 1}`, file);
    }
  }

  openModal(image: any): void {
    this.selectedImage = image;
    this.isModalOpen = true;
  }

  closeModal(): void {
    this.isModalOpen = false;
    this.selectedImage = null;
  }

  
  loadProductOfferById(): void {
    if (!this.id || this.id <= 0) {
      return;
    }
    this.spinner.show();
    this.productService.getProductOfferById(this.id).subscribe({
      next: (response) => {
        this.spinner.hide();
        const productOffer = response?.data?.productOffer ?? response?.productOffer ?? null;
        if (productOffer) {
          const offerStatus = response?.status || this.getOfferStatus(productOffer.endDate);
          this.selectedProductOffer = {
            ...response,
            productOffer,
            status: offerStatus
          };
          this.noProductOffer = false;
        } else {
          this.selectedProductOffer = null;
          this.noProductOffer = true;
        }
      },
      error: (error) => {
        this.spinner.hide();
        // Backend returns 404 when no offer exists — treat as no offer, not a critical error
        if (error.status === 404) {
          console.log('No product offer for this product.');
          this.selectedProductOffer = null;
          this.noProductOffer = true;
        } else {
          console.error('Error fetching product offer:', error);
        }
      }
    });
  }

}
