import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthGuard } from 'src/auth-guard/auth.guard';
import { ProductGridComponent } from 'src/app/component/grid/product-grid/product-grid.component';
import { BusinessProfileComponent } from 'src/app/private-page/dashboard/body/business-profile/business-profile.component';
import { MainCategoriesComponent } from 'src/app/private-page/dashboard/body/categories/main-categories/main-categories.component';
import { ViewMaincategoryComponent } from 'src/app/private-page/dashboard/body/categories/main-categories/view-maincategory/view-maincategory.component';
import { SubCategoriesComponent } from 'src/app/private-page/dashboard/body/categories/sub-categories/sub-categories.component';
import { ViewSubcategoryComponent } from 'src/app/private-page/dashboard/body/categories/sub-categories/view-subcategory/view-subcategory.component';
import { CustMyOrderComponent } from 'src/app/private-page/dashboard/body/cust-my-order/cust-my-order.component';
import { CustOrderSuccessComponent } from 'src/app/private-page/dashboard/body/cust-order-success/cust-order-success.component';
import { CustomerProductComponent } from 'src/app/private-page/dashboard/body/customer-product/customer-product.component';
import { MyProfileComponent } from 'src/app/private-page/dashboard/body/my-profile/my-profile.component';
import { ProductsComponent } from 'src/app/private-page/dashboard/body/products/products.component';
import { ProductImagesComponent } from 'src/app/private-page/dashboard/body/products/view-more-products/product-images/product-images.component';
import { ProductOffersComponent } from 'src/app/private-page/dashboard/body/products/view-more-products/product-offers/product-offers.component';
import { ViewMoreProductsComponent } from 'src/app/private-page/dashboard/body/products/view-more-products/view-more-products.component';
import { ViewProductsComponent } from 'src/app/private-page/dashboard/body/products/view-products/view-products.component';
import { WelcomeSellerComponent } from 'src/app/private-page/dashboard/body/welcome-seller/welcome-seller.component';
import { SellerOrdersComponent } from 'src/app/private-page/dashboard/body/seller-orders/seller-orders.component';
import { SellerOffersComponent } from 'src/app/private-page/dashboard/body/seller-offers/seller-offers.component';
import { DashboardComponent } from 'src/app/private-page/dashboard/dashboard.component';

const privatePageRoutes: Routes = [
  {
    path: '',
    component: DashboardComponent,
    canActivateChild: [AuthGuard],
    children: [
      { path: '', redirectTo: 'dashboard/welcome', pathMatch: 'full' },

      // Shared profile
      {
        path: 'dashboard/my-profile',
        component: MyProfileComponent,
        data: { roles: ['seller', 'customer'] },
      },

      // Customer-only routes
      {
        path: 'dashboard/customer-product',
        component: CustomerProductComponent,
        data: { roles: ['customer'] },
      },
      {
        path: 'dashboard/order-success/:orderId',
        component: CustOrderSuccessComponent,
        data: { roles: ['customer'] },
      },
      {
        path: 'dashboard/my-orders',
        component: CustMyOrderComponent,
        data: { roles: ['customer'] },
      },

      // Seller-only routes
      {
        path: 'dashboard/welcome',
        component: WelcomeSellerComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/orders',
        component: SellerOrdersComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/business-profile',
        component: BusinessProfileComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/main-categories',
        component: MainCategoriesComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/sub-categories',
        component: SubCategoriesComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/view-maincategory',
        component: ViewMaincategoryComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/view-subcategory',
        component: ViewSubcategoryComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/products/create-products',
        component: ProductsComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/products/view-products',
        component: ProductGridComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/products/edit-products',
        component: ViewProductsComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/products/edit-products/:id',
        component: ViewProductsComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/products/view/products-details',
        component: ViewMoreProductsComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/products/view/products-details/:id',
        component: ViewMoreProductsComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/products/create-product-images',
        component: ProductImagesComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/products/create-product-images/:id',
        component: ProductImagesComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/products/create-product-offers',
        component: ProductOffersComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/products/create-product-offers/:id',
        component: ProductOffersComponent,
        data: { roles: ['seller'] },
      },
      {
        path: 'dashboard/products/offers',
        component: SellerOffersComponent,
        data: { roles: ['seller'] },
      },
    ],
  },
];

@NgModule({
  imports: [RouterModule.forChild(privatePageRoutes)],
  exports: [RouterModule],
})
export class PrivatePageRoutingModule {}
