import { Component, OnInit } from '@angular/core';
import { NgxSpinnerService } from 'ngx-spinner';
import { UserLoginService } from 'src/Services/user-login.service';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit {
  constructor(
    private spinner: NgxSpinnerService,
    private userLoginService: UserLoginService
  ) {}

  ngOnInit(): void {}

  clearUser() {
    this.spinner.show();
    this.userLoginService.logout('/customer-signIn');
    this.spinner.hide();
  }
}
