import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { NgxSpinnerService } from 'ngx-spinner';
import { ToastrService } from 'ngx-toastr';
import { CategoryService } from 'src/Services/category.service';

@Component({
  selector: 'app-sub-categories',
  templateUrl: './sub-categories.component.html',
  styleUrls: ['./sub-categories.component.scss']
})
export class SubCategoriesComponent implements OnInit {
  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;
  mainCategories: any[] = [];
  categoryTypes: any[] = [];
  subCategoryForm: FormGroup;
  selectedFile: File | undefined;
  isSubmitting: boolean = false;

  constructor(
    private fb: FormBuilder,
    private toastr: ToastrService,
    private categoryService: CategoryService,
    private spinner: NgxSpinnerService
  ) {
    this.subCategoryForm = this.fb.group({
      mainCategoryId: ['', Validators.required],
      subcategoryName: ['', Validators.required],
      categoryType: ['', Validators.required],
      description: [''],
      image: [null, Validators.required]
    });
  }

  ngOnInit(): void {
    this.loadMainCategories();
    this.loadCategoryTypes();
  }

  // loadMainCategories(): void {
  //   this.spinner.show();
  //   this.categoryService.getMainCategories().subscribe(
  //     (categories) => {
  //       this.spinner.hide();
  //       this.mainCategories = categories;
  //     },
  //     (error) => {
  //       this.spinner.hide();
  //       console.error('Error fetching main categories', error);
  //     }
  //   );
  // }
  // loadCategoryTypes(): void {
  //   this.spinner.show();
  //       this.categoryService.getCategoryType().subscribe(
  //         (categories) => {
  //           this.spinner.hide();
  //           console.log(categories);
  //           this.categoryTypes=categories;
            
  //         },
  //         (error) => {
  //           this.spinner.hide();
  //           console.error('Error fetching categories', error);
  //         }
  //       );
  //     }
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
      
  onFileSelected(event: any): void {
    const file = event?.target?.files?.[0];
    this.selectedFile = file || undefined;
    if (file) {
      this.subCategoryForm.patchValue({ image: file.name });
      this.subCategoryForm.get('image')?.updateValueAndValidity();
    } else {
      this.subCategoryForm.patchValue({ image: null });
    }
  }

  onSubmit(): void {
    if (this.isSubmitting) {
      return;
    }

    if (this.subCategoryForm.invalid || !this.selectedFile) {
      this.subCategoryForm.markAllAsTouched();
      this.toastr.warning('Please fill all required fields and choose an image.');
      return;
    }

    this.isSubmitting = true;
    this.spinner.show();

    const payload = new FormData();
    payload.append('MainCategoryId', String(this.subCategoryForm.value.mainCategoryId));
    payload.append('SubCategoryName', (this.subCategoryForm.value.subcategoryName || '').trim());
    payload.append('CategoryTypeId', String(this.subCategoryForm.value.categoryType));
    payload.append('Sub_Description', (this.subCategoryForm.value.description || '').trim());
    payload.append('Image', this.selectedFile);

    this.categoryService.addSubCategory(payload).subscribe({
      next: (response) => {
        this.spinner.hide();
        this.isSubmitting = false;
        if (response?.subCategory) {
          this.toastr.success('Subcategory successfully inserted');
          this.subCategoryForm.reset({
            mainCategoryId: '',
            subcategoryName: '',
            categoryType: '',
            description: '',
            image: null
          });
          this.selectedFile = undefined;
          if (this.fileInput?.nativeElement) {
            this.fileInput.nativeElement.value = '';
          }
          this.categoryService.subCategoryList.next(true);
        } else {
          this.toastr.error(response?.message || 'Error creating Subcategory');
        }
      },
      error: (error) => {
        this.spinner.hide();
        this.isSubmitting = false;
        console.error('Error creating subcategory', error);
        this.toastr.error(error?.error?.message || 'Server error. Please try again later.');
      }
    });
  }
}
