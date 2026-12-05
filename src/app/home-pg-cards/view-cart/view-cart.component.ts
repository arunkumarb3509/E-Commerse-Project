
import * as CryptoJS from 'crypto-js';
import { Component, OnInit } from '@angular/core';
import { CartService } from 'src/Services/cart.service';
import { ProductService } from 'src/Services/product.service';
import { UserLoginService } from 'src/Services/user-login.service';
import { ToastrService } from 'ngx-toastr';
import { Router } from '@angular/router';

@Component({
  selector: 'app-view-cart',
  templateUrl: './view-cart.component.html',
  styleUrls: ['./view-cart.component.scss']
})
export class ViewCartComponent implements OnInit {
  cartItems: any[] = [];
  cartCount: number = 0;
  totalPrice: number = 0; 
  selectedProductOffer: any;
  noProducts: boolean = false;
  mainImage: string = '../../../assets/Images/No-Image.png';
  selectedImage: string = this.mainImage;
  savedItems: any[] = []; 
  savedSuccess:boolean = false;
  totalDiscount = 0;
  buyMoreDiscount = 0;
  platformFee = 3;
  deliveryCharge = 0; // assuming it's free
  finalAmount = 0;
  savedAmount = 0;
  private readonly imageBaseUrl = 'http://localhost:5000';
  
  constructor(
    private cartService: CartService,
    private productService: ProductService,
    private userLoginService: UserLoginService,
    private toastr: ToastrService,
    private router: Router
  ) {}

  ngOnInit() {
    this.getCartItems();
    this.getSavedItems();
  }


calculatePriceDetails(): void {
  let originalTotal = 0;
  let discountTotal = 0;
  let quantityTotal = 0;

  this.cartItems.forEach((item: any) => {
    const product = item.product;

    const originalPrice = Number(product?.price) || 0;
    const quantity = Number(item.quantity) || 1;
    const now = new Date();

    const offer = (product?.productOffers || []).find((o: any) =>
      o.isActive !== false &&
      (!o.startDate || new Date(o.startDate) <= now) &&
      (!o.endDate || new Date(o.endDate) >= now)
    );
    const offerPrice = Number(offer?.discountPrice);

    const discountedPrice =
      offer && Number.isFinite(offerPrice) &&
      offerPrice >= 0 && offerPrice < originalPrice
        ? offerPrice
        : originalPrice;

    originalTotal += originalPrice * quantity;

    discountTotal +=
      (originalPrice - discountedPrice) * quantity;

    quantityTotal += quantity;
  });

  this.cartCount = quantityTotal;
  this.totalPrice = Number(originalTotal.toFixed(2));
  this.totalDiscount = Number(discountTotal.toFixed(2));

  this.savedAmount = this.totalDiscount;

  this.finalAmount = Number(
    (
      this.totalPrice -
      this.totalDiscount +
      this.platformFee +
      this.deliveryCharge
    ).toFixed(2)
  );

  this.cartService.updateCartCount();
}
  
  placeOrder(): void {
    if (!this.cartItems.length) {
      this.toastr.warning('Your cart is empty.');
      return;
    }

    if (this.userLoginService.isLoggedInCustomer()) {
      this.router.navigate(['/fashionflair/dashboard/customer-product']);
      return;
    }

    const orderData = {
      cartItems: this.cartItems,
      cartCount: this.cartCount,
      totalPrice: this.totalPrice,
      totalDiscount: this.totalDiscount,
      platformFee: this.platformFee,
      deliveryCharge: this.deliveryCharge,
      finalAmount: this.finalAmount,
      savedAmount: this.savedAmount
    };
  
    const secretKey = 'mySecretKey123';
    const ciphertext = CryptoJS.AES.encrypt(JSON.stringify(orderData), secretKey).toString();
  
    this.router.navigate(['/customer-signIn'], { queryParams: { data: ciphertext } });
  }
  

 getCartItems(): void {
  const isLoggedInCustomer = this.userLoginService.isLoggedInCustomer();
  const customerId = this.userLoginService.getUserId();
  const guestUserId = sessionStorage.getItem('guestUserId') || 'guest';

  if (isLoggedInCustomer && customerId > 0) {
    this.cartService.getCustomerCart(customerId).subscribe({
      next: (response: any) => {
        const items = response?.getAddToCartItem || [];
        this.cartItems = items.map((item: any) => ({
          ...item,
          quantity: Number(item.quantity) || 1,
          product: this.prepareProduct(item.product)
        }));
        this.calculatePriceDetails();
        this.cartService.updateCartCountForActiveUser();
      },
      error: (error) => {
        console.error('Error fetching customer cart items:', error);
        this.cartItems = [];
        this.calculatePriceDetails();
      }
    });
    return;
  }

  this.cartService.getCartItemsByCustomer(guestUserId).subscribe({
    next: (response: any) => {
      const items = response?.cartItems || [];
      this.cartItems = items.map((item: any) => ({
        ...item,
        quantity: Number(item.quantity) || 1,
        product: this.prepareProduct(item.product)
      }));
      this.calculatePriceDetails();
      this.cartService.updateCartCountForActiveUser();
    },
    error: (error) => {
      console.error('Error fetching cart items:', error);
      this.cartItems = [];
      this.calculatePriceDetails();
    }
  });
}
  
  

  // Convert ArrayBuffer to Base64 string
arrayBufferToBase64(buffer: any): string {
  try {
    const data = buffer?.type === 'Buffer' ? buffer.data : buffer;

    if (!Array.isArray(data) || data.length === 0) {
      return this.mainImage;
    }

    let binary = '';
    const chunkSize = 8192;

    for (let i = 0; i < data.length; i += chunkSize) {
      binary += String.fromCharCode(...data.slice(i, i + chunkSize));
    }

    return `data:image/jpeg;base64,${btoa(binary)}`;
  } catch (error) {
    console.error('Image conversion failed:', error);
    return this.mainImage;
  }
}

prepareProduct(product: any): any {
  if (!product) {
    return {
      displayImage: this.mainImage,
      productName: 'Product unavailable'
    };
  }

  let displayImage = this.mainImage;

  const firstImage = product.productImages?.[0];

  if (firstImage?.images?.data?.length) {
    displayImage = this.arrayBufferToBase64(firstImage.images);
  } else if (firstImage?.imageUrl) {
    const imageUrl = firstImage.imageUrl;

    displayImage = imageUrl.startsWith('http')
      ? imageUrl
      : `${this.imageBaseUrl}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`;
  }

  return {
    ...product,
    displayImage
  };
}



  getSavedItems(): void {
  const guestUserId = sessionStorage.getItem('guestUserId');

  if (!guestUserId) {
    this.savedItems = [];
    return;
  }

  this.cartService.getSavedItemsByCustomer(guestUserId).subscribe({
    next: (response: any) => {
      console.log('Saved Items API Response:', response);

      const items = response?.savedItems || [];

      this.savedItems = items.map((item: any) => {
        // Support either product relation format
        const product =
          item.product ||
          (typeof item.productId === 'object' ? item.productId : null);

        return {
          ...item,
          product: this.prepareProduct(product)
        };
      });

      this.savedSuccess = this.savedItems.length > 0;

      console.log('Mapped saved items:', this.savedItems);
    },

    error: (error) => {
      console.error('Error fetching saved items:', error);
      this.savedItems = [];
      this.savedSuccess = false;
    }
  });
}
  
  
  increaseQuantity(index: number): void {
  const item = this.cartItems[index];
  if (!item) return;

  const stock = Number(item.product?.stockQuantity) || 0;
  const nextQty = (Number(item.quantity) || 1) + 1;

  if (nextQty <= stock) {
    const guestUserId = sessionStorage.getItem('guestUserId') || '';
    this.cartService.updateCartQuantity(item.productId || item.product?.productId, nextQty, guestUserId, item.selectedSize).subscribe({
      next: () => {
        item.quantity = nextQty;
        this.calculatePriceDetails();
        this.cartService.updateCartCountForActiveUser();
      },
      error: (err) => {
        this.toastr.error(err?.error?.message || 'Unable to update quantity.');
      }
    });
  } else {
    this.toastr.error(
      `Stock Limit Reached. Only ${stock} items available!`
    );
  }
}

decreaseQuantity(index: number): void {
  const item = this.cartItems[index];
  if (!item) return;

  const currentQty = Number(item.quantity) || 1;
  if (currentQty > 1) {
    const nextQty = currentQty - 1;
    const guestUserId = sessionStorage.getItem('guestUserId') || '';
    this.cartService.updateCartQuantity(item.productId || item.product?.productId, nextQty, guestUserId, item.selectedSize).subscribe({
      next: () => {
        item.quantity = nextQty;
        this.calculatePriceDetails();
        this.cartService.updateCartCountForActiveUser();
      },
      error: (err) => {
        this.toastr.error(err?.error?.message || 'Unable to update quantity.');
      }
    });
  }
}
  
  
  removeItem(productId: string): void {
    const guestUserId = sessionStorage.getItem('guestUserId') || '';
    this.cartService.removeItemFromCart(productId, guestUserId).subscribe(
      (response) => {
        if (response.itemRemovedSuccess) {
          this.cartService.updateCartCountForActiveUser();
          this.toastr.success('Item removed successfully');
          this.getCartItems();
          this.getSavedItems();
        } else {
          this.toastr.error('Error removing item from cart', 'Error');
        }
      },
      (error) => {
        console.error("Error removing item:", error);
        this.toastr.error('Something went wrong', 'Error');
      }
    );
  }
  
  // updateCartCount() {
  //   // this.calculatePriceDetails();
  //   this.cartCount = this.cartItems.reduce((total, item) => total + item.quantity, 0);
  //   this.totalPrice = this.cartItems.reduce((sum, item) => {
  //     const hasOffer = item.product.productOffers?.length > 0;
  
  //     const discountPrice = hasOffer
  //       ? (item.product.productOffers[0].discountPrice ?? (item.product.price || 0))
  //       : (item.product.price || 0);
  
  //     return sum + (discountPrice * item.quantity);
  //   }, 0);
  
  //   // Notify cartService about the update if necessary
  //   this.cartService.updateCartCount();
  // }
  updateCartCount(): void {
  this.cartCount = this.cartItems.reduce(
    (total, item) => total + (Number(item.quantity) || 1),
    0
  );

  this.cartService.updateCartCount();
}


  saveForLater(productId: string): void {
    const guestUserId = sessionStorage.getItem('guestUserId');

    if (!guestUserId) {
      this.toastr.error("Guest User ID not found. Please refresh the page.");
      return;
    }
    this.cartService.saveItemForLater(productId, guestUserId).subscribe(
      (response) => {
        if (response.savedSuccess) {
          this.toastr.success("Item moved to Saved Items!");
          this.getCartItems();
          this.getSavedItems();
          this.savedSuccess= true;
        } else {
          this.toastr.error("Failed to save item for later.");
        }
      },
      (error) => {
        console.error(error);
        this.toastr.error("Error saving item.");
      }
    );
  }
  
  moveToCart(productId: number): void {
  const guestUserId = sessionStorage.getItem('guestUserId');

  if (!guestUserId || !productId) {
    this.toastr.error('Product ID or Guest User ID missing.');
    return;
  }

  console.log('Moving product to cart:', productId);

  this.cartService.moveItemToCart(
    String(productId),
    guestUserId
  ).subscribe({
    next: (response: any) => {
      console.log('Move to cart response:', response);

      if (response.moveToCartSuccess) {
        this.toastr.success('Item moved to Cart!');

        this.getCartItems();
        this.getSavedItems();
        this.cartService.updateCartCountFromServer(guestUserId);

      } else if (response.alreadyInCart) {
        this.toastr.warning('Product already exists in cart.');

      } else if (response.notInSavedItems) {
        this.toastr.info('Product not found in saved items.');

      } else {
        this.toastr.error(response.message || 'Failed to move item.');
      }
    },

    error: (error) => {
      console.error('Move to cart API error:', error);
      this.toastr.error(
        error.error?.message || 'Error moving item to cart.'
      );
    }
  });
}
  
  
  removeSavedItem(productId: string): void {
    const guestUserId = sessionStorage.getItem('guestUserId') || '';
    this.cartService.removeSavedItemFromCart(productId, guestUserId).subscribe(
      (response) => {
        if (response.itemRemovedSuccess) {
          this.toastr.success('Item removed successfully');
          this.getCartItems();
          this.getSavedItems();
          this.cartService.updateCartCountForActiveUser();
        } else {
          this.toastr.error('Error removing item from cart', 'Error');
        }
      },
      (error) => {
        console.error("Error removing item:", error);
        this.toastr.error('Something went wrong', 'Error');
      }
    );
  }

}
