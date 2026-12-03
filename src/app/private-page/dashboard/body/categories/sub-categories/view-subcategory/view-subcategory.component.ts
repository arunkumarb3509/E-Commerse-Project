import { Component, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { CategoryService } from 'src/Services/category.service';

@Component({
  selector: 'app-view-subcategory',
  templateUrl: './view-subcategory.component.html',
  styleUrls: ['./view-subcategory.component.scss']
})
export class ViewSubcategoryComponent implements OnInit {
  mainCategories: any[] = [];
  editSubCategoryForm!: FormGroup;
  selectedFile: File | undefined;
  formData = new FormData();
  selectedCategory: any;
  categoryTypes: any[] = [];
  id:number=0;

  constructor(private fb: FormBuilder, private router: Router, public categoryService: CategoryService,private toastr:ToastrService,  private route: ActivatedRoute,private spinner: NgxSpinnerService) {

  }

  ngOnInit(): void {
    this.initializeForm();
    this.loadSubCategories();
    this.loadCategoryTypes();
    this.loadMainCategories();
  }

  initializeForm(): void {
    this.editSubCategoryForm = this.fb.group({
      categoryName: ['', Validators.required],
      subcategoryName: ['', Validators.required],
      description: [''],
      categoryType: ['', Validators.required]
    });
  }
  loadMainCategories(): void {
  this.spinner.show();

  this.categoryService.getMainCategories().subscribe({
    next: (response) => {
      this.spinner.hide();

      console.log('Main Categories API Response:', response);

      this.mainCategories = Array.isArray(response)
        ? response
        : response.data || [];

      console.log('Main Categories Array:', this.mainCategories);
    },
    error: (error) => {
      this.spinner.hide();
      console.error('Error fetching main categories:', error);
    }
  });
}
loadCategoryTypes(): void {
  this.spinner.show();

  this.categoryService.getCategoryType().subscribe({
    next: (response) => {
      this.spinner.hide();

      console.log('Category Types API Response:', response);

      this.categoryTypes = Array.isArray(response)
        ? response
        : response.data || [];

      console.log('Category Types Array:', this.categoryTypes);
    },
    error: (error) => {
      this.spinner.hide();
      console.error('Error fetching categories:', error);
    }
  });
}

  // loadMainCategories(): void {
  //   this.spinner.show();
  //   this.categoryService.getMainCategories().subscribe(
  //     (categories) => {
  //       this.spinner.hide();
  //       console.log(categories);
  //       this.mainCategories=categories;
        
  //     },
  //     (error) => {
  //       this.spinner.hide();
  //       console.error('Error fetching categories', error);
  //     }
  //   );
  // }

  // loadCategoryTypes(): void {
  //   this.spinner.show();
  //   this.categoryService.getCategoryType().subscribe(
  //     (categories) => {
  //       this.spinner.hide();
  //       console.log(categories);
  //       this.categoryTypes=categories;
        
  //     },
  //     (error) => {
  //       this.spinner.hide();
  //       console.error('Error fetching categories', error);
  //     }
  //   );
  // }
  
  loadSubCategories(): void {
    this.spinner.show();
    // Retrieve the category ID from the BehaviorSubject
    this.categoryService.subCategoryId.subscribe({
      next: (category) => {
        this.id = category;
      }
    });

    if (!this.id) {
      this.spinner.hide();
      return;
    }

    this.categoryService.getSubCategoryById(this.id).subscribe({
      next: (category) => {
        this.spinner.hide();
        this.selectedCategory = category;
        console.log('SubCategory by ID API Response:', category);

        this.editSubCategoryForm.patchValue({
          // categoryName stores the main category ID for the dropdown
          categoryName: category.mainCategory ? category.mainCategory.categoryId : '',
          subcategoryName: category.subCategoryName,
          description: category.description,
          categoryType: category.categoryTypeId,
        });
      },
      error: (error) => {
        this.spinner.hide();
        console.error('Error fetching subcategory:', error);
      }
    });
  }
  

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      this.editSubCategoryForm.patchValue({
        image: file 
      });
    }
  }

  
  onSubmit(): void {
    this.spinner.show();
    if (this.editSubCategoryForm.valid) {
      console.log('Form is valid. ID: ' + this.id);
      const formValue = this.editSubCategoryForm.value;

      // Backend updateSubCategoryById expects: { name, description, mainCategoryId }
      const updatedData = {
        name: formValue.subcategoryName,
        description: formValue.description,
        mainCategoryId: formValue.categoryName,  // categoryName field holds the main category ID
      };

      console.log('Update SubCategory Payload:', JSON.stringify(updatedData));

      // Call the service to update the subcategory
      this.categoryService.updateSubCategory(this.selectedCategory.subCategoryId, updatedData).subscribe({
        next: (response) => {
          this.spinner.hide();
          console.log('Update SubCategory Response:', response);
          if (response.updatedSubCategory) {
            this.editSubCategoryForm.reset();
            this.router.navigate(['/fashionflair/dashboard/sub-categories']);
            this.toastr.success('Subcategory updated successfully');
          } else {
            this.toastr.error('Error updating subcategory');
          }
        },
        error: (error) => {
          this.spinner.hide();
          console.error('Error updating subcategory:', error);
          this.toastr.error('Server error. Please try again later.');
        }
      });
    } else {
      this.spinner.hide();
      this.editSubCategoryForm.markAllAsTouched();
      this.toastr.error('Please fill all required fields correctly.');
    }
  }
  
}
