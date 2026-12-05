
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { firstValueFrom } from 'rxjs';

import { CartService } from 'src/Services/cart.service';
import { CustomerService } from 'src/Services/customer.service';
import { ProductService } from 'src/Services/product.service';

declare const Razorpay: any;

@Component({
  selector: 'app-customer-product',
  templateUrl: './customer-product.component.html',
  styleUrls: ['./customer-product.component.scss']
})
export class CustomerProductComponent implements OnInit {

  mainImage = '../../../assets/Images/No-Image.png';

  private readonly imageBaseUrl = 'http://localhost:5000';

  customerProducts: any[] = [];

  customerId = 0;
  cartCount = 0;

  totalPrice = 0;
  totalDiscount = 0;
  platformFee = 0;
  deliveryCharge = 0;
  finalAmount = 0;
  savedAmount = 0;

  checkOutPage = false;
  processing = false;

  checkoutForm!: FormGroup;

  razorpayOrderFromServer: any = null;

  constructor(
    public productService: ProductService,
    private toastr: ToastrService,
    private fb: FormBuilder,
    private cartService: CartService,
    private customerService: CustomerService,
    private router: Router
  ) {}

  // --------------------------------------------------
  // INITIALIZATION
  // --------------------------------------------------

  ngOnInit(): void {

    this.customerId = Number(localStorage.getItem('userId'));

    this.initializeCheckoutForm();

    if (!Number.isInteger(this.customerId) || this.customerId <= 0) {

      this.toastr.error(
        'Customer login details not found. Please login again.'
      );

      this.router.navigate(['/customer-signIn']);
      return;
    }

    this.loadUserDetails();
    this.getAllProductsByCustomerId();
  }

  // --------------------------------------------------
  // CHECKOUT FORM
  // --------------------------------------------------

  initializeCheckoutForm(): void {

    this.checkoutForm = this.fb.group({

      fullName: [
        '',
        [Validators.required, Validators.minLength(2)]
      ],

      phone: [
        { value: '', disabled: true }
      ],

      email: [
        { value: '', disabled: true }
      ],

      addressLine1: [
        '',
        Validators.required
      ],

      addressLine2: [''],

      city: [
        '',
        Validators.required
      ],

      state: [
        '',
        Validators.required
      ],

      pincode: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[0-9]{6}$/)
        ]
      ],

      paymentMethod: [
        'ONLINE',
        Validators.required
      ]

    });
  }

  loadUserDetails(): void {

    this.customerService
      .userLoggedInDetails(this.customerId)
      .subscribe({

        next: (res: any) => {

          const user = res?.loggedUserDetails;

          if (!user) {
            return;
          }

          const primaryAddr = user.UserAddress?.[0];
          this.checkoutForm.patchValue({
            fullName:
              user.fullName ||
              user.name ||
              [user.firstName, user.lastName].filter(Boolean).join(' ') ||
              '',
            phone: user.phone || '',
            email: user.email || '',
            addressLine1: primaryAddr?.address || '',
            city: primaryAddr?.city || '',
            state: primaryAddr?.state || '',
            pincode: primaryAddr?.zipCode || ''
          });

        },

        error: (error) => {

          console.error('User details error:', error);

          this.toastr.error(
            'Unable to load customer details.'
          );

        }

      });

  }

  // --------------------------------------------------
  // LOAD CUSTOMER CART
  // --------------------------------------------------

  getAllProductsByCustomerId(): void {

    this.productService
      .getAllProductByCustomerId(this.customerId)
      .subscribe({

        next: (response: any) => {

          console.log(
            'Customer Cart API Response:',
            response
          );

          const cartItems =
            response?.getAddToCartItem || [];

          this.customerProducts = cartItems

            .map((item: any) => {

              const product =
                item?.product ||
                (
                  typeof item?.productId === 'object'
                    ? item.productId
                    : null
                ) ||
                item?.productDetails ||
                null;

              if (!product) {

                console.warn(
                  'Product details missing:',
                  item
                );

                return null;
              }

              return {

                ...item,

                product: this.prepareProduct(product),

                quantity: Math.max(
                  1,
                  Number(item.quantity) || 1
                )

              };

            })

            .filter((item: any) => item !== null);

          this.calculatePriceDetails();
          this.cartService.updateCartCountForActiveUser();

        },

        error: (error) => {

          console.error(
            'Failed to load customer cart:',
            error
          );

          this.customerProducts = [];

          this.calculatePriceDetails();
          if (error?.status !== 404) {
            this.toastr.error(
              'Failed to load your cart items.'
            );
          }

        }

      });

  }

  // --------------------------------------------------
  // PRODUCT IMAGE
  // --------------------------------------------------

  prepareProduct(product: any): any {

    return {

      ...product,

      displayImage: this.getImageUrl(product)

    };

  }

  getImageUrl(product: any): string {

    const firstImage =
      product?.productImages?.[0];

    if (!firstImage) {
      return this.mainImage;
    }

    const imageData =
      firstImage?.images?.data ||
      (
        Array.isArray(firstImage?.images)
          ? firstImage.images
          : null
      );

    if (
      Array.isArray(imageData) &&
      imageData.length > 0
    ) {

      try {

        return (
          'data:image/jpeg;base64,' +
          this.arrayBufferToBase64(imageData)
        );

      } catch (error) {

        console.error(
          'Image conversion error:',
          error
        );

      }

    }

    if (firstImage?.imageUrl) {

      const url = firstImage.imageUrl;

      if (
        url.startsWith('http://') ||
        url.startsWith('https://')
      ) {
        return url;
      }

      return (
        `${this.imageBaseUrl}` +
        `${url.startsWith('/') ? '' : '/'}` +
        `${url}`
      );

    }

    return this.mainImage;

  }

  arrayBufferToBase64(buffer: number[]): string {

    let binary = '';

    const chunkSize = 8192;

    for (
      let i = 0;
      i < buffer.length;
      i += chunkSize
    ) {

      const chunk = buffer.slice(
        i,
        i + chunkSize
      );

      binary += String.fromCharCode(...chunk);

    }

    return window.btoa(binary);

  }

  // --------------------------------------------------
  // PRICE CALCULATION
  // --------------------------------------------------

  getProductPrice(product: any): number {

    const originalPrice =
      Number(product?.price) || 0;

    const offers =
      product?.productOffers || [];

    const now = new Date();

    const activeOffer = offers.find((offer: any) => {

      const startValid =
        !offer.startDate ||
        new Date(offer.startDate) <= now;

      const endValid =
        !offer.endDate ||
        new Date(offer.endDate) >= now;

      const expiryValid =
        !offer.expiredDate ||
        new Date(offer.expiredDate) >= now;

      const discountPrice =
        Number(offer.discountPrice);

      return (
        offer.isActive !== false &&
        startValid &&
        endValid &&
        expiryValid &&
        Number.isFinite(discountPrice) &&
        discountPrice >= 0 &&
        discountPrice < originalPrice
      );

    });

    return activeOffer
      ? Number(activeOffer.discountPrice)
      : originalPrice;

  }

  calculatePriceDetails(): void {

    let originalTotal = 0;
    let discountTotal = 0;
    let quantityTotal = 0;

    this.customerProducts.forEach((item: any) => {

      const product = item.product;

      const originalPrice =
        Number(product?.price) || 0;

      const sellingPrice =
        this.getProductPrice(product);

      const quantity = Math.max(
        1,
        Number(item.quantity) || 1
      );

      originalTotal +=
        originalPrice * quantity;

      discountTotal +=
        (originalPrice - sellingPrice) * quantity;

      quantityTotal += quantity;

    });

    this.cartCount = quantityTotal;

    this.totalPrice =
      Number(originalTotal.toFixed(2));

    this.totalDiscount =
      Number(discountTotal.toFixed(2));

    this.savedAmount = this.totalDiscount;

    this.platformFee = 0;

    this.deliveryCharge = 0;

    this.finalAmount = Number(

      (
        this.totalPrice -
        this.totalDiscount +
        this.platformFee +
        this.deliveryCharge

      ).toFixed(2)

    );

  }

  // --------------------------------------------------
  // QUANTITY
  // --------------------------------------------------

  increaseQuantity(index: number): void {

    const item = this.customerProducts[index];

    if (!item) {
      return;
    }

    const stock =
      Number(item.product?.stockQuantity) || 0;

    const currentQuantity =
      Number(item.quantity) || 1;

    if (currentQuantity < stock) {
      const nextQty = currentQuantity + 1;
      const guestUserId = sessionStorage.getItem('guestUserId') || '';
      const prodId = item.productId || item.product?.productId;
      this.cartService.updateCartQuantity(prodId, nextQty, guestUserId, item.selectedSize).subscribe({
        next: () => {
          item.quantity = nextQty;
          this.calculatePriceDetails();
          this.cartService.updateCartCountForActiveUser();
        },
        error: (err) => {
          this.toastr.warning(err?.error?.message || 'Could not update quantity.');
        }
      });
    } else {
      this.toastr.warning(
        stock > 0
          ? `Only ${stock} items are available.`
          : 'This product is currently out of stock.'
      );
    }

  }

  decreaseQuantity(index: number): void {

    const item = this.customerProducts[index];

    if (!item) {
      return;
    }

    const currentQuantity =
      Number(item.quantity) || 1;

    if (currentQuantity > 1) {
      const nextQty = currentQuantity - 1;
      const guestUserId = sessionStorage.getItem('guestUserId') || '';
      const prodId = item.productId || item.product?.productId;
      this.cartService.updateCartQuantity(prodId, nextQty, guestUserId, item.selectedSize).subscribe({
        next: () => {
          item.quantity = nextQty;
          this.calculatePriceDetails();
          this.cartService.updateCartCountForActiveUser();
        },
        error: (err) => {
          this.toastr.warning(err?.error?.message || 'Could not update quantity.');
        }
      });
    }

  }

  // --------------------------------------------------
  // REMOVE CART ITEM
  // --------------------------------------------------

  removeCartItem(item: any): void {

    const productId =

      item?.product?.productId ??
      item?.product?._id ??
      (
        typeof item?.productId === 'number'
          ? item.productId
          : null
      );

    if (!productId) {

      this.toastr.error(
        'Product ID not found.'
      );

      return;
    }

    this.cartService
      .removeItemFromCart(productId)
      .subscribe({

        next: (response: any) => {

          if (
            response?.itemRemovedSuccess ||
            response?.success
          ) {

            this.toastr.success(
              'Product removed from cart.'
            );

            this.getAllProductsByCustomerId();

          } else {

            this.toastr.error(
              response?.message ||
              'Unable to remove product.'
            );

          }

        },

        error: (error) => {

          console.error(
            'Remove cart item error:',
            error
          );

          this.toastr.error(
            error?.error?.message ||
            'Unable to remove product from cart.'
          );

        }

      });

  }

  // --------------------------------------------------
  // CHECKOUT NAVIGATION
  // --------------------------------------------------

  goToCheckout(): void {

    if (!this.customerProducts.length) {

      this.toastr.warning(
        'Your cart is empty.'
      );

      return;
    }

    this.checkOutPage = true;

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });

  }

  backToCart(): void {

    this.checkOutPage = false;

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });

  }

  // --------------------------------------------------
  // ADDRESS PAYLOAD
  // --------------------------------------------------

  private getAddressPayload(): any {

    const formValue =
      this.checkoutForm.getRawValue();

    const addressParts = [
      formValue.addressLine1,
      formValue.addressLine2
    ].filter(Boolean);

    return {

      address: addressParts.join(', '),

      city: formValue.city,

      state: formValue.state,

      zipCode: String(formValue.pincode),

      phone: String(formValue.phone)

    };

  }

  // --------------------------------------------------
  // VALIDATE STOCK
  // --------------------------------------------------

  private validateCartStock(): boolean {

    const outOfStockItem =
      this.customerProducts.find((item: any) => {

        const stock =
          Number(item.product?.stockQuantity) || 0;

        const quantity =
          Number(item.quantity) || 1;

        return (
          stock <= 0 ||
          quantity > stock
        );

      });

    if (outOfStockItem) {

      this.toastr.error(

        `${outOfStockItem.product?.productName || 'A product'} has insufficient stock.`

      );

      return false;

    }

    return true;

  }

  // --------------------------------------------------
  // PLACE ORDER
  // --------------------------------------------------

  async onPlaceOrder(): Promise<void> {

    if (this.processing) {
      return;
    }

    if (this.checkoutForm.invalid) {

      this.checkoutForm.markAllAsTouched();

      this.toastr.warning(
        'Please complete all required delivery details.'
      );

      return;
    }

    if (!this.customerProducts.length) {

      this.toastr.warning(
        'Your cart is empty.'
      );

      return;
    }

    this.calculatePriceDetails();

    if (!this.validateCartStock()) {
      return;
    }

    this.processing = true;

    try {

      const address =
        this.getAddressPayload();

      const paymentMethod =
        this.checkoutForm.getRawValue().paymentMethod;

      // --------------------------------------------------
      // COD PAYMENT
      // --------------------------------------------------

      if (paymentMethod === 'COD') {

        const codResponse: any =
          await firstValueFrom(

            this.cartService.finalizeCOD({

              customerId: this.customerId,

              address

            })

          );

        if (!codResponse?.success) {

          throw new Error(
            codResponse?.message ||
            'Unable to place COD order.'
          );

        }

        this.cartService.updateCartCountForActiveUser();

        this.toastr.success(
          'Your COD order has been placed successfully.'
        );

        this.router.navigate([

          '/fashionflair/dashboard/order-success',

          codResponse.orderId

        ]);

        return;

      }

      // --------------------------------------------------
      // ONLINE PAYMENT - CREATE RAZORPAY ORDER
      // --------------------------------------------------

      const orderResponse: any =
        await firstValueFrom(

          this.cartService.createSession({

            customerId: this.customerId

          })

        );

      console.log(
        'Razorpay Create Order Response:',
        orderResponse
      );

      if (
        !orderResponse?.success ||
        !orderResponse?.razorpayOrder?.id
      ) {

        throw new Error(
          orderResponse?.message ||
          'Unable to create Razorpay order.'
        );

      }

      this.razorpayOrderFromServer =
        orderResponse.razorpayOrder;

      const publicKey =
        orderResponse.razorpayKeyId;

      if (!publicKey) {

        throw new Error(
          'Razorpay public key is missing.'
        );

      }

      if (typeof Razorpay === 'undefined') {

        throw new Error(
          'Razorpay checkout script is not loaded.'
        );

      }

      const formValue =
        this.checkoutForm.getRawValue();

      // --------------------------------------------------
      // RAZORPAY CHECKOUT
      // --------------------------------------------------

      const options: any = {

        key: publicKey,

        amount:
          this.razorpayOrderFromServer.amount,

        currency:
          this.razorpayOrderFromServer.currency || 'INR',

        name: 'Fashion Flair',

        description:
          'Complete your Fashion Flair order.',

        order_id:
          this.razorpayOrderFromServer.id,

        prefill: {

          name: formValue.fullName,

          email: formValue.email,

          contact: formValue.phone

        },

        theme: {
          color: '#6c4cf1'
        },

        handler: async (paymentResponse: any) => {

          try {

            // --------------------------------------------------
            // VERIFY PAYMENT WITH BACKEND
            // --------------------------------------------------

            const verifyResponse: any =
              await firstValueFrom(

                this.cartService.verifyPayment({

                  customerId: this.customerId,

                  razorpay_order_id:
                    paymentResponse.razorpay_order_id,

                  razorpay_payment_id:
                    paymentResponse.razorpay_payment_id,

                  razorpay_signature:
                    paymentResponse.razorpay_signature,

                  address

                })

              );

            console.log(
              'Payment Verification Response:',
              verifyResponse
            );

            if (!verifyResponse?.success) {

              throw new Error(
                verifyResponse?.message ||
                'Payment verification failed.'
              );

            }

            this.cartService.updateCartCountForActiveUser();

            this.toastr.success(
              'Payment successful. Order confirmed!'
            );

            this.router.navigate([

              '/fashionflair/dashboard/order-success',

              verifyResponse.orderId

            ]);

          } catch (error: any) {

            console.error(
              'Payment verification error:',
              error
            );

            this.toastr.error(

              error?.error?.message ||
              error?.message ||
              'Payment verification failed.'

            );

          } finally {

            this.processing = false;

          }

        },

        modal: {

          ondismiss: () => {

            this.processing = false;

            this.toastr.info(
              'Payment cancelled. You can try again.'
            );

          }

        }

      };

      const razorpay =
        new Razorpay(options);

      razorpay.on('payment.failed', (response: any) => {

        console.error(
          'Razorpay payment failed:',
          response
        );

        this.processing = false;

        this.toastr.error(

          response?.error?.description ||
          'Payment failed. Please try again.'

        );

      });

      razorpay.open();

    } catch (error: any) {

      console.error(
        'Checkout error:',
        error
      );

      this.toastr.error(

        error?.error?.message ||
        error?.message ||
        'Checkout failed. Please try again.'

      );

      this.processing = false;

    }

  }

  // --------------------------------------------------
  // COMMON HELPERS
  // --------------------------------------------------

  formatAmount(value: number): string {

    return (
      '₹' +
      (Number(value) || 0).toFixed(2)
    );

  }

  getSize(product: any): string {

    const sizes =
      product?.productSizes || [];

    if (!sizes.length) {
      return 'Standard';
    }

    return sizes
      .map((size: any) => size.sizeId)
      .filter(Boolean)
      .join(', ');

  }

  getDiscountPercentage(product: any): number {

    return (
      Number(
        product?.productOffers?.[0]?.discountPercentage
      ) || 0
    );

  }

}
