import { Component, OnInit } from '@angular/core';
import { ChartConfiguration, ChartType } from 'chart.js';
import { NgxSpinnerService } from 'ngx-spinner';
import { CustomerService } from 'src/Services/customer.service';
import { ProductService } from 'src/Services/product.service';
import { UserLoginService } from 'src/Services/user-login.service';

@Component({
  selector: 'app-welcome-seller',
  templateUrl: './welcome-seller.component.html',
  styleUrls: ['./welcome-seller.component.scss']
})
export class WelcomeSellerComponent implements OnInit {
  sellerName: string = 'Seller';
  isLoading: boolean = true;

  summary = {
    totalProducts: 0,
    mainCategoryCount: 0,
    subCategoryCount: 0,
    totalStock: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    totalOrders: 0,
    totalUnitsSold: 0,
    totalRevenue: 0,
  };

  recentOrders: any[] = [];
  topProducts: any[] = [];
  lowStockProducts: any[] = [];

  public lineChartType: ChartType = 'line';
  public lineChartData: ChartConfiguration<'line'>['data'] = {
    labels: [],
    datasets: [
      {
        data: [],
        label: 'Revenue (₹)',
        borderColor: '#059669',
        backgroundColor: 'rgba(5, 150, 105, 0.14)',
        tension: 0.35,
        fill: true,
      }
    ]
  };

  public lineChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false }
    }
  };

  public pieChartType: ChartType = 'doughnut';
  public pieChartLabels: string[] = [];
  public pieChartData: number[] = [];

  constructor(
    private productService: ProductService,
    private customerService: CustomerService,
    private userLoginService: UserLoginService,
    private spinner: NgxSpinnerService
  ) {}

  ngOnInit(): void {
    this.loadSellerName();
    this.loadDashboardData();
  }

  loadSellerName(): void {
    const userId = this.userLoginService.getUserId();
    if (!userId) return;
    this.customerService.userLoggedInDetails(userId).subscribe({
      next: (res) => {
        if (res?.loggedUserDetails?.firstName) {
          this.sellerName = res.loggedUserDetails.firstName;
        }
      },
      error: () => {}
    });
  }

  loadDashboardData(): void {
    this.isLoading = true;
    this.spinner.show();
    this.productService.getSellerDashboard().subscribe({
      next: (res) => {
        this.spinner.hide();
        this.isLoading = false;
        const data = res?.data;
        if (!data) return;

        this.summary = data.summary || this.summary;
        this.recentOrders = data.recentOrders || [];
        this.topProducts = data.topProducts || [];
        this.lowStockProducts = data.lowStockProducts || [];

        const monthly = data.monthlySales || [];
        this.lineChartData = {
          labels: monthly.length > 0 ? monthly.map((m: any) => m.label) : ['No Sales Yet'],
          datasets: [
            {
              data: monthly.length > 0 ? monthly.map((m: any) => m.revenue) : [0],
              label: 'Revenue (₹)',
              borderColor: '#059669',
              backgroundColor: 'rgba(5, 150, 105, 0.14)',
              tension: 0.35,
              fill: true,
            }
          ]
        };

        const breakdown = data.categoryBreakdown || [];
        this.pieChartLabels = breakdown.length > 0 ? breakdown.map((b: any) => b.category) : ['No Categories'];
        this.pieChartData = breakdown.length > 0 ? breakdown.map((b: any) => b.count) : [0];
      },
      error: (err) => {
        this.spinner.hide();
        this.isLoading = false;
        console.error('Error loading seller dashboard:', err);
      }
    });
  }
}
