import { Component, Input, OnDestroy, OnInit, SimpleChanges } from '@angular/core';
import { Router } from '@angular/router';
import { CartService } from 'src/Services/cart.service';
import { ProductService } from 'src/Services/product.service';
import * as CryptoJS from 'crypto-js';
import { environment } from 'src/environments/environment';
import { ToastrService } from 'ngx-toastr';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-home-pg-cards',
  templateUrl: './home-pg-cards.component.html',
  styleUrls: ['./home-pg-cards.component.scss']
})
export class HomePgCardsComponent implements OnInit, OnDestroy {
  @Input() categoryTypeId: number | null = null;
  @Input() sellerId: number | null = null;
  private destroy$ = new Subject<void>();

  mainImage: string = '../../../assets/Images/No-Image.png';
  noImagesFound = false;
  selectedImage: string = this.mainImage;
  allProducts: any[] = [];
  products: any[] = [];
  offerProducts: any[] = [];
  newArrivals: any[] = [];
  noProducts: boolean = false;
  isLoading: boolean = true;
  searchQuery: string = '';
  private readonly imageBaseUrl = 'http://localhost:5000';
  @Input() selectedProduct: { id: number; addedToCart: boolean } = { id: 0, addedToCart: false };
  selectedProductOffer: any;
  id: number = 0;

  constructor(
    public productService: ProductService,
    private router: Router,
    private cartService: CartService,
    private toastr: ToastrService
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if ((changes['categoryTypeId'] && !changes['categoryTypeId'].firstChange) || (changes['sellerId'] && !changes['sellerId'].firstChange)) {
      if (this.categoryTypeId) {
        this.fetchProducts(this.categoryTypeId);
      } else {
        this.fetchAllProducts();
      }
    }
  }

  ngOnInit(): void {
    this.productService.searchQuery
      .pipe(takeUntil(this.destroy$))
      .subscribe((term) => {
        this.searchQuery = (term || '').trim().toLowerCase();
        this.applySearchFilter();
      });

    this.fetchAllProducts();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  fetchAllProducts(): void {
    this.isLoading = true;
    this.productService.getAllProductDetails(this.sellerId).subscribe({
      next: (response) => {
        this.isLoading = false;
        const list = response?.data ?? response ?? [];
        this.allProducts = Array.isArray(list) ? list : [];

        this.allProducts.forEach((product) => {
          product.displayImage = this.getFirstImage(product);
        });

        this.offerProducts = this.allProducts.filter((p) => p.productOffers && p.productOffers.length > 0);
        this.newArrivals = [...this.allProducts].slice(0, 10);
        this.applySearchFilter();
      },
      error: (error) => {
        this.isLoading = false;
        console.error('Error fetching all products:', error);
        this.allProducts = [];
        this.products = [];
        this.noProducts = true;
      }
    });
  }

  private fetchProducts(categoryTypeId: number): void {
    this.isLoading = true;
    this.productService.getProductsByCategoryTypeId(categoryTypeId).subscribe({
      next: (response) => {
        this.isLoading = false;
        const list = response?.data ?? response ?? [];
        const rawList = Array.isArray(list) ? list : [];
        this.allProducts = this.sellerId
          ? rawList.filter((p: any) => Number(p.sellerId) === Number(this.sellerId))
          : rawList;

        this.allProducts.forEach((product) => {
          product.displayImage = this.getFirstImage(product);
        });

        this.offerProducts = this.allProducts.filter((p) => p.productOffers && p.productOffers.length > 0);
        this.newArrivals = [...this.allProducts].slice(0, 10);
        this.applySearchFilter();
      },
      error: (error) => {
        this.isLoading = false;
        console.error('Error fetching products by category:', error);
        this.allProducts = [];
        this.products = [];
        this.noProducts = true;
      }
    });
  }

  applySearchFilter(): void {
    if (!this.searchQuery) {
      this.products = [...this.allProducts];
    } else {
      const q = this.searchQuery;
      this.products = this.allProducts.filter((p) =>
        (p.productName || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.productDescription || '').toLowerCase().includes(q) ||
        (p.mainCategory?.categoryName || '').toLowerCase().includes(q) ||
        (p.subcategory?.subCategoryName || '').toLowerCase().includes(q) ||
        (p.categoryType?.typeName || '').toLowerCase().includes(q)
      );
    }
    this.noProducts = this.products.length === 0;
  }

  getFirstImage(product: any): string {
    const image = product?.productImages?.[0];
    if (!image) {
      return '../../assets/Images/No-Image.png';
    }

    const buffer = image.images;
    if (buffer?.type === 'Buffer' && Array.isArray(buffer.data) && buffer.data.length > 0) {
      let binary = '';
      const bytes = buffer.data;
      const chunkSize = 8192;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.slice(i, i + chunkSize));
      }
      return `data:image/jpeg;base64,${btoa(binary)}`;
    }

    if (typeof buffer === 'string' && buffer.length > 0) {
      return `data:image/jpeg;base64,${buffer}`;
    }

    if (image.imageUrl) {
      return `${this.imageBaseUrl}${image.imageUrl}`;
    }

    return '../../assets/Images/No-Image.png';
  }

  goToDetails(productCode: string, productName: string) {
    const encryptedCode = this.encryptProductCode(productCode);
    this.router.navigate(['/product-details', encryptedCode, productName]);
  }

  encryptProductCode(productCode: string): string {
    return CryptoJS.AES.encrypt(productCode, environment.publicSecretKey).toString();
  }

  addToCart(productId: string) {
    const guestUserId = sessionStorage.getItem('guestUserId') || '';

    this.cartService.addToCart(productId, guestUserId).subscribe({
      next: (response) => {
        if (response.itemAddedSuccess) {
          this.toastr.success('Added to your bag!');
          this.cartService.updateCartCountForActiveUser();
        } else if (response.itemAlreadyExist) {
          this.toastr.warning('Product already in cart.');
        } else if (response.itemAlreadySaved) {
          this.toastr.info('Product already saved for later.');
        } else {
          this.toastr.error(response?.message || 'Error adding to cart.');
        }
      },
      error: (err) => {
        console.error('Add to cart error:', err);
        this.toastr.error(err?.error?.message || 'Something went wrong.');
      }
    });
  }
}
