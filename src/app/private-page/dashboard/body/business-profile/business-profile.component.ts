import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { Business_Profile } from 'src/Model/business_profile';
import { CustomerService } from 'src/Services/customer.service';

@Component({
  selector: 'app-business-profile',
  templateUrl: './business-profile.component.html',
  styleUrls: ['./business-profile.component.scss']
})
export class BusinessProfileComponent implements OnInit {

  businessProfileForm: FormGroup;
  business_profile: Business_Profile = new Business_Profile();
  isLoading = false;
  isSubmitting = false;
  hasExistingProfile = false;

  constructor(private fb: FormBuilder, private router: Router, public customerService: CustomerService, private toastr:ToastrService) {
    this.businessProfileForm = this.fb.group({
      companyName: ['', Validators.required],
      companyOwnerName:['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      whatsappnumber:['', [Validators.required, Validators.pattern('^[0-9]{10}$')]],
      websiteUrl: ['', Validators.required],
      streetAddress: ['', Validators.required],
      city:['', Validators.required],
      country:['', Validators.required],
      state:['', Validators.required],
      zipcode:['', Validators.required],
      phone: ['', [Validators.required, Validators.pattern('^[0-9]{10}$')]]
    });
  }

  ngOnInit(): void {
    this.loadBusinessProfile();
  }

  loadBusinessProfile(): void {
    this.isLoading = true;
    this.customerService.getBusinessProfile().subscribe({
      next: (response) => {
        this.isLoading = false;
        const profile = response?.profile;
        if (profile) {
          this.hasExistingProfile = true;
          this.businessProfileForm.patchValue({
            companyName: profile.companyName || '',
            companyOwnerName: profile.companyOwnerName || '',
            email: profile.email || '',
            whatsappnumber: profile.whatsappNumber || profile.whatsappnumber || '',
            websiteUrl: profile.websiteUrl || '',
            streetAddress: profile.streetAddress || '',
            city: profile.city || '',
            country: profile.country || '',
            state: profile.state || '',
            zipcode: profile.zipcode || '',
            phone: profile.phone || ''
          });
        }
      },
      error: (error) => {
        this.isLoading = false;
        console.error('Error loading business profile:', error);
      }
    });
  }

  onSubmit(): void {
    if (this.businessProfileForm.invalid) {
      this.businessProfileForm.markAllAsTouched();
      this.toastr.error('Please fill all required fields correctly', 'Form Validation');
      return;
    }

    this.isSubmitting = true;
    this.business_profile.companyName = this.businessProfileForm.value.companyName;
    this.business_profile.companyOwnerName = this.businessProfileForm.value.companyOwnerName;
    this.business_profile.email = this.businessProfileForm.value.email;
    this.business_profile.whatsappnumber = this.businessProfileForm.value.whatsappnumber;
    this.business_profile.websiteUrl = this.businessProfileForm.value.websiteUrl;
    this.business_profile.streetAddress = this.businessProfileForm.value.streetAddress;
    this.business_profile.city = this.businessProfileForm.value.city;
    this.business_profile.country = this.businessProfileForm.value.country;
    this.business_profile.state = this.businessProfileForm.value.state;
    this.business_profile.zipcode = this.businessProfileForm.value.zipcode;
    this.business_profile.phone = this.businessProfileForm.value.phone;

    this.customerService.businessProfile(this.business_profile).subscribe({
      next: (response) => {
        this.isSubmitting = false;
        if (response?.createdBusinesssProfile) {
          this.hasExistingProfile = true;
          this.toastr.success(
            response.message || 'Business profile saved successfully',
            'Success'
          );
        } else {
          this.toastr.error(response?.message || 'Error saving business profile', 'Error');
        }
      },
      error: (error) => {
        this.isSubmitting = false;
        console.error('Error saving business profile', error);
        this.toastr.error(error?.error?.message || 'Server error. Please try again later.', 'Error');
      }
    });
  }
}
