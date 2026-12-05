import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { ProductOffers } from 'src/Model/product_offers';
import { CategoryService } from 'src/Services/category.service';
import { ProductService } from 'src/Services/product.service';

@Component({
  selector: 'app-product-offers',
  templateUrl: './product-offers.component.html',
  styleUrls: ['./product-offers.component.scss']
})
export class ProductOffersComponent implements OnInit {
  productOfferForm!: FormGroup;
  selectedProduct: any;
  noImagesFound: boolean = false;
  id: number = 0;
  productOffers: ProductOffers = new ProductOffers();
  minEndDate: Date | undefined;
  maxStartDate: Date | undefined;
  today: Date = new Date();
  calculatedDiscountAmount: number = 0;
  isSubmitting: boolean = false;

  constructor(
    private fb: FormBuilder,
    private toastr: ToastrService,
    public productService: ProductService,
    public categoryService: CategoryService,
    private router: Router,
    private route: ActivatedRoute,
    private spinner: NgxSpinnerService
  ) {}

  ngOnInit(): void {
    this.today = new Date();
    this.today.setHours(0, 0, 0, 0);

    const routeId = Number(this.route.snapshot.paramMap.get('id'));
    if (routeId > 0) {
      this.productService.productId.next(routeId);
    }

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
      discountPrice: [''],
      startDate: [null, Validators.required],
      endDate: [null, Validators.required],
      description: ['', Validators.required]
    });

    this.loadProductById();

    this.productOfferForm.get('discountPercentage')?.valueChanges.subscribe((percentage) => {
      this.calculateDiscountPrice(percentage);
    });
  }

  onStartDateChange(selectedDate: Date): void {
    this.minEndDate = selectedDate;
    const currentEnd = this.productOfferForm.get('endDate')?.value;
    if (currentEnd && selectedDate && new Date(currentEnd) < new Date(selectedDate)) {
      this.productOfferForm.get('endDate')?.setValue(null);
    }
  }

  onEndDateChange(selectedDate: Date): void {
    this.maxStartDate = selectedDate;
  }

  loadProductById(): void {
    this.id = Number(this.route.snapshot.paramMap.get('id')) || Number(this.productService.productId.getValue()) || 0;

    if (!this.id || this.id <= 0) {
      return;
    }

    this.spinner.show();
    this.productService.getProductById(this.id).subscribe({
      next: (res) => {
        this.spinner.hide();
        const product = res?.data ?? res;
        this.selectedProduct = product;
        this.noImagesFound = !(product?.productImages && product.productImages.length > 0);
        const pct = this.productOfferForm.get('discountPercentage')?.value;
        if (pct) {
          this.calculateDiscountPrice(pct);
        }
      },
      error: (error) => {
        this.spinner.hide();
        console.error('Error fetching product:', error);
        this.toastr.error(error?.error?.message || 'Unable to load product details.');
      }
    });
  }

  calculateDiscountPrice(percentage: number): void {
    const pct = Number(percentage);
    const price = Number(this.selectedProduct?.price);
    if (Number.isFinite(price) && price > 0 && Number.isFinite(pct) && pct >= 1 && pct <= 100) {
      const discount = Math.round(((price * pct) / 100) * 100) / 100;
      const discountedPrice = Math.max(0, Math.round((price - discount) * 100) / 100);
      this.calculatedDiscountAmount = discount;
      this.productOfferForm.get('discountPrice')?.setValue(discountedPrice, { emitEvent: false });
    } else {
      this.calculatedDiscountAmount = 0;
      this.productOfferForm.get('discountPrice')?.setValue('', { emitEvent: false });
    }
  }

  submitProductOffer(): void {
    if (this.isSubmitting) return;

    if (this.productOfferForm.invalid) {
      this.productOfferForm.markAllAsTouched();
      this.toastr.error('Please fill all required fields correctly.');
      return;
    }

    this.isSubmitting = true;
    this.spinner.show();

    this.productOffers.product_id = this.selectedProduct?.productId || this.id;
    this.productOffers.offer_name = (this.productOfferForm.value.offerName || '').trim();
    this.productOffers.description = (this.productOfferForm.value.description || '').trim();
    this.productOffers.discount_percentage = this.productOfferForm.value.discountPercentage;
    this.productOffers.discount_price = this.productOfferForm.value.discountPrice;
    this.productOffers.start_date = this.productOfferForm.value.startDate;
    this.productOffers.end_date = this.productOfferForm.value.endDate;

    this.productService.createProductOffer(this.productOffers).subscribe({
      next: (response: any) => {
        this.spinner.hide();
        this.isSubmitting = false;
        if (response?.addProductOffers || response?.message === 'Product offer created successfully.') {
          this.toastr.success('Product offer submitted successfully!');
          this.productOfferForm.reset();
          this.router.navigate(['/fashionflair/dashboard/products/view/products-details', this.id]);
        } else {
          this.toastr.error(response?.message || 'Failed to add product offer.');
        }
      },
      error: (error: any) => {
        this.spinner.hide();
        this.isSubmitting = false;
        console.error('Error creating product offer:', error);
        if (error.error?.errorType === 'productExists') {
          this.toastr.error('An active product offer already exists for this product.');
        } else {
          this.toastr.error(error?.error?.message || 'Failed to add product offer. Please try again.');
        }
      }
    });
  }
}
