import { Component, OnInit, QueryList, ViewChildren } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { SignIn } from '../../../../Model/signIn';
import { HttpClient } from '@angular/common/http';
import { CustomerService } from 'src/Services/customer.service';
import { UserLoginService } from 'src/Services/user-login.service';
import { CartService } from 'src/Services/cart.service';
import * as CryptoJS from 'crypto-js';
import { ToastrService } from 'ngx-toastr';
import { NgxSpinnerService } from 'ngx-spinner';
declare const google: any;

@Component({
  selector: 'app-customer-sign-in',
  templateUrl: './customer-sign-in.component.html',
  styleUrls: ['./customer-sign-in.component.scss']
})
export class CustomerSignInComponent implements OnInit {
  @ViewChildren('otpInput') otpInputs!: QueryList<any>;
  loginForm: FormGroup;
  signin: SignIn = new SignIn();
  inCorrectMail: boolean = false;
  inCorrectMessage: boolean = false;
  isOTPSent: boolean = false;
  signInOtpForm!: FormGroup; 
  isOTPVerified: boolean = false;
  errorMessage: string = '';
  otpExpiredMessage: boolean = false;
  afterOtpVerified: boolean = false;
  resendMsg:string ='';
  mailInCorrect:boolean = false;
  isOTPReSendMessage:boolean = false;
  user: any = null;
  timer: any;
  timeLeft: number = 300; // 5 minutes = 300 seconds
  formattedTime: string = '05:00';
  isTimerRunning: boolean = false;
  showPassword: boolean = false;
  isSubmitting: boolean = false;
  isVerifying: boolean = false;
  hasPendingCheckout: boolean = false;

  constructor(
    public customerService: CustomerService,
    private userLoginService: UserLoginService,
    private cartService: CartService,
    private http: HttpClient,
    private router: Router,
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private toastr: ToastrService,
    private spinner: NgxSpinnerService
  ) {
    this.loginForm = new FormGroup({
      email: new FormControl('', [Validators.required, Validators.email]),
      password: new FormControl('', [Validators.required, Validators.minLength(8)]),
    });
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      const encryptedData = params['data'];
      if (encryptedData) {
        this.hasPendingCheckout = true;
        try {
          const secretKey = 'mySecretKey123';
          const bytes = CryptoJS.AES.decrypt(encryptedData, secretKey);
          const decryptedData = JSON.parse(bytes.toString(CryptoJS.enc.Utf8));
          console.log('Decrypted order data:', decryptedData);
        } catch (err) {
          console.error('Error decrypting order data:', err);
        }
      }
    });

    this.signInOtpForm = this.fb.group({
      otp: this.fb.array(new Array(6).fill('').map(() => new FormControl('', Validators.required)))
    });

     // Initialize Google Sign-In
  // google.accounts.id.initialize({
  //   client_id: '878361559102-3lgprtr340dgiug8arorpec9tekgrj8k.apps.googleusercontent.com',
  //   callback: (response: any) => this.handleLogin(response)
  // });

  // google.accounts.id.renderButton(
  //   document.getElementById("googleBtn"),
  //   { theme: "outline", size: "large", width: "100%" }
  // );
  }

  ngAfterViewInit() {
    if (!this.isOTPSent) {
      google.accounts.id.initialize({
        client_id: '878361559102-3lgprtr340dgiug8arorpec9tekgrj8k.apps.googleusercontent.com',
        callback: (response: any) => this.handleLogin(response)
      });

      google.accounts.id.renderButton(
        document.getElementById('googleBtn'),
        { theme: 'outline', size: 'large', width: '100%' }
      );
    }
  }

  handleLogin(response: any) {
  console.log("Google JWT Token:", response.credential);

  fetch("http://localhost:5000/auth/google", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: response.credential })
  })
  .then(res => res.json())
  .then(data => {
    console.log("User Data:", data);
    this.user = data;
    this.userLoginService.clearSessionState();
    this.userLoginService.setSession(data.token, data.user);
    const guestUserId = sessionStorage.getItem('guestUserId') || '';
    if (guestUserId && (data.user?.customerType || '').toLowerCase() === 'customer') {
      this.cartService.migrateGuestCart(guestUserId).subscribe({
        next: () => this.cartService.updateCartCountForActiveUser(),
        error: () => this.cartService.updateCartCountForActiveUser()
      });
    } else {
      this.cartService.updateCartCountForActiveUser();
    }
    this.toastr.success("Google SignIn Successful!");
    setTimeout(() => {
      if (this.hasPendingCheckout) {
        this.router.navigate(['/fashionflair/dashboard/customer-product']);
      } else {
        this.router.navigate(['/']);
      }
    }, 800);
  });
}

  startTimer() {
  this.isTimerRunning = true;
  this.updateTimerDisplay();

  this.timer = setInterval(() => {
    if (this.timeLeft > 0) {
      this.timeLeft--;
      this.updateTimerDisplay();
    } else {
      this.isTimerRunning = false;
      clearInterval(this.timer);
    }
  }, 1000);
 }

 updateTimerDisplay() {
  const minutes = Math.floor(this.timeLeft / 60);
  const seconds = this.timeLeft % 60;
  this.formattedTime = `${this.padTime(minutes)}:${this.padTime(seconds)}`;
}

padTime(time: number): string {
  return time < 10 ? '0' + time : time.toString();
}

  get otpArray() {
    return this.signInOtpForm.get('otp') as FormArray;
  }

  onKeyUp(event: KeyboardEvent, index: number): void {
    const inputElement = event.target as HTMLInputElement;
    const otpInputsArray = this.otpInputs.toArray();

    if (inputElement.value.length === 1 && index < this.otpArray.length - 1) {
      otpInputsArray[index + 1].nativeElement.focus();
    } else if (event.key === 'Backspace' && index > 0) {
      otpInputsArray[index - 1].nativeElement.focus();
    }
  }

  // onInput(event: Event, index: number): void {
  //   const inputElement = event.target as HTMLInputElement;
  //   if (inputElement.value.length > 1) {
  //     inputElement.value = inputElement.value.slice(0, 1);
  //   }
  // }

  onInput(event: any, index: number): void {
  const input = event.target;
  const value = input.value;

  if (value && index < this.otpArray.length - 1) {
    const next = document.querySelectorAll('.otp-box')[index + 1] as HTMLElement;
    next?.focus();
  }
}

onKeyDown(event: KeyboardEvent, index: number): void {
  const input = event.target as HTMLInputElement;
  if (event.key === 'Backspace' && !input.value && index > 0) {
    const prev = document.querySelectorAll('.otp-box')[index - 1] as HTMLElement;
    prev?.focus();
  }
}


  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  private extractAuthError(error: any, fallback: string): string {
    if (error?.status === 0) {
      return 'Network connection error. Please check your internet or server connection.';
    }
    const backendMsg = typeof error?.error?.message === 'string' ? error.error.message.trim() : '';
    if (backendMsg) {
      return backendMsg;
    }
    if (error?.status === 400) return 'Required fields are missing or invalid.';
    if (error?.status === 401) return 'Invalid credentials.';
    if (error?.status === 403) return 'Account is inactive or access denied.';
    if (error?.status === 404) return 'Email not found.';
    if (error?.status >= 500) return 'Server error. Please try again later.';
    return fallback;
  }

  signIn() {
    if (this.isSubmitting) {
      return;
    }

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.errorMessage = 'Please enter a valid email and password.';
      this.toastr.warning(this.errorMessage);
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = '';
    this.inCorrectMail = false;
    this.inCorrectMessage = false;
    this.spinner.show();

    this.signin.email = (this.loginForm.value.email || '').trim();
    this.signin.password = this.loginForm.value.password;

    this.customerService.SignInSendOTP(this.signin.email, this.signin.password).subscribe({
      next: (response) => {
        this.spinner.hide();
        this.isSubmitting = false;
        this.inCorrectMail = false;
        this.inCorrectMessage = false;
        this.isOTPSent = false;
        this.errorMessage = '';

        if (response?.message === 'OTP sent to email' || response?.isOTPSendMessage) {
          this.isOTPSent = true;
          this.toastr.success(`OTP sent to ${this.signin.email}`);
          this.timeLeft = 300;
          if (this.timer) clearInterval(this.timer);
          this.startTimer();
        } else {
          this.errorMessage = response?.message || 'Unexpected response from server.';
          this.toastr.error(this.errorMessage);
        }
      },
      error: (error) => {
        this.spinner.hide();
        this.isSubmitting = false;
        this.isOTPSent = false;
        console.error('Sign-in error:', error);

        const msg = this.extractAuthError(error, 'Unable to sign in. Please try again.');
        this.errorMessage = msg;

        if (error?.status === 404 || error?.error?.inCorrectMail) {
          this.inCorrectMail = true;
          this.mailInCorrect = true;
        } else if (error?.status === 401 || error?.error?.inCorrectMessage) {
          this.inCorrectMessage = true;
        }

        this.toastr.error(msg);
      }
    });
  }

  resendOTP(): void {
    if (this.isSubmitting) return;
    this.isSubmitting = true;
    this.spinner.show();

    this.customerService.signInResendOTP(this.signin.email).subscribe({
      next: (response: any) => {
        this.spinner.hide();
        this.isSubmitting = false;
        if (response?.message === 'OTP resent to email' || response?.isOTPSendMessage) {
          this.isOTPReSendMessage = true;
          this.timeLeft = 300;
          if (this.timer) clearInterval(this.timer);
          this.startTimer();
          this.toastr.success(`OTP resent to ${this.signin.email}`);
        } else {
          this.isOTPReSendMessage = false;
          this.toastr.error(response?.message || 'Could not resend OTP.');
        }
      },
      error: (error) => {
        this.spinner.hide();
        this.isSubmitting = false;
        console.error('Error resending OTP:', error);
        this.toastr.error(this.extractAuthError(error, 'Failed to resend OTP.'));
      }
    });
  }

  verifyOTP(): void {
    if (this.isVerifying) {
      return;
    }

    const enteredOTP = (this.signInOtpForm.value.otp || []).join('').trim();
    const guestUserId = sessionStorage.getItem('guestUserId') || '';
    this.errorMessage = '';

    if (!enteredOTP || enteredOTP.length < 6) {
      this.errorMessage = 'Please enter the complete 6-digit OTP.';
      this.toastr.error(this.errorMessage);
      return;
    }

    this.isVerifying = true;
    this.spinner.show();

    this.customerService
      .signInVerifyOTP(this.signin.email, enteredOTP, guestUserId)
      .subscribe({
        next: (response) => {
          this.spinner.hide();
          this.isVerifying = false;
          const msg = (response?.message || '').trim();

          if (msg === 'OTP verified successfully' && response?.token && response?.user) {
            this.isOTPVerified = true;
            this.afterOtpVerified = true;
            this.otpExpiredMessage = false;
            if (this.timer) clearInterval(this.timer);

            // Clear any previous user's cached state before saving new session
            this.userLoginService.clearSessionState();
            this.userLoginService.setSession(response.token, response.user);
            this.cartService.updateCartCountForActiveUser();

            this.toastr.success('Sign in successful! Redirecting...');

            const role = (response.user.customerType || '').toLowerCase();
            setTimeout(() => {
              if (role === 'seller') {
                this.router.navigate(['/fashionflair/dashboard/welcome']);
              } else if (this.hasPendingCheckout) {
                this.router.navigate(['/fashionflair/dashboard/customer-product']);
              } else {
                this.router.navigate(['/']);
              }
            }, 800);
          } else if (msg === 'OTP expired') {
            this.isOTPVerified = false;
            this.otpExpiredMessage = true;
            this.afterOtpVerified = false;
            this.errorMessage = 'OTP expired. Please request a new one.';
            this.toastr.error(this.errorMessage);
          } else {
            this.isOTPVerified = false;
            this.otpExpiredMessage = false;
            this.afterOtpVerified = false;
            this.errorMessage = msg || 'Unexpected error. Please try again.';
            this.toastr.error(this.errorMessage);
          }
        },
        error: (error) => {
          this.spinner.hide();
          this.isVerifying = false;
          const errorMsg = this.extractAuthError(error, 'Error verifying OTP. Please try again.');
          this.isOTPVerified = false;
          this.otpExpiredMessage = errorMsg.toLowerCase().includes('expired');
          this.afterOtpVerified = false;
          this.errorMessage = errorMsg;
          this.toastr.error(errorMsg);
          console.error('Error verifying OTP:', error);
        }
      });
  }
  
}

