import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { Router } from '@angular/router';
import { UserLoginService } from 'src/Services/user-login.service';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {
  private readonly publicAuthPaths = [
    '/SignInSendOtp',
    '/signInResendOtp',
    '/signInVerifyOTP',
    '/signUpSentOTP',
    '/signUpResendOtp',
    '/verifyOTP',
    '/signup',
    '/emailExists',
    '/forgotSendOtp',
    '/forgotPasswordResendOTP',
    '/forgotVerifyOTP',
    '/forgotPassword',
  ];

  constructor(
    private router: Router,
    private userLoginService: UserLoginService
  ) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const token = this.userLoginService.getToken();

    if (token) {
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    }

    return next.handle(req).pipe(
      catchError((error: HttpErrorResponse) => {
        const isPublicAuthRequest = this.publicAuthPaths.some((p) => req.url.includes(p));

        if (error.status === 401 && !isPublicAuthRequest) {
          this.userLoginService.clearSessionState();
          this.router.navigate(['/customer-signIn']);
        }
        return throwError(() => error);
      })
    );
  }
}
