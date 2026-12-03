import { Component, Input, OnInit, SimpleChanges } from '@angular/core';
import { Router } from '@angular/router';
import { CartService } from 'src/Services/cart.service';
import { ProductService } from 'src/Services/product.service';
import * as CryptoJS from 'crypto-js';
import { environment } from 'src/environments/environment';
import { ToastrService } from 'ngx-toastr';
import { DomSanitizer } from '@angular/platform-browser';

@Component({
  selector: 'app-home-pg-cards',
  templateUrl: './home-pg-cards.component.html',
  styleUrls: ['./home-pg-cards.component.scss']
})
export class HomePgCardsComponent implements OnInit {
  @Input() categoryTypeId: number | null = null; 
  mainImage: string = '../../../assets/Images/No-Image.png';
  noImagesFound = false;
  selectedImage: string = this.mainImage;
  products: any[] = [];
  noProducts:boolean=false;
  @Input() selectedProduct: { id: number; addedToCart: boolean } = { id: 0, addedToCart: false };
  // productId :number=0;
  selectedProductOffer:any
  id:number=0;


  constructor(public productService:ProductService,private router: Router,
    private cartService: CartService ,private toastr: ToastrService,
  private sanitizer: DomSanitizer) { }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['categoryTypeId'] && changes['categoryTypeId'].currentValue) {
      this.fetchProducts(changes['categoryTypeId'].currentValue);
     
    }
  }
  
  ngOnInit(): void {
    this.fetchAllProducts();
  }
  

  
fetchAllProducts(): void {
  this.productService.getAllProductDetails().subscribe({
    next: (response) => {
      console.log('All Products API Response:', response);

      this.products = response?.data ?? response ?? [];
      this.noProducts = this.products.length === 0;

      this.products.forEach((product) => {
        product.displayImage = this.getFirstImage(product);
      });

      console.log('Products with images:', this.products);
    },
    error: (error) => {
      console.error('Error fetching all products:', error);
      this.noProducts = true;
    }
  });
}



getFirstImage(product: any): string {
  const image = product?.productImages?.[0];

  if (!image) {
    return '../../assets/Images/No-Image.png';
  }

  // Option 1: Convert Node.js Buffer into Base64
  const buffer = image.images;

  if (
    buffer?.type === 'Buffer' &&
    Array.isArray(buffer.data) &&
    buffer.data.length > 0
  ) {
    let binary = '';
    const bytes = buffer.data;
    const chunkSize = 8192;

    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.slice(i, i + chunkSize));
    }

    return `data:image/jpeg;base64,${btoa(binary)}`;
  }

  // Option 2: Already Base64 string
  if (typeof buffer === 'string' && buffer.length > 0) {
    return `data:image/jpeg;base64,${buffer}`;
  }

  // Option 3: Use image URL
  if (image.imageUrl) {
    return `http://localhost:5000${image.imageUrl}`;
  }

  return '../../assets/Images/No-Image.png';
}


  
  // Convert byte array to base64 string
  arrayBufferToBase64(buffer: any): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return `data:image/jpeg;base64,${btoa(binary)}`;
  }

  
private fetchProducts(categoryTypeId: number): void {
  this.productService.getProductsByCategoryTypeId(categoryTypeId).subscribe({
    next: (response) => {
      console.log('Products by Category API Response:', response);

      this.products = response?.data ?? response ?? [];
      this.noProducts = this.products.length === 0;

      this.products.forEach((product) => {
        product.displayImage = this.getFirstImage(product);
      });

      console.log('Filtered Products with Images:', this.products);
    },
    error: (error) => {
      console.error('Error fetching products by category:', error);
      this.noProducts = true;
    }
  });
}

  
  goToDetails(productCode: string, productName: string) {
    const encryptedCode = this.encryptProductCode(productCode);
    this.router.navigate(['/product-details', encryptedCode, productName]);
  }

  encryptProductCode(productCode: string): string {
    return CryptoJS.AES.encrypt(productCode, environment.publicSecretKey).toString();
  }


  addToCart(productId: string) {
  const guestUserId = sessionStorage.getItem('guestUserId');

  if (!guestUserId) {
    console.log('guestUserId is missing');
    return;
  }

  this.cartService.addToCart(productId, guestUserId).subscribe({
    next: (response) => {
      if (response.itemAddedSuccess) {
        this.toastr.success('Item added successfully');
        this.fetchAllProducts();
        this.cartService.updateCartCountFromServer(guestUserId);
      } else if (response.itemAlreadyExist) {
        this.toastr.warning('Product already in cart.');
      } else if (response.itemAlreadySaved) {
        this.toastr.info('Product already saved for later.');
      } else {
        this.toastr.error('Error adding to cart.');
      }
    },
    error: (err) => {
      console.error('Add to cart error:', err);
      this.toastr.error('Something went wrong.');
    }
  });
} 
}
