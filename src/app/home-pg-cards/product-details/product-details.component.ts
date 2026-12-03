import { Component, Input, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CartService } from 'src/Services/cart.service';
import * as CryptoJS from 'crypto-js';
import { ProductService } from 'src/Services/product.service';
import { environment } from 'src/environments/environment';
import { ToastrService } from 'ngx-toastr';

@Component({
  selector: 'app-product-details',
  templateUrl: './product-details.component.html',
  styleUrls: ['./product-details.component.scss']
})
export class ProductDetailsComponent implements OnInit {
  readonly fallbackImage = '../../assets/Images/No-Image.png';
  mainImage: string = this.fallbackImage;
  selectedProduct: any = {};
  noImagesFound = true;
  selectedImage: string = this.fallbackImage;
  decryptedProductCode: string = '';
  selectedCategory: string = '';

  constructor(
    public productService: ProductService,
    private cartService: CartService,
    private route: ActivatedRoute,
    private router: Router,
    private toastr: ToastrService
  ) {}

  buyNow(productId: any): void {
    const guestUserId = sessionStorage.getItem('guestUserId');
    if (!guestUserId || !productId) {
      this.router.navigate(['/viewCart']);
      return;
    }
    this.cartService.addToCart(productId, guestUserId).subscribe({
      next: () => {
        this.cartService.updateCartCountFromServer(guestUserId);
        this.router.navigate(['/viewCart']);
      },
      error: () => {
        this.router.navigate(['/viewCart']);
      }
    });
  }
  
ngOnInit(): void {
  this.route.params.subscribe(params => {
    const encryptedCode = params['code']; // Get the encrypted product code from URL
    this.decryptedProductCode = this.decryptProductCode(encryptedCode);
    
    if (this.decryptedProductCode) {
      this.loadProductDetails(this.decryptedProductCode);
    }
  });
}

decryptProductCode(encryptedCode: string): string {
  try {
    const bytes = CryptoJS.AES.decrypt(encryptedCode, environment.publicSecretKey);
    return bytes.toString(CryptoJS.enc.Utf8);
  } catch (error) {
    console.error('Decryption error:', error);
    return '';
  }
}

// addToCart(productId: number) {
//   let guestUserId = sessionStorage.getItem('guestUserId');

//   if (!guestUserId) {
//     this.toastr.error("Guest User ID not found. Please refresh the page.");
//     return;
//   }

//   // Update the BehaviorSubject with the current product ID
//   // this.cartService.productId.next(productId);
//   sessionStorage.setItem('productId', productId.toString());

//   // Now pass the value directly to the service
//   this.cartService.addToCart(productId, guestUserId).subscribe({
//     next: (response) => {
//       if (response.itemAddedSuccess) {
//         this.toastr.success('Item added successfully');
//         // this.fetchAllProducts();
//         this.cartService.updateCartCountFromServer(guestUserId); 
//       } else if (response.itemAlreadyExist) {
//         this.toastr.warning('Product already in cart.');
//       } else if (response.itemAlreadySaved) {
//         this.toastr.info('Product already saved for later.');
//       } else {
//         this.toastr.error('Error adding to cart.');
//       }
//     },
//     error: (err) => {
//       this.toastr.error('Something went wrong.');
//     }
//   });
  
// }
addToCart(productId: any) {
  const guestUserId = sessionStorage.getItem('guestUserId');

  if (!guestUserId) {
    console.log("Please refresh your screen: guestUserId is missing");
    return;
  }

  // Update the BehaviorSubject with the current product ID
  // this.cartService.productId.next(productId);
  // sessionStorage.setItem('productId', productId.toString());

  // Now pass the value directly to the service
  this.cartService.addToCart(productId, guestUserId).subscribe({
    next: (response) => {
      if (response.itemAddedSuccess) {
        this.toastr.success('Item added successfully');
        // this.fetchAllProducts();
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
      this.toastr.error('Something went wrong.');
    }
  });
  
}

onChangeSizechart(productName: string): void {

  if (productName) {
    if (productName === "Men's Clothing" || productName === "Men's Activewear") {
      this.selectedCategory = 'Men';
    } else if (productName === "Women's Clothing" || productName === "Women's Activewear") {
      this.selectedCategory = 'Women';
    } else if (productName === "Boys's Clothing" || productName === "Girls's Clothing") {
      this.selectedCategory = 'Kids';
    } else if (productName === "Newborn Clothing") {
      this.selectedCategory = 'Newborn';
    } else if (productName === "Toddler Clothing") {
      this.selectedCategory = 'Kids';
    } else if (productName === "Seasonal Clothing" || productName === "Specialty Clothing") {
      this.selectedCategory = 'Seasonal';
    } else {
      this.selectedCategory = 'Seasonal';
    }
  }
}


loadProductDetails(productCode: string): void {
  this.productService.getProductByProductCode(productCode).subscribe(
    (response) => {

      const product = response?.data ?? response;

      this.selectedProduct = product || {};

      const images = product?.productImages || [];

      if (images.length > 0 && images[0]?.images) {

        const imageData = images[0].images;

        let imageUrl = '';

        // Prisma Buffer format
        if (
          imageData?.type === 'Buffer' &&
          Array.isArray(imageData.data)
        ) {
          let binary = '';
          const bytes = imageData.data;

          for (let i = 0; i < bytes.length; i += 8192) {
            binary += String.fromCharCode(...bytes.slice(i, i + 8192));
          }

          imageUrl = `data:image/jpeg;base64,${btoa(binary)}`;
        }

        // Base64 string format
        else if (typeof imageData === 'string' && imageData.length > 0) {

          imageUrl = imageData.startsWith('data:image/')
            ? imageData
            : `data:image/jpeg;base64,${imageData}`;

        }

        if (imageUrl) {
          this.mainImage = imageUrl;
          this.selectedImage = imageUrl;
          this.noImagesFound = false;
        } else {
          this.setNoImageFound();
        }

      } else {
        this.setNoImageFound();
      }

    },
    (error) => {
      console.error('Error fetching product:', error);
      this.setNoImageFound();
    }
  );
}

setNoImageFound(): void {
  this.noImagesFound = true;
  this.mainImage = this.fallbackImage;
  this.selectedImage = this.fallbackImage;
}

changeMainImage(imagePath: string): void {
  this.mainImage = imagePath;
  this.selectedImage = imagePath;
}

}